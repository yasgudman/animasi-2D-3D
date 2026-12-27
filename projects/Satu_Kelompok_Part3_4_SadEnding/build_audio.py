import difflib
import json
import os
import re
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt
from faster_whisper import WhisperModel

SR = 44100
DURATION = 72.0
N_SAMPLES = int(SR * DURATION)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(BASE_DIR, "assets")
INT_DIR = os.path.join(BASE_DIR, "build")
os.makedirs(INT_DIR, exist_ok=True)

VO_RAW = os.path.join(ASSETS_DIR, "vo_full_sad.wav")
VO_44K = os.path.join(INT_DIR, "vo_full_sad_44k.wav")
VO_ONLY_72S = os.path.join(INT_DIR, "vo_only_72s.wav")
VO_ONLY_16K = os.path.join(INT_DIR, "vo_only_72s_16k.wav")
HTML_PATH = os.path.join(BASE_DIR, "scene_renderer.html")

KEY_WORDS = {
    "pagi,", "kepleset,", "like!", "panik", "banget!", "unlike", "ketahuan.",
    "telat.", "ngabarin", "dia.", "pengguna", "tidak", "ditemukan.", "di-block.",
    "hampa.", "palduy", "nengok", "nge-chat", "ngetik,", "hapus,", "kirim.",
    "nara", "maaf", "risih.", "centang", "biru.", "mengetik.", "jantung", "copot.",
    "unblock", "cewek", "private", "senyum", "pacarnya,", "kedokteran.",
    "figuran", "cerita", "orang.",
}

# Exact 11 Whisper-verified single-pass slices from assets/vo_full_sad.wav!
LEDA_SAD_SEGMENTS = [
    (1,   0.00,  4.90),
    (2,   5.10, 10.60),
    (3,  10.80, 17.30),
    (4,  17.56, 24.75),
    (5,  24.90, 32.68),
    (6,  32.80, 40.20),
    (7,  40.50, 52.52),
    (8,  52.74, 58.65),
    (9,  58.76, 67.62),
    (10, 67.82, 77.22),
    (11, 77.38, 83.10),
]

# Exact target windows (start, max_end, script text)
SCENE_SPECS = [
    (1,   0.25,  4.88, "Jam dua pagi, jempol gua beneran kepleset, kepencet like!"),
    (2,   5.18,  9.88, "Panik banget! Gua langsung tap unlike berkali-kali, berharap gak ketahuan."),
    (3,  10.20, 14.88, "Telat. Jam dua lewat empat belas, temennya udah keburu liat, terus ngabarin dia."),
    (4,  15.25, 21.85, "Paginya jam tujuh, gua cek lagi. Pengguna tidak ditemukan. Gua di-block."),
    (5,  22.30, 29.75, "Di kelas, semua mendadak terasa hampa. Palduy lewat di depan gua, tanpa nengok sedikit pun."),
    (6,  30.35, 35.88, "Malemnya, gua beranikan diri nge-chat dia. Ngetik, hapus, ketik lagi."),
    (7,  36.12, 43.92, "Akhirnya gua kirim. Dul, ini Nara Kelompok tujuh. Yang semalem kepencet like itu gua. Gua stalk kejauhan. Maaf ya, bikin lu risih."),
    (8,  44.08, 47.75, "Centang biru. Dia lagi mengetik. Jantung gua rasanya mau copot."),
    (9,  49.20, 55.85, "Haha santai Nar, udah gua unblock kok. Cuma kemarin cewek gua sempet nanya siapa yang like, jadi gua private bentar."),
    (10, 56.15, 61.88, "Besoknya di koridor kampus, gua liat dia senyum manis banget. Ternyata buat pacarnya, anak kedokteran."),
    (11, 62.25, 67.35, "Ternyata dari awal, gua cuma figuran di cerita orang."),
]


def lowpass(sig, cutoff, order=2):
    b, a = butter(order, cutoff / (0.5 * SR), btype="low")
    return filtfilt(b, a, sig)


def highpass(sig, cutoff, order=2):
    b, a = butter(order, cutoff / (0.5 * SR), btype="high")
    return filtfilt(b, a, sig)


def master_vocal(clip):
    x = highpass(clip, 85.0, order=2)
    env = lowpass(np.abs(x), 25.0, order=1)
    thresh, ratio = 0.14, 3.0
    gain = np.where(env > thresh, (thresh + (env - thresh) / ratio) / (env + 1e-6), 1.0)
    x = x * gain
    rms = np.sqrt(np.mean(x ** 2) + 1e-8)
    x = x * (0.33 / rms)
    x = np.tanh(x * 1.12) * 0.90
    fade = min(int(0.012 * SR), len(x) // 4)
    if fade > 0:
        x[:fade] *= np.linspace(0, 1, fade)
        x[-fade:] *= np.linspace(1, 0, fade)
    return x.astype(np.float32)


def trim_and_tighten_silences(clip, thresh=0.012, max_pause=0.22):
    win = int(0.02 * SR)
    rms = np.sqrt(np.convolve(clip ** 2, np.ones(win) / win, mode="same"))
    active = rms > thresh
    idx = np.where(active)[0]
    if len(idx) == 0:
        return clip
    pad = int(0.035 * SR)
    c0 = max(0, idx[0] - pad)
    c1 = min(len(clip), idx[-1] + pad)
    sub = clip[c0:c1]
    sub_act = active[c0:c1]
    max_s = int(max_pause * SR)
    out = []
    i, n = 0, len(sub)
    while i < n:
        if sub_act[i]:
            j = i
            while j < n and sub_act[j]:
                j += 1
            out.append(sub[i:j])
            i = j
        else:
            j = i
            while j < n and not sub_act[j]:
                j += 1
            if j - i > max_s:
                half = max_s // 2
                out.append(sub[i:i + half])
                out.append(sub[j - half:j])
            else:
                out.append(sub[i:j])
            i = j
    return np.concatenate(out).astype(np.float32)


def fit_clip_to_window(clip, max_dur, max_pause=0.20):
    clip = trim_and_tighten_silences(clip, max_pause=max_pause)
    dur = len(clip) / SR
    if dur <= max_dur:
        return clip
    ratio = min(1.30, dur / max_dur)
    tmp_in = os.path.join(INT_DIR, "_tmp_fit_in.wav")
    tmp_out = os.path.join(INT_DIR, "_tmp_fit_out.wav")
    wavfile.write(tmp_in, SR, (np.clip(clip, -1, 1) * 32767).astype(np.int16))
    subprocess.run(
        ["ffmpeg", "-y", "-i", tmp_in, "-filter:a", f"atempo={ratio:.4f}", "-ar", str(SR), "-ac", "1", tmp_out],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    _, out_data = wavfile.read(tmp_out)
    os.remove(tmp_in)
    os.remove(tmp_out)
    return (out_data.astype(np.float32) / 32768.0)


def synth_sad_bgm_72s():
    t = np.arange(N_SAMPLES, dtype=np.float32) / SR
    L = np.zeros(N_SAMPLES, dtype=np.float32)
    R = np.zeros(N_SAMPLES, dtype=np.float32)
    rng = np.random.default_rng(2026)

    beat = 0.75
    bar_dur = beat * 4.0

    minor_chords = [
        (110.00, [220.00, 261.63, 329.63, 392.00]),
        (87.31,  [174.61, 220.00, 261.63, 329.63]),
        (73.42,  [196.00, 220.00, 261.63, 349.23]),
        (82.41,  [164.81, 246.94, 293.66, 392.00]),
    ]
    warm_chords = [
        (130.81, [261.63, 329.63, 392.00, 493.88]),
        (110.00, [220.00, 261.63, 329.63, 392.00]),
        (87.31,  [174.61, 261.63, 329.63, 440.00]),
        (98.00,  [196.00, 293.66, 329.63, 493.88]),
    ]
    heartbreak_chords = [
        (87.31,  [174.61, 220.00, 261.63, 329.63]),
        (110.00, [220.00, 261.63, 329.63, 392.00]),
        (73.42,  [146.83, 220.00, 261.63, 329.63]),
        (82.41,  [164.81, 196.00, 246.94, 329.63]),
    ]

    for bi in range(24):
        b_start = bi * bar_dur
        if bi < 10:
            bass_f, notes = minor_chords[bi % 4]
            mode = "melancholy" if bi >= 5 else "tense"
        elif bi < 17:
            bass_f, notes = warm_chords[(bi - 10) % 4]
            mode = "warm"
        else:
            bass_f, notes = heartbreak_chords[(bi - 17) % 4]
            mode = "heartbreak"

        i0 = int(b_start * SR)
        n = min(int((bar_dur + 0.15) * SR), N_SAMPLES - i0)
        nt = np.arange(n, dtype=np.float32) / SR
        b_env = np.minimum(1.0, nt / 0.08) * np.exp(-nt * 0.55)
        b_amp = 0.15 if mode == "heartbreak" else 0.19
        bass = (0.85 * np.sin(2 * np.pi * bass_f * nt) + 0.15 * np.sin(2 * np.pi * bass_f * 2 * nt)) * b_env * b_amp
        L[i0:i0 + n] += bass
        R[i0:i0 + n] += bass

        hits = [(0.0, 0.19)] if mode in ("melancholy", "heartbreak") else [(0.0, 0.20), (beat * 2.0, 0.14)]
        for hit_off, amp in hits:
            for ni, freq in enumerate(notes):
                ns = b_start + hit_off + ni * (0.09 if mode == "heartbreak" else 0.045)
                if ns >= DURATION - 0.15:
                    continue
                i0 = int(ns * SR)
                n = min(int(2.8 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                env = np.minimum(1.0, nt / 0.03) * np.exp(-nt * (0.82 if mode == "heartbreak" else 1.05))
                wave = (
                    0.74 * np.sin(2 * np.pi * freq * nt)
                    + 0.18 * np.sin(2 * np.pi * freq * 2 * nt) * np.exp(-nt * 2.2)
                    + 0.08 * np.sin(2 * np.pi * freq * 3 * nt) * np.exp(-nt * 4.5)
                ) * env * amp
                pan = 0.35 + (ni / 3.0) * 0.30
                L[i0:i0 + n] += wave * (1.0 - pan)
                R[i0:i0 + n] += wave * pan

        if mode == "heartbreak" and bi >= 19:
            for boff, nidx in [(0.75, 3), (2.25, 1)]:
                ms = b_start + boff * beat
                if ms >= DURATION - 0.8:
                    continue
                i0 = int(ms * SR)
                n = min(int(1.6 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                mf = notes[nidx % len(notes)] * 2.0
                env = np.minimum(1.0, nt / 0.015) * np.exp(-nt * 2.1)
                note = (0.8 * np.sin(2 * np.pi * mf * nt) + 0.2 * np.sin(2 * np.pi * mf * 2 * nt) * np.exp(-nt * 4)) * env * 0.10
                L[i0:i0 + n] += note * 0.48
                R[i0:i0 + n] += note * 0.52

        if mode in ("tense", "warm"):
            for k_off in [0.0, 2.5 * beat]:
                ks = b_start + k_off
                if ks >= DURATION - 0.1:
                    continue
                i0 = int(ks * SR)
                n = min(int(0.16 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                kf = 95.0 * np.exp(-nt * 22.0) + 42.0
                kick = np.sin(2 * np.pi * np.cumsum(kf) / SR) * np.exp(-nt * 16.0) * 0.16
                L[i0:i0 + n] += kick
                R[i0:i0 + n] += kick

    L = lowpass(L, 3000, order=2)
    R = lowpass(R, 3000, order=2)

    env = np.ones(N_SAMPLES, dtype=np.float32) * 0.68
    env *= np.clip(t / 0.35, 0, 1)
    quiet_s8 = 1.0 - 0.90 * np.clip((t - 44.20) / 0.45, 0, 1) * np.clip((49.30 - t) / 0.35, 0, 1)
    env *= quiet_s8
    chill_dip = 1.0 - 0.45 * np.exp(-((t - 52.3) / 0.8) ** 2)
    env *= chill_dip
    env *= np.clip((72.0 - t) / 2.2, 0, 1)
    return L * env, R * env


def add_sfx_sad_72s(L, R):
    rng = np.random.default_rng(77)

    def mix(start_s, sig, gain=1.0, pan=0.5):
        i0 = int(start_s * SR)
        if i0 >= N_SAMPLES:
            return
        n = min(len(sig), N_SAMPLES - i0)
        if n <= 0:
            return
        L[i0:i0 + n] += sig[:n] * gain * (1.0 - pan * 0.25)
        R[i0:i0 + n] += sig[:n] * gain * (0.75 + pan * 0.25)

    def tap_click(ts, freq=1850.0, gain=0.42):
        n = int(0.055 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        sig = (
            np.sin(2 * np.pi * freq * nt) * np.exp(-nt * 110.0)
            + 0.45 * np.sin(2 * np.pi * freq * 1.8 * nt) * np.exp(-nt * 150.0)
        )
        mix(ts, sig, gain=gain)

    tap_click(1.45, freq=2100.0, gain=0.65)
    n = int(0.70 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    mix(1.46, np.sin(2 * np.pi * np.cumsum(140.0 * np.exp(-nt * 4.5) + 42.0) / SR) * np.exp(-nt * 4.2), gain=0.72)

    for idx, tt in enumerate([5.65, 6.35, 7.05, 7.75, 8.45]):
        tap_click(tt, freq=1650.0 + idx * 110.0, gain=0.48)

    for off, f in [(0.0, 987.77), (0.09, 1318.51)]:
        n = int(0.32 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        mix(10.65 + off, (np.sin(2 * np.pi * f * nt) + 0.3 * np.sin(2 * np.pi * f * 2 * nt)) * np.exp(-nt * 10.0), gain=0.38)

    for k in range(8):
        tap_click(15.40 + k * 0.19, freq=1400.0 + k * 55.0, gain=0.20)
    n = int(0.42 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    crk = highpass(rng.normal(0, 1, n).astype(np.float32), 1600, order=2) * np.exp(-nt * 22.0)
    thud = np.sin(2 * np.pi * (120 * np.exp(-nt * 8) + 45) * nt) * np.exp(-nt * 11.0)
    mix(18.55, crk * 0.55 + thud * 0.65, gain=0.72)

    for step_i in range(7):
        n = int(0.09 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        mix(24.0 + step_i * 0.58, lowpass(rng.normal(0, 1, n).astype(np.float32), 450, order=2) * np.exp(-nt * 35.0), gain=0.24, pan=max(0.0, min(1.0, 1.0 - step_i / 6.0)))

    tap_click(30.10, freq=880.0, gain=0.24)
    tap_click(30.85, freq=1900.0, gain=0.45)
    n = int(0.38 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    mix(30.95, lowpass(rng.normal(0, 1, n).astype(np.float32), 1600, order=2) * np.sin(np.pi * nt / 0.38) ** 2, gain=0.28)

    for k in range(13):
        tap_click(31.68 + k * 0.11, freq=1420.0 + (k % 4) * 90.0, gain=0.22)
    for k in range(10):
        tap_click(33.50 + k * 0.088, freq=920.0, gain=0.25)
    for k in range(22):
        tap_click(34.62 + k * 0.118, freq=1480.0 + (k % 5) * 85.0, gain=0.22)

    tap_click(37.40, freq=2150.0, gain=0.42)
    n = int(0.34 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    sw = (lowpass(rng.normal(0, 1, n).astype(np.float32), 2400, order=2) * 0.65 + np.sin(2 * np.pi * np.cumsum(380.0 + nt * 1800.0) / SR) * 0.25) * np.sin(np.pi * nt / 0.34) ** 1.6
    mix(37.42, sw, gain=0.46)

    tap_click(43.00, freq=1500.0, gain=0.20)
    tap_click(43.50, freq=1750.0, gain=0.24)
    n = int(0.32 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    mix(44.00, (np.sin(2 * np.pi * 1396.9 * nt) + 0.4 * np.sin(2 * np.pi * 2093.0 * nt)) * np.exp(-nt * 9.5), gain=0.34)

    for bt in [45.20, 46.20, 47.45, 48.35]:
        for offset, f0, amp in [(0.0, 76.0, 0.85), (0.19, 58.0, 0.60)]:
            n = int(0.24 * SR)
            nt = np.arange(n, dtype=np.float32) / SR
            hb = np.sin(2 * np.pi * np.cumsum(f0 * np.exp(-nt * 5.0) + 32.0) / SR) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 14.5)
            mix(bt + offset, hb, gain=amp)

    for off, mult in [(0.0, 1.0), (0.075, 1.334)]:
        n = int(0.30 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        mix(49.25 + off, np.sin(2 * np.pi * 880.0 * mult * nt) * np.minimum(1.0, nt / 0.008) * np.exp(-nt * 11.0), gain=0.40)

    tap_click(51.95, freq=1240.0, gain=0.34)
    n = int(1.6 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    mix(52.00, (np.sin(2 * np.pi * 65.4 * nt) + 0.35 * np.sin(2 * np.pi * 130.8 * nt)) * np.minimum(1.0, nt / 0.08) * np.exp(-nt * 1.9), gain=0.42)

    for idx, f in enumerate([1046.5, 1318.5, 1568.0]):
        n = int(0.75 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        mix(56.15 + idx * 0.10, np.sin(2 * np.pi * f * nt) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 4.2), gain=0.14)

    n = int(1.8 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    mix(58.85, lowpass(rng.normal(0, 1, n).astype(np.float32), 420, order=2) * np.sin(np.pi * nt / 1.8) ** 2, gain=0.24)


def norm_tok(w):
    t = re.sub(r"[^a-z0-9]", "", w.lower())
    # Normalize common Whisper Indonesian phonetic variations
    repl = {"gue": "gua", "2": "dua", "7": "tujuh", "14": "empatbelas", "cantang": "centang", "cantung": "jantung", "paldu": "palduy", "dual": "dul", "stall": "stalk", "ketauan": "ketahuan"}
    return repl.get(t, t)


def align_scene_words(script_words, whisper_words, fallback_t0, fallback_t1):
    """Align clean Indonesian script words onto exact Whisper millisecond word timestamps per scene."""
    if not whisper_words:
        # Fallback proportional (should never happen)
        dur = (fallback_t1 - fallback_t0) / max(1, len(script_words))
        return [{"s": round(fallback_t0 + i * dur, 3), "e": round(fallback_t0 + (i + 1) * dur, 3), "word": w, "key": w.lower() in KEY_WORDS}
                for i, w in enumerate(script_words)]

    # Flatten whisper words into character timeline so merged/split words ("ke"+"pleset", "narak"+"lompok") map cleanly!
    w_chars = []
    for ww in whisper_words:
        nt = norm_tok(ww["w"])
        if not nt:
            continue
        s, e = ww["s"], ww["e"]
        L = len(nt)
        for ci, ch in enumerate(nt):
            w_chars.append((ch, s + (e - s) * (ci / L), s + (e - s) * ((ci + 1) / L)))

    w_str = "".join(c for c, _, _ in w_chars)
    s_spans = []
    s_str_parts = []
    pos = 0
    for w in script_words:
        nt = norm_tok(w) or "x"
        s_spans.append((pos, pos + len(nt), w))
        s_str_parts.append(nt)
        pos += len(nt)
    s_str = "".join(s_str_parts)

    # SequenceMatcher character alignment between script string and Whisper string!
    sm = difflib.SequenceMatcher(None, s_str, w_str, autojunk=False)
    char_times = [None] * len(s_str)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                char_times[i1 + k] = (w_chars[j1 + k][1], w_chars[j1 + k][2])
        elif tag == "replace" and (j2 > j1):
            t_start = w_chars[j1][1]
            t_end = w_chars[j2 - 1][2]
            span = max(1, i2 - i1)
            for k in range(i2 - i1):
                char_times[i1 + k] = (t_start + (t_end - t_start) * (k / span),
                                      t_start + (t_end - t_start) * ((k + 1) / span))

    # Fill any unmatched characters by linear interpolation between neighbors
    first_valid = next((i for i, x in enumerate(char_times) if x is not None), None)
    if first_valid is None:
        t0, t1 = whisper_words[0]["s"], whisper_words[-1]["e"]
        for i in range(len(char_times)):
            char_times[i] = (t0 + (t1 - t0) * i / len(char_times), t0 + (t1 - t0) * (i + 1) / len(char_times))
    else:
        for i in range(first_valid):
            char_times[i] = char_times[first_valid]
        last_valid = first_valid
        for i in range(first_valid + 1, len(char_times)):
            if char_times[i] is None:
                char_times[i] = char_times[last_valid]
            else:
                last_valid = i

    subs = []
    for i1, i2, w in s_spans:
        ts = min(char_times[k][0] for k in range(i1, i2))
        te = max(char_times[k][1] for k in range(i1, i2))
        # Slight -0.03s lead-in clamped to scene start so visual pop peaks cleanly right when consonant hits ear!
        ts = max(fallback_t0 - 0.02, ts - 0.03)
        te = min(fallback_t1 + 0.12, max(ts + 0.14, te + 0.04))
        subs.append({"s": round(ts, 3), "e": round(te, 3), "word": w, "key": w.lower() in KEY_WORDS})

    # Ensure strictly non-overlapping sequential intervals
    for i in range(len(subs) - 1):
        if subs[i]["e"] > subs[i + 1]["s"]:
            subs[i]["e"] = round(max(subs[i]["s"] + 0.08, subs[i + 1]["s"]), 3)
    return subs


def main():
    if not os.path.exists(VO_RAW):
        raise RuntimeError(f"Missing VO: {VO_RAW}")

    subprocess.run(
        ["ffmpeg", "-y", "-i", VO_RAW, "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", VO_44K],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    sr, data = wavfile.read(VO_44K)
    assert sr == SR
    full = data.astype(np.float32) / 32768.0

    L_bgm, R_bgm = synth_sad_bgm_72s()
    L_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    R_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    duck = np.ones(N_SAMPLES, dtype=np.float32)

    timings = {}
    for (s_num, src0, src1), (_, tgt_start, tgt_max_end, _) in zip(LEDA_SAD_SEGMENTS, SCENE_SPECS):
        raw_clip = full[int(src0 * SR):int(src1 * SR)]
        clip = master_vocal(raw_clip)
        if s_num == 11:
            max_p = 0.35
        elif s_num in (3, 7, 8, 9, 10):
            max_p = 0.14
        else:
            max_p = 0.20
        clip = fit_clip_to_window(clip, tgt_max_end - tgt_start, max_pause=max_p)
        dur = len(clip) / SR
        i0 = int(tgt_start * SR)
        n = min(len(clip), N_SAMPLES - i0)
        L_vo[i0:i0 + n] += clip[:n]
        R_vo[i0:i0 + n] += clip[:n]

        d0 = max(0, i0 - int(0.08 * SR))
        d1 = min(N_SAMPLES, i0 + n + int(0.12 * SR))
        duck[d0:d1] = 0.50

        timings[str(s_num)] = {"start": round(tgt_start, 3), "end": round(tgt_start + dur, 3), "dur": round(dur, 3)}
        print(f"Scene {s_num:02d} Leda VO: src {src0:.2f}..{src1:.2f}s -> placed {tgt_start:.2f}..{tgt_start + dur:.2f}s (dur {dur:.2f}s)")

    # Save exact 72s solo VO track & run Whisper directly on it for millisecond word-level subtitle lock!
    wavfile.write(VO_ONLY_72S, SR, (np.clip(L_vo, -1, 1) * 32767).astype(np.int16))
    subprocess.run(
        ["ffmpeg", "-y", "-i", VO_ONLY_72S, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", VO_ONLY_16K],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    _, d16 = wavfile.read(VO_ONLY_16K)
    audio16 = d16.astype(np.float32) / 32768.0

    print("Running faster-whisper forced word alignment on final 72s VO track...")
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)
    whisp_words = []
    for seg in segs:
        if seg.words:
            for w in seg.words:
                whisp_words.append({"s": float(w.start), "e": float(w.end), "w": w.word.strip()})
    print(f"Whisper aligned {len(whisp_words)} words across final 72s VO timeline!")

    # Align each scene's script words to the Whisper words inside that exact scene's [start, end] window!
    all_subs = []
    for s_num, tgt_start, _, text in SCENE_SPECS:
        t0 = timings[str(s_num)]["start"]
        t1 = timings[str(s_num)]["end"]
        scene_w = [w for w in whisp_words if (w["s"] + w["e"]) * 0.5 >= t0 - 0.15 and (w["s"] + w["e"]) * 0.5 <= t1 + 0.15]
        aligned = align_scene_words(text.split(), scene_w, t0, t1)
        all_subs.extend(aligned)
        sample_str = " | ".join(f"{x['word']}@{x['s']:.2f}" for x in aligned[:5])
        print(f"  S{s_num:02d} synced ({len(aligned)}w): {sample_str} ...")

    duck = lowpass(duck, 6.0, order=2)
    L = L_bgm * duck + L_vo * 1.15
    R = R_bgm * duck + R_vo * 1.15
    add_sfx_sad_72s(L, R)

    stereo = np.stack([L, R], axis=1)
    stereo = np.tanh(stereo * 1.08) * 0.94

    out_wav = os.path.join(INT_DIR, "master_audio_sad.wav")
    wavfile.write(out_wav, SR, (np.clip(stereo, -1, 1) * 32767).astype(np.int16))

    with open(os.path.join(ASSETS_DIR, "vo_timings_sad.json"), "w") as f:
        json.dump(timings, f, indent=2)
    with open(os.path.join(ASSETS_DIR, "subtitles_sad.json"), "w") as f:
        json.dump(all_subs, f, indent=2, ensure_ascii=False)

    html = open(HTML_PATH, encoding="utf-8").read()
    subs_js = json.dumps(all_subs, ensure_ascii=False)
    html = re.sub(r"const SUBTITLES = \[.*?\];", f"const SUBTITLES = {subs_js};", html, count=1, flags=re.S)
    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"DONE! Saved 72s audio -> {out_wav} and millisecond-locked {len(all_subs)} subtitles into scene_renderer.html")


if __name__ == "__main__":
    main()
