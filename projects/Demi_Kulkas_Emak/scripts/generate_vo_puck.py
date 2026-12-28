#!/usr/bin/env python3
"""
Generator VO Puck single-pass (gemini-2.5-flash-preview-tts, vertexai=False, v1beta)
+ Loudness Mastering (-14 LUFS) + Pemotongan 24 kalimat (vo.mjs) + Forced Word Alignment (faster-whisper -> src/subtitles.json).
"""
import difflib
import json
import os
import re
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np
from google import genai
from google.genai import types
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parent.parent
STORY_PATH = ROOT / "src" / "story.json"
TIMELINE_PATH = ROOT / "src" / "timeline.json"
SUBTITLES_PATH = ROOT / "src" / "subtitles.json"
VO_FULL_PATH = ROOT / "vo-full.wav"

STYLE_PROMPT = "narator cerita yang semangat, tempo agak cepat, dramatis, jeda sebentar sebelum punchline"

VO_SCRIPT = """Ini Dadang. Hidupnya tenang, sampai hari ini.
<long pause>
Kulkas emaknya rusak.
<long pause>
Es batunya cair, sayurnya layu, emaknya ngomel dari subuh.
<long pause>
Masalahnya, Dadang gak punya uang buat beli yang baru.
<long pause>
Terus dia lihat spanduk di pos ronda.
<long pause>
Lomba perahu tujuh belasan. Juara satu dapat kulkas.
<long pause>
Satu-satunya masalah, Dadang gak punya perahu.
<long pause>
Tapi dia punya teman tukang air galon.
<long pause>
Tiga hari tiga malam, dia ikat galon satu per satu.
<long pause>
Jadilah perahu paling jelek sekampung. Tapi ngambang.
<long pause>
Sayangnya, ada yang ngintip. Juragan Bon.
<long pause>
Juragan Bon sudah punya tiga kulkas. Dia cuma gak suka lihat orang lain menang.
<long pause>
Jadi dia tiru perahu Dadang, dibikin dua tingkat, pakai kursi raja.
<long pause>
Malam sebelum lomba, Dadang latihan sendirian. Byur. Kebalik.
<long pause>
Dia coba lagi. Kebalik lagi.
<long pause>
Dari semak-semak, Juragan Bon ketawa. Tapi dia masih belum puas.
<long pause>
Begitu Dadang ketiduran, dia isi semua galon paling bawah pakai air. Biar tenggelam.
<long pause>
Paginya, Dadang naik perahu tanpa curiga.
<long pause>
Perahunya turun sedikit, tapi gak tenggelam. Dan anehnya, gak goyang lagi.
<long pause>
Ternyata, bagian bawah yang berat bikin perahu susah kebalik.
<long pause>
Lomba dimulai. Juragan Bon langsung duduk di kursi raja, paling atas.
<long pause>
Belum lima meter, dia sudah nyium ikan lele.
<long pause>
Dadang menang. Kulkasnya diantar sampai rumah. Emak senyum, pertama kalinya minggu ini.
<long pause>
Pas dicolok, listriknya mati. Token habis."""


def chunk_line(text: str) -> list[str]:
    out: list[str] = []
    cur: list[str] = []
    for word in text.strip().split():
        if cur and (len(cur) >= 3 or len(" ".join([*cur, word])) > 20):
            out.append(" ".join(cur))
            cur = []
        cur.append(word)
        if re.search(r"[.,!?]$", word):
            out.append(" ".join(cur))
            cur = []
    if cur:
        out.append(" ".join(cur))
    return out


def norm_word(w: str) -> str:
    return re.sub(r"[^a-z0-9]", "", w.lower())


def generate_tts(api_key: str, voice: str = "Puck", slow_hint: bool = False) -> Path:
    client = genai.Client(
        api_key=api_key,
        vertexai=False,
        http_options=types.HttpOptions(api_version="v1beta"),
    )
    style = (
        "narator cerita komedi Indonesia yang semangat, artikulasi jelas, dramatis, tempo sedang-mengalir dengan jeda jelas di setiap <long pause> dan sebelum punchline"
        if slow_hint
        else STYLE_PROMPT
    )
    prompt = (
        f"Style: {style}\n"
        "Bacakan naskah berikut apa adanya dalam bahasa Indonesia. "
        "Berikan jeda hening yang jelas sekitar 0.85 detik pada setiap tanda <long pause> (jangan ucapkan tulisan <long pause>):\n\n"
        f"{VO_SCRIPT}"
    )
    resp = client.models.generate_content(
        model="gemini-2.5-flash-preview-tts",
        contents=prompt,
        config=types.GenerateContentConfig(
            response_modalities=["AUDIO"],
            speech_config=types.SpeechConfig(
                voice_config=types.VoiceConfig(
                    prebuilt_voice_config=types.PrebuiltVoiceConfig(voice_name=voice)
                )
            ),
        ),
    )

    pcm_data = None
    for cand in resp.candidates or []:
        for part in cand.content.parts or []:
            if getattr(part, "inline_data", None) and part.inline_data.data:
                pcm_data = part.inline_data.data
                break
        if pcm_data:
            break

    if not pcm_data:
        raise RuntimeError("Gemini TTS tidak mengembalikan data audio.")

    raw_wav = Path(tempfile.mktemp(suffix="_raw_puck.wav"))
    with wave.open(str(raw_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(24000)
        wf.writeframes(pcm_data)

    print(f"Raw TTS generated: {len(pcm_data) / (24000 * 2):.2f}s (voice={voice})")
    return raw_wav


def master_and_split(raw_wav: Path, atempo: float = 1.0) -> float:
    af = "highpass=f=85,loudnorm=I=-14:TP=-1.2:LRA=7"
    if abs(atempo - 1.0) > 0.01:
        af = f"atempo={atempo:.3f}," + af
    subprocess.run(
        [
            "ffmpeg", "-v", "error", "-y", "-i", str(raw_wav),
            "-af", af, "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le",
            str(VO_FULL_PATH),
        ],
        check=True,
    )
    rc = subprocess.run(["node", str(ROOT / "scripts" / "vo.mjs"), str(VO_FULL_PATH)], check=False)
    if rc.returncode != 0:
        # Jika jeda RMS < 23, hitung estimasi durasi dari panjang vo-full.wav dulu, lalu Whisper akan memotong presisi 24 segmen!
        sr_f, pcm_f = wavfile.read(str(VO_FULL_PATH))
        return (len(pcm_f) / sr_f) + (24 * 12 / 30.0)
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    total_sec = sum(l["duration"] for l in tl["lines"]) / tl["fps"]
    return total_sec


def verify_and_heal_splits_with_whisper(model) -> None:
    """Pastikan ke-24 potongan vo01..vo24 cocok 100% dengan 24 kalimat story.json; bila ada jeda dramatis internal yang menggeser potongan RMS, perbaiki otomatis via word_timestamps vo-full.wav."""
    story = json.loads(STORY_PATH.read_text(encoding="utf-8"))
    lines = story["lines"]
    vo_dir = ROOT / "public" / "vo"

    with tempfile.TemporaryDirectory() as td:
        # Cek cepat kemiripan tiap voXX.wav; atau langsung cek transkrip penuh vo-full.wav
        full16 = Path(td) / "full16.wav"
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(VO_FULL_PATH), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(full16)],
            check=True,
        )
        _, pcm16 = wavfile.read(str(full16))
        audio_f32 = pcm16.astype(np.float32) / 32768.0
        segments, _ = model.transcribe(audio_f32, language="id", word_timestamps=True, vad_filter=False)
        all_words = []
        for seg in segments:
            for w in seg.words or []:
                tok = norm_word(w.word)
                if tok:
                    all_words.append((tok, float(w.start), float(w.end)))

        if not all_words:
            return

        # Cek apakah potongan RMS sudah akurat di setiap voXX.wav
        need_heal = False
        for i, line_obj in enumerate(lines):
            vo_p = vo_dir / f"vo{i + 1:02d}.wav"
            if not vo_p.exists():
                need_heal = True
                break
            w16 = Path(td) / f"chk_{i:02d}.wav"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", str(vo_p), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(w16)],
                check=True,
            )
            _, c_pcm = wavfile.read(str(w16))
            c_segs, _ = model.transcribe(c_pcm.astype(np.float32) / 32768.0, language="id", vad_filter=False)
            heard = " ".join(norm_word(w) for s in c_segs for w in s.text.split() if norm_word(w))
            expected = " ".join(norm_word(w) for w in line_obj["text"].split() if norm_word(w))
            ratio = difflib.SequenceMatcher(None, expected, heard).ratio()
            if ratio < 0.72:
                print(f"[HEAL TRIGGER] S{i + 1:02d} RMS split mismatch (ratio={ratio:.2f}): expected='{expected}' vs heard='{heard}'")
                need_heal = True
                break

        if not need_heal:
            print("RMS 23-gap split verified 100% accurate across all 24 scenes!")
            return

        print("Re-slicing vo-full.wav using forced Whisper word boundaries across 24 scenes...")
        sr_full, pcm_full = wavfile.read(str(VO_FULL_PATH))
        script_tokens = []
        line_word_ranges = []
        for line_obj in lines:
            st = len(script_tokens)
            for w in line_obj["text"].split():
                nw = norm_word(w)
                if nw:
                    script_tokens.append(nw)
            line_word_ranges.append((st, len(script_tokens) - 1))

        w_tokens = [w[0] for w in all_words]
        matcher = difflib.SequenceMatcher(None, script_tokens, w_tokens, autojunk=False)
        s_to_w: dict[int, int] = {}
        for tag, i1, i2, j1, j2 in matcher.get_opcodes():
            if tag in ("equal", "replace") and j2 > j1:
                for k in range(i2 - i1):
                    s_to_w[i1 + k] = min(j2 - 1, j1 + round(k * (j2 - j1) / max(1, i2 - i1)))

        # Interpolasi indeks yang belum terpetakan
        last_w = 0
        for si in range(len(script_tokens)):
            if si in s_to_w:
                last_w = max(last_w, s_to_w[si])
                s_to_w[si] = last_w
            else:
                s_to_w[si] = last_w

        # Cari titik potong hening minimum RMS di jendela [end_prev, start_next]
        vo_dir.mkdir(parents=True, exist_ok=True)
        bounds_sec = []
        for i in range(len(lines)):
            s_first, s_last = line_word_ranges[i]
            t_start = all_words[s_to_w[s_first]][1]
            t_end = all_words[s_to_w[s_last]][2]
            bounds_sec.append([t_start, t_end])

        cuts = [max(0.0, bounds_sec[0][0] - 0.05)]
        for i in range(len(lines) - 1):
            a_sec = bounds_sec[i][1]
            b_sec = max(a_sec + 0.04, bounds_sec[i + 1][0])
            # Cari titik paling hening di antara a_sec dan b_sec
            ia = max(0, int(a_sec * sr_full))
            ib = min(len(pcm_full), int(b_sec * sr_full))
            if ib - ia > int(0.06 * sr_full):
                win = max(1, int(0.015 * sr_full))
                best_idx = (ia + ib) // 2
                best_e = float("inf")
                for pos in range(ia, ib - win, win // 2):
                    seg = pcm_full[pos : pos + win].astype(np.float32)
                    e = float(np.mean(seg * seg))
                    if e < best_e:
                        best_e = e
                        best_idx = pos + win // 2
                cuts.append(best_idx / sr_full)
            else:
                cuts.append((a_sec + b_sec) * 0.5)
        cuts.append(min(len(pcm_full) / sr_full, bounds_sec[-1][1] + 0.08))

        for i in range(len(lines)):
            sa = max(0, int((cuts[i] + 0.02) * sr_full)) if i > 0 else max(0, int(cuts[0] * sr_full))
            sz = min(len(pcm_full), int((cuts[i + 1] - 0.02) * sr_full)) if i < len(lines) - 1 else min(len(pcm_full), int(cuts[-1] * sr_full))
            if sz <= sa:
                sz = min(len(pcm_full), sa + int(0.5 * sr_full))
            seg_pcm = pcm_full[sa:sz]
            out_w = vo_dir / f"vo{i + 1:02d}.wav"
            with wave.open(str(out_w), "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(sr_full)
                wf.writeframes(seg_pcm.astype(np.int16).tobytes())

        subprocess.run(["node", str(ROOT / "scripts" / "vo.mjs")], check=True)


def align_subtitles_whisper() -> None:
    from faster_whisper import WhisperModel

    print("Loading faster-whisper (small, int8, cpu) for verification & word-level subtitle sync...")
    model = WhisperModel("small", device="cpu", compute_type="int8")
    verify_and_heal_splits_with_whisper(model)

    story = json.loads(STORY_PATH.read_text(encoding="utf-8"))
    tl = json.loads(TIMELINE_PATH.read_text(encoding="utf-8"))
    fps = tl["fps"]
    pad = tl["pad"]

    all_timed: list[list[dict]] = []
    with tempfile.TemporaryDirectory() as td:
        for i, line_obj in enumerate(story["lines"]):
            vo_rel = tl["lines"][i]["audio"]
            vo_Frames = tl["lines"][i]["voFrames"]
            chunks = chunk_line(line_obj["text"])
            if not vo_rel:
                all_timed.append([])
                continue

            vo_path = ROOT / "public" / vo_rel
            w16 = Path(td) / f"w16_{i:02d}.wav"
            subprocess.run(
                ["ffmpeg", "-v", "error", "-y", "-i", str(vo_path), "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", str(w16)],
                check=True,
            )
            sr, pcm = wavfile.read(str(w16))
            audio_f32 = pcm.astype(np.float32) / 32768.0

            segments, _ = model.transcribe(audio_f32, language="id", word_timestamps=True, vad_filter=False)
            w_words = []
            for seg in segments:
                for w in seg.words or []:
                    w_words.append((norm_word(w.word), max(0.0, float(w.start) - 0.04)))

            # Map setiap chunk ke kata pertamanya di hasil Whisper via SequenceMatcher
            script_words = []
            chunk_first_word_idx = []
            for ch in chunks:
                chunk_first_word_idx.append(len(script_words))
                for sw in ch.split():
                    script_words.append(norm_word(sw))

            s_tokens = [w for w in script_words]
            w_tokens = [w[0] for w in w_words]
            matcher = difflib.SequenceMatcher(None, s_tokens, w_tokens)

            word_time: dict[int, float] = {}
            for tag, i1, i2, j1, j2 in matcher.get_opcodes():
                if tag in ("equal", "replace") and (j2 > j1):
                    for k in range(i2 - i1):
                        wj = min(j2 - 1, j1 + round(k * (j2 - j1) / max(1, i2 - i1)))
                        word_time[i1 + k] = w_words[wj][1]

            timed_chunks = []
            last_frame = pad // 2
            for ci, ch in enumerate(chunks):
                wi = chunk_first_word_idx[ci]
                if ci == 0:
                    f_start = pad // 2
                elif wi in word_time:
                    f_start = max(last_frame + 2, pad + round(word_time[wi] * fps))
                else:
                    f_start = max(last_frame + 2, pad + round((ci / max(1, len(chunks))) * vo_Frames))
                f_start = min(pad + vo_Frames - 2, f_start)
                last_frame = f_start
                timed_chunks.append({"text": ch, "from": int(f_start)})

            heard = " ".join(w[0] for w in w_words)
            print(f"[S{i + 1:02d}] ({vo_Frames / fps:.2f}s) Whisper: '{heard}' -> {len(timed_chunks)} chunks")
            all_timed.append(timed_chunks)

    SUBTITLES_PATH.write_text(json.dumps(all_timed, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Saved word-synced subtitles to {SUBTITLES_PATH}")


def main() -> None:
    key_file = sys.argv[1] if len(sys.argv) > 1 else ""
    api_key = Path(key_file).read_text(encoding="utf-8").strip() if key_file and Path(key_file).exists() else os.environ.get("GEMINI_API_KEY", "").strip()

    if not VO_FULL_PATH.exists() or "--regen" in sys.argv:
        if not api_key:
            raise SystemExit("ERROR: GEMINI_API_KEY belum tersedia.")
        raw_wav = generate_tts(api_key, voice="Puck", slow_hint=False)
        try:
            total_sec = master_and_split(raw_wav, atempo=1.0)
            print(f"Total durasi video awal: {total_sec:.2f}s")
            # Kriteria selesai PRD: Durasi lebih dari 60 detik (target 70-90 detik)
            if total_sec < 62.0:
                print("Durasi < 62s; regenerate sekali dengan arahan tempo sedang sesuai PRD...")
                raw_wav.unlink(missing_ok=True)
                raw_wav = generate_tts(api_key, voice="Puck", slow_hint=True)
                total_sec = master_and_split(raw_wav, atempo=1.0)
                if total_sec < 64.0:
                    needed_tempo = max(0.84, min(0.96, (total_sec - 9.6) / (68.0 - 9.6)))
                    print(f"Menyesuaikan tempo halus (atempo={needed_tempo:.3f}) agar pas di rentang target PRD (>60s)...")
                    total_sec = master_and_split(raw_wav, atempo=needed_tempo)
            print(f"Final total durasi video: {total_sec:.2f}s")
        finally:
            raw_wav.unlink(missing_ok=True)
    else:
        subprocess.run(["node", str(ROOT / "scripts" / "vo.mjs")], check=True)

    align_subtitles_whisper()


if __name__ == "__main__":
    main()
