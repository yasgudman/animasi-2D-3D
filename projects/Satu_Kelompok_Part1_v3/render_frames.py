import argparse
import base64
import glob
import json
import os
import shutil
import socket
import struct
import subprocess
import time
import urllib.request
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
HTML_PATH = os.path.join(BASE_DIR, "scene_renderer.html")
OUT_DIR = os.path.join(BASE_DIR, "output")
INT_DIR = os.path.join(BASE_DIR, "build")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(INT_DIR, exist_ok=True)


def find_chrome():
    for name in ["google-chrome", "chromium", "chromium-browser"]:
        found = shutil.which(name)
        if found:
            return found
    candidates = sorted(glob.glob("/root/.cache/puppeteer/chrome/*/chrome-linux64/chrome"), reverse=True)
    for c in candidates:
        if os.path.isfile(c) and os.access(c, os.X_OK):
            return c
    raise RuntimeError("No Chrome/Chromium binary found")


class SimpleCDPClient:
    """Minimal zero-dependency RFC6455 WebSocket client for Chrome DevTools Protocol."""
    def __init__(self, ws_url, timeout=30):
        assert ws_url.startswith("ws://")
        rest = ws_url[5:]
        host_port, path = rest.split("/", 1)
        path = "/" + path
        host, port = host_port.split(":")
        port = int(port)

        self.sock = socket.create_connection((host, port), timeout=timeout)
        self.sock.settimeout(timeout)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            f"Upgrade: websocket\r\n"
            f"Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            f"Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode())

        resp = b""
        while b"\r\n\r\n" not in resp:
            chunk = self.sock.recv(4096)
            if not chunk:
                raise RuntimeError("WebSocket handshake closed")
            resp += chunk
        self.buf = resp.split(b"\r\n\r\n", 1)[1]
        self.msg_id = 0

    def _recv_exact(self, n):
        while len(self.buf) < n:
            chunk = self.sock.recv(65536)
            if not chunk:
                raise RuntimeError("WebSocket connection closed")
            self.buf += chunk
        out = self.buf[:n]
        self.buf = self.buf[n:]
        return out

    def _send_text(self, text):
        data = text.encode("utf-8")
        mask = os.urandom(4)
        header = bytearray([0x81])
        length = len(data)
        if length < 126:
            header.append(0x80 | length)
        elif length < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", length))
        header.extend(mask)
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(data))
        self.sock.sendall(bytes(header) + masked)

    def _recv_frame(self):
        while True:
            b1, b2 = self._recv_exact(2)
            opcode = b1 & 0x0F
            masked = (b2 & 0x80) != 0
            length = b2 & 0x7F
            if length == 126:
                length = struct.unpack("!H", self._recv_exact(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", self._recv_exact(8))[0]
            mask = self._recv_exact(4) if masked else None
            payload = self._recv_exact(length)
            if masked:
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
            if opcode == 0x8:
                raise RuntimeError("WebSocket closed by server")
            if opcode == 0x9:
                continue
            if opcode == 0x1:
                return payload.decode("utf-8")

    def call(self, method, params=None):
        self.msg_id += 1
        cid = self.msg_id
        self._send_text(json.dumps({"id": cid, "method": method, "params": params or {}}))
        while True:
            raw = self._recv_frame()
            msg = json.loads(raw)
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP error: {msg['error']}")
                return msg.get("result", {})

    def close(self):
        try:
            self.sock.close()
        except Exception:
            pass


def start_chrome(port=9233):
    chrome_bin = find_chrome()
    user_data = f"/tmp/chrome_cdp_{port}_{os.getpid()}"
    shutil.rmtree(user_data, ignore_errors=True)
    os.makedirs(user_data, exist_ok=True)
    cmd = [
        chrome_bin,
        "--headless=new",
        "--no-sandbox",
        "--disable-gpu-sandbox",
        "--disable-dev-shm-usage",
        "--hide-scrollbars",
        f"--remote-debugging-port={port}",
        f"--user-data-dir={user_data}",
        "--window-size=1080,1920",
        f"file://{HTML_PATH}",
    ]
    proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    deadline = time.time() + 15.0
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=1) as r:
                pages = json.loads(r.read().decode())
                for p in pages:
                    if p.get("type") == "page" and "webSocketDebuggerUrl" in p:
                        return proc, p["webSocketDebuggerUrl"], user_data
        except Exception:
            time.sleep(0.25)
    proc.terminate()
    try:
        proc.wait(timeout=3)
    except Exception:
        proc.kill()
    shutil.rmtree(user_data, ignore_errors=True)
    raise RuntimeError("Chrome failed to start CDP endpoint within 15s")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["previews", "full", "full_mp4"], default="previews")
    parser.add_argument("--port", type=int, default=9233)
    parser.add_argument("--out", default=os.path.join(OUT_DIR, "Satu_Kelompok_Part1_v3_1080x1920.mp4"))
    args = parser.parse_args()

    os.makedirs(OUT_DIR, exist_ok=True)
    proc, ws_url, user_data = start_chrome(args.port)
    client = SimpleCDPClient(ws_url, timeout=30)
    try:
        client.call("Emulation.setDeviceMetricsOverride", {
            "width": 1080,
            "height": 1920,
            "deviceScaleFactor": 1,
            "mobile": False,
        })
        time.sleep(0.4)
        client.call("Runtime.evaluate", {
            "expression": "document.fonts.ready.then(() => 'ready')",
            "awaitPromise": True,
        })

        if args.mode == "previews":
            scene_frames = [
                (1, 52),   # 1.73s: Wide 3D kelas, "fakultas..."
                (2, 130),  # 4.33s: Two-shot Nara melirik Palduy, "sama"
                (3, 240),  # 8.00s: Nara topang dagu berbinar, "kampus..."
                (4, 318),  # 10.60s: POV Palduy pink sparkle, "sebelah."
                (5, 415),  # 13.83s: Close-up mata Nara + refleksi Palduy, "sepi."
                (6, 524),  # 17.47s: 3D bedroom + search autocomplete, "dikit."
                (7, 620),  # 20.67s: Profil palduy.pratama + illustrated grid, "Sumpah."
                (8, 742),  # 24.73s: Following tap resbob_aja + ripple, "temennya."
                (9, 895),  # 29.83s: Kaca pembesar LOCK ONTO Palduy + KETEMU!
                (10, 992), # 33.07s: 02.13 jempol gemetar 2mm dari hati + freeze
            ]
            imgs = []
            for s_idx, frame_num in scene_frames:
                client.call("Runtime.evaluate", {"expression": f"window.renderFrame({frame_num})"})
                res = client.call("Page.captureScreenshot", {"format": "png"})
                out_path = f"{OUT_DIR}/preview_scene_{s_idx:02d}.png"
                with open(out_path, "wb") as f:
                    f.write(base64.b64decode(res["data"]))
                imgs.append((s_idx, out_path))
                print(f"Saved {out_path} (frame {frame_num})")

            # Also render end-card preview (frame 1032 = 34.4s)
            client.call("Runtime.evaluate", {"expression": "window.renderFrame(1032)"})
            res = client.call("Page.captureScreenshot", {"format": "png"})
            with open(f"{OUT_DIR}/preview_endcard.png", "wb") as f:
                f.write(base64.b64decode(res["data"]))

            tw, th, pad, header_h = 360, 640, 24, 84
            sheet = Image.new("RGB", (pad + 5 * (tw + pad), header_h + pad + 2 * (th + pad + 36)), (18, 14, 36))
            draw = ImageDraw.Draw(sheet)
            try:
                font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 34)
                font_lbl = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
            except Exception:
                font_title = ImageFont.load_default()
                font_lbl = ImageFont.load_default()
            draw.text((pad, 24), 'PREVIEW 10 SCENE (v3 UPGRADED) — "Satu Kelompok" Part 1', fill=(255, 240, 120), font=font_title)

            for i, (s_idx, p) in enumerate(imgs):
                col, row = i % 5, i // 5
                x = pad + col * (tw + pad)
                y = header_h + pad + row * (th + pad + 36)
                sheet.paste(Image.open(p).resize((tw, th), Image.Resampling.LANCZOS), (x, y))
                draw.text((x + 6, y + th + 6), f"Scene {s_idx}", fill=(240, 240, 255), font=font_lbl)

            sheet_path = f"{OUT_DIR}/preview_10_scenes_grid.png"
            sheet.save(sheet_path)
            print(f"Saved {sheet_path}")

        elif args.mode in ("full", "full_mp4"):
            video_only = f"{INT_DIR}/video_silent.mp4"
            ff = subprocess.Popen([
                "ffmpeg", "-y",
                "-f", "image2pipe",
                "-vcodec", "mjpeg",
                "-r", "30",
                "-i", "-",
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "18",
                "-pix_fmt", "yuv420p",
                "-movflags", "+faststart",
                video_only,
            ], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            t0 = time.time()
            for f_idx in range(1050):
                client.call("Runtime.evaluate", {"expression": f"window.renderFrame({f_idx})"})
                res = client.call("Page.captureScreenshot", {"format": "jpeg", "quality": 96})
                ff.stdin.write(base64.b64decode(res["data"]))
                if (f_idx + 1) % 150 == 0:
                    print(f"Rendered {f_idx + 1}/1050 frames in {time.time() - t0:.1f}s", flush=True)
            ff.stdin.close()
            ff.wait()
            if ff.returncode != 0:
                raise RuntimeError(f"ffmpeg exited with code {ff.returncode}")
            print(f"Done silent video render -> {video_only} in {time.time() - t0:.1f}s", flush=True)

            if args.mode == "full_mp4":
                audio_wav = os.path.join(INT_DIR, "master_audio_v2.wav")
                if not os.path.exists(audio_wav):
                    raise RuntimeError(f"Missing audio master: {audio_wav}. Run build_audio_v2.py first.")
                subprocess.run([
                    "ffmpeg", "-y",
                    "-i", video_only,
                    "-i", audio_wav,
                    "-c:v", "copy",
                    "-c:a", "aac", "-b:a", "192k",
                    "-shortest",
                    "-movflags", "+faststart",
                    args.out,
                ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
                print(f"Done final muxed MP4 -> {args.out} in {time.time() - t0:.1f}s", flush=True)
    finally:
        client.close()
        proc.terminate()
        try:
            proc.wait(timeout=4)
        except Exception:
            proc.kill()
        shutil.rmtree(user_data, ignore_errors=True)


if __name__ == "__main__":
    main()
