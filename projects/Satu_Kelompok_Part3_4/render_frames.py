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

FPS = 30
DURATION = 60
TOTAL_FRAMES = DURATION * FPS  # 1800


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


def start_chrome(port=9235):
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
    parser.add_argument("--mode", choices=["previews", "full_mp4"], default="previews")
    parser.add_argument("--port", type=int, default=9235)
    parser.add_argument("--out", default=os.path.join(OUT_DIR, "Satu_Kelompok_Part3_4_1080x1920.mp4"))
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
            # 10 scenes + 2 extra WhatsApp / ending verification frames (12 frames -> 6x2 grid)
            scene_frames = [
                ("S1 02:13 Slip",       54),   # 1.80s: thumb slips, red heart shock!
                ("S2 Panic Unlike",    210),   # 7.00s: Nara panicking + sweat + rapid unlike
                ("S3 Lock 02:14",      380),   # 12.67s: Lockscreen notif from resbob_aja
                ("S4 07:02 Block",     576),   # 19.20s: "Pengguna tidak ditemukan" + cracked heart
                ("S5 Faded Class",     786),   # 26.20s: Desaturated class, Palduy walks past
                ("S6 WA Typing",       984),   # 32.80s: WhatsApp chat typing + glowing key
                ("S7 WA Sent",        1194),   # 39.80s: Sent green bubble + ticks
                ("S8 Blue+Typing",    1380),   # 46.00s: Blue checks + "mengetik..." dots
                ("S8b Nara Nervous",  1443),   # 48.10s: 1s Nara nervous cutaway before reply
                ("S9 Palduy Reply",   1590),   # 53.00s: Both white reply bubbles scrolled up
                ("S10 Follow+Eyes",   1704),   # 56.80s: "mulai mengikuti Anda" + sparkling eyes
                ("S10 TAMAT",         1770),   # 59.00s: Closing TAMAT card
            ]
            imgs = []
            for idx, (label, fnum) in enumerate(scene_frames, 1):
                client.call("Runtime.evaluate", {"expression": f"window.renderFrame({fnum})"})
                res = client.call("Page.captureScreenshot", {"format": "png"})
                out_path = f"{OUT_DIR}/preview_{idx:02d}.png"
                with open(out_path, "wb") as f:
                    f.write(base64.b64decode(res["data"]))
                imgs.append((label, out_path))
                print(f"Saved {out_path} ({label}, frame {fnum})")

            tw, th, pad, header_h = 300, 533, 20, 74
            sheet = Image.new("RGB", (pad + 6 * (tw + pad), header_h + pad + 2 * (th + pad + 32)), (18, 14, 36))
            draw = ImageDraw.Draw(sheet)
            try:
                font_title = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 32)
                font_lbl = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 19)
            except Exception:
                font_title = ImageFont.load_default()
                font_lbl = ImageFont.load_default()
            draw.text((pad, 20), 'PREVIEW 12 BEATS — "Satu Kelompok" Part 3 + Part 4 (60s)', fill=(255, 240, 120), font=font_title)

            for i, (label, p) in enumerate(imgs):
                col, row = i % 6, i // 6
                x = pad + col * (tw + pad)
                y = header_h + pad + row * (th + pad + 32)
                sheet.paste(Image.open(p).resize((tw, th), Image.Resampling.LANCZOS), (x, y))
                draw.text((x + 4, y + th + 6), label, fill=(240, 240, 255), font=font_lbl)

            sheet_path = f"{OUT_DIR}/preview_part34_grid.png"
            sheet.save(sheet_path)
            print(f"Saved {sheet_path}")

        elif args.mode == "full_mp4":
            video_only = f"{INT_DIR}/video_silent.mp4"
            ff = subprocess.Popen([
                "ffmpeg", "-y",
                "-f", "image2pipe",
                "-vcodec", "mjpeg",
                "-r", str(FPS),
                "-i", "-",
                "-c:v", "libx264",
                "-preset", "medium",
                "-crf", "18",
                "-pix_fmt", "yuv420p",
                "-movflags", "+faststart",
                video_only,
            ], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            t0 = time.time()
            for f_idx in range(TOTAL_FRAMES):
                client.call("Runtime.evaluate", {"expression": f"window.renderFrame({f_idx})"})
                res = client.call("Page.captureScreenshot", {"format": "jpeg", "quality": 96})
                ff.stdin.write(base64.b64decode(res["data"]))
                if (f_idx + 1) % 180 == 0:
                    print(f"Rendered {f_idx + 1}/{TOTAL_FRAMES} frames in {time.time() - t0:.1f}s", flush=True)
            ff.stdin.close()
            ff.wait()
            if ff.returncode != 0:
                raise RuntimeError(f"ffmpeg exited with code {ff.returncode}")
            print(f"Done silent video render -> {video_only} in {time.time() - t0:.1f}s", flush=True)

            audio_wav = os.path.join(INT_DIR, "master_audio_part34.wav")
            if not os.path.exists(audio_wav):
                raise RuntimeError(f"Missing audio master: {audio_wav}. Run build_audio.py first.")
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
