import json
import os
import re
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt

SR = 44100
DURATION = 60.0
N_SAMPLES = int(SR * DURATION)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(BASE_DIR, "assets")
INT_DIR = os.path.join(BASE_DIR, "build")
os.makedirs(INT_DIR, exist_ok=True)

VO_RAW = os.path.join(ASSETS_DIR, "vo_full_part34.wav")
VO_44K = os.path.join(INT_DIR, "vo_full_part34_44k.wav")
SRT_PATH = os.path.join(INT_DIR, "vo_raw.srt")
HTML_PATH = os.path.join(BASE_DIR, "scene_renderer.html")

KEY_WORDS = {
    "pagi,", "kepleset,", "like!", "panik", "banget!", "unlike", "ketahuan.",
    "telat.", "ngabarin", "dia.", "pengguna", "tidak", "ditemukan.", "di-block.",
    "hampa.", "palduy", "nengok", "nge-chat", "ngetik,", "hapus,", "kirim.",
    "nara", "maaf", "risih.", "centang", "biru.", "mengetik.", "jantung", "copot.",
    "jujur", "kaget,", "makasih", "tanya", "aja.", "pratama", "mengikuti", "balik.",
}

# Exact 10 clean single-pass slices from Gemini TTS Leda (assets/vo_full_part34.wav)
LEDA_SEGMENTS = [
    (1,  0.24,  4.56),
    (2,  5.24,  9.62),
    (3, 10.34, 15.91),
    (4, 16.47, 21.77),
    (5, 22.40, 28.58),
    (6, 29.11, 34.40),
    (7, 34.95, 44.31),
    (8, 44.89, 48.97),
    (9, 49.52, 55.37),
    (10, 55.94, 59.30),
]

SCENE_SPECS = [
    (1,  0.28,  4.85, "Jam dua pagi, jempol gua beneran kepleset, kepencet like!"),
    (2,  5.20,  9.85, "Panik banget! Gua langsung tap unlike berkali-kali, berharap gak ketahuan."),
    (3,  10.22, 14.88, "Telat. Jam dua lewat empat belas, temennya udah keburu liat, terus ngabarin dia."),
    (4,  15.30, 21.85, "Paginya jam tujuh, gua cek lagi. Pengguna tidak ditemukan. Gua di-block."),
    (5,  22.35, 29.75, "Di kelas, semua mendadak terasa hampa. Palduy lewat di depan gua, tanpa nengok sedikit pun."),
    (6,  30.40, 35.88, "Malemnya, gua beranikan diri nge-chat dia. Ngetik, hapus, ketik lagi."),
    (7,  36.10, 43.92, "Akhirnya gua kirim. Dul, ini Nara Kelompok tujuh. Yang semalem kepencet like itu gua. Gua stalk kejauhan. Maaf ya, bikin lu risih."),
    (8,  44.08, 47.55, "Centang biru. Dia lagi mengetik. Jantung gua rasanya mau copot."),
    (9,  49.18, 54.88, "Jujur kaget, tapi makasih udah ngomong. Lain kali kalo mau tau apa-apa, tanya gua aja."),
    (10, 55.15, 58.75, "Dan malam itu, palduy pratama mulai mengikuti balik."),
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


def parse_srt_time(ts):
    h, m, rest = ts.split(":")
    s, ms = rest.replace(".", ",").split(",")
    return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000.0


def load_srt_entries(path):
    if not os.path.exists(path):
        return []
    raw = open(path, encoding="utf-8").read().strip()
    entries = []
    for blk in re.split(r"\n\s*\n", raw):
        lines = [ln.strip() for ln in blk.splitlines() if ln.strip()]
        if len(lines) >= 3 and "-->" in lines[1]:
            t0, t1 = [p.strip() for p in lines[1].split("-->")]
            txt = " ".join(lines[2:])
            entries.append((parse_srt_time(t0), parse_srt_time(t1), txt))
    return entries


def detect_speech_regions(full):
    win = int(0.02 * SR)
    rms = np.sqrt(np.convolve(full ** 2, np.ones(win) / win, mode="same"))
    active = rms > 0.012
    regs = []
    in_r, s = False, 0
    for i, a in enumerate(active):
        if a and not in_r:
            s, in_r = i, True
        elif not a and in_r:
            regs.append([s / SR, i / SR])
            in_r = False
    if in_r:
        regs.append([s / SR, len(full) / SR])
    # Merge small intra-sentence gaps (<0.32s)
    merged = []
    for r in regs:
        if merged and r[0] - merged[-1][1] < 0.32:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    return merged


def map_srt_to_10_scenes(srt_entries):
    """Group edge-tts SRT subtitle blocks back into our 10 scene lines."""
    if not srt_entries:
        return None
    # Match sequential words across srt_entries to each of the 10 SCENE_SPECS
    def norm(s):
        return re.sub(r"[^a-z0-9]+", "", s.lower())

    scene_ranges = []
    idx = 0
    for s_num, _, _, expected_text in SCENE_SPECS:
        target_words = [norm(w) for w in expected_text.split() if norm(w)]
        collected = []
        t_start = None
        t_end = None
        while idx < len(srt_entries) and len(collected) < len(target_words):
            e0, e1, etxt = srt_entries[idx]
            if t_start is None:
                t_start = e0
            t_end = e1
            collected.extend([norm(w) for w in etxt.split() if norm(w)])
            idx += 1
        if t_start is None:
            return None
        scene_ranges.append((s_num, max(0.0, t_start - 0.04), t_end + 0.06))
    return scene_ranges


def trim_and_tighten_silences(clip, thresh=0.012, max_pause=0.20):
    """Trim leading/trailing silence and cap long internal pauses so natural speech fits scene windows."""
    win = int(0.02 * SR)
    rms = np.sqrt(np.convolve(clip ** 2, np.ones(win) / win, mode="same"))
    active = rms > thresh
    idx = np.where(active)[0]
    if len(idx) == 0:
        return clip
    pad = int(0.04 * SR)
    c0 = max(0, idx[0] - pad)
    c1 = min(len(clip), idx[-1] + pad)
    sub = clip[c0:c1]
    sub_act = active[c0:c1]
    # Compress internal silence runs longer than max_pause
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


def fit_clip_to_window(clip, max_dur):
    """If a spoken clip slightly exceeds its scene window, mildly time-compress cleanly via ffmpeg atempo."""
    clip = trim_and_tighten_silences(clip, max_pause=0.18)
    dur = len(clip) / SR
    if dur <= max_dur:
        return clip
    ratio = min(1.26, dur / max_dur)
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


def synth_emotional_bgm_60s():
    """60s dynamic lo-fi Rhodes + bass + groove adapting to Part 3 (panic/sad) -> Part 4 (suspense -> warm relief)."""
    t = np.arange(N_SAMPLES, dtype=np.float32) / SR
    L = np.zeros(N_SAMPLES, dtype=np.float32)
    R = np.zeros(N_SAMPLES, dtype=np.float32)
    rng = np.random.default_rng(3434)

    beat = 0.75  # 80 BPM -> 1 bar = 3.0s -> 20 bars = 60s!
    bar_dur = beat * 4.0

    # Minor/tense chords for Part 3 (bars 0..9: 0..30s), warm hopeful major chords for Part 4 (bars 10..19: 30..60s)
    part3_chords = [
        (110.00, [220.00, 261.63, 329.63, 392.00]),  # Am7
        (87.31,  [174.61, 220.00, 261.63, 329.63]),  # Fmaj7
        (73.42,  [196.00, 220.00, 261.63, 349.23]),  # Dm7
        (82.41,  [164.81, 246.94, 293.66, 392.00]),  # Em7
    ]
    part4_chords = [
        (130.81, [261.63, 329.63, 392.00, 493.88]),  # Cmaj7
        (110.00, [220.00, 261.63, 329.63, 392.00]),  # Am7
        (87.31,  [174.61, 261.63, 329.63, 440.00]),  # Fmaj7
        (98.00,  [196.00, 293.66, 329.63, 493.88]),  # G6
    ]

    for bi in range(20):
        b_start = bi * bar_dur
        if bi < 10:
            bass_f, notes = part3_chords[bi % len(part3_chords)]
            mood = "melancholy" if bi >= 5 else "tense"
        else:
            bass_f, notes = part4_chords[(bi - 10) % len(part4_chords)]
            mood = "warm"

        # 1. Warm bass root
        i0 = int(b_start * SR)
        n = min(int((bar_dur + 0.1) * SR), N_SAMPLES - i0)
        nt = np.arange(n, dtype=np.float32) / SR
        b_env = np.minimum(1.0, nt / 0.06) * np.exp(-nt * 0.65)
        bass = (0.8 * np.sin(2 * np.pi * bass_f * nt) + 0.2 * np.sin(2 * np.pi * bass_f * 2 * nt)) * b_env * 0.20
        L[i0:i0 + n] += bass
        R[i0:i0 + n] += bass

        # 2. Rhodes chords
        hits = [(0.0, 0.19)] if mood == "melancholy" else [(0.0, 0.20), (beat * 2.0, 0.14)]
        for hit_off, amp in hits:
            for ni, freq in enumerate(notes):
                ns = b_start + hit_off + ni * 0.045
                if ns >= DURATION - 0.1:
                    continue
                i0 = int(ns * SR)
                n = min(int(2.3 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                env = np.minimum(1.0, nt / 0.025) * np.exp(-nt * 1.05)
                wave = (
                    0.72 * np.sin(2 * np.pi * freq * nt)
                    + 0.20 * np.sin(2 * np.pi * freq * 2 * nt) * np.exp(-nt * 2.1)
                    + 0.08 * np.sin(2 * np.pi * freq * 3 * nt) * np.exp(-nt * 4.5)
                ) * env * amp
                pan = 0.35 + (ni / 3.0) * 0.30
                L[i0:i0 + n] += wave * (1.0 - pan)
                R[i0:i0 + n] += wave * pan

        # 3. Gentle high plucks during warm Part 4 resolution (49..60s) & Scene 6 typing
        if bi >= 10:
            mel_pattern = [(0.5, 1), (1.5, 3), (2.5, 2), (3.25, 3)]
            for boff, nidx in mel_pattern:
                ms = b_start + boff * beat
                if ms >= DURATION - 0.1:
                    continue
                i0 = int(ms * SR)
                n = min(int(0.85 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                mf = notes[nidx % len(notes)] * 2.0
                env = np.minimum(1.0, nt / 0.012) * np.exp(-nt * 4.0)
                pluck = np.sin(2 * np.pi * mf * nt) * env * (0.09 if bi >= 16 else 0.055)
                L[i0:i0 + n] += pluck * 0.45
                R[i0:i0 + n] += pluck * 0.55

        # 4. Soft groove (skip during sad Scene 5 21..30s and during Scene 8 silence!)
        if mood != "melancholy":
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
            for s_off in [1.0 * beat, 3.0 * beat]:
                ss = b_start + s_off
                if ss >= DURATION - 0.1:
                    continue
                i0 = int(ss * SR)
                n = min(int(0.08 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                brush = lowpass(rng.normal(0, 1, n).astype(np.float32), 2600, order=2) * np.exp(-nt * 38.0) * 0.07
                L[i0:i0 + n] += brush * 0.55
                R[i0:i0 + n] += brush * 0.45

    L = lowpass(L, 3200, order=2)
    R = lowpass(R, 3200, order=2)

    # Emotional volume envelope
    env = np.ones(N_SAMPLES, dtype=np.float32) * 0.68
    env *= np.clip(t / 0.35, 0, 1)
    # Scene 1 brief suspense dip right before slip at 1.45s
    env *= (1.0 - 0.55 * np.exp(-((t - 1.1) / 0.45) ** 2))
    # Scene 8 (44.3..49.2s): DRAMATIC SILENCE ("hening, detak jantung")!
    quiet_s8 = 1.0 - 0.90 * np.clip((t - 44.20) / 0.45, 0, 1) * np.clip((49.35 - t) / 0.35, 0, 1)
    env *= quiet_s8
    # Scene 9-10 (49.4..58.5s): Warm romantic swell!
    env += 0.22 * np.clip((t - 49.4) / 1.2, 0, 1) * np.clip((59.2 - t) / 1.0, 0, 1)
    # Clean fade-out at 59.3..60.0s
    env *= np.clip((60.0 - t) / 0.70, 0, 1)

    return L * env, R * env


def add_sfx_part34(L, R):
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

    # 1. Scene 1 (1.45s): Accidental like tap + shock bass jolt sting!
    tap_click(1.45, freq=2100.0, gain=0.65)
    n = int(0.70 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    f_sw = 140.0 * np.exp(-nt * 4.5) + 42.0
    shock = np.sin(2 * np.pi * np.cumsum(f_sw) / SR) * np.exp(-nt * 4.2) + 0.35 * np.sin(2 * np.pi * 620 * nt) * np.exp(-nt * 12.0)
    mix(1.46, shock, gain=0.72)

    # 2. Scene 2 (5.65..8.45s): Rapid panic UNLIKE taps x5!
    for idx, tt in enumerate([5.65, 6.35, 7.05, 7.75, 8.45]):
        tap_click(tt, freq=1650.0 + idx * 110.0, gain=0.48)

    # 3. Scene 3 (10.65s): Lock-screen notification chime + subtle phone buzz!
    for off, f in [(0.0, 987.77), (0.09, 1318.51)]:
        n = int(0.32 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        ch = (np.sin(2 * np.pi * f * nt) + 0.3 * np.sin(2 * np.pi * f * 2 * nt)) * np.exp(-nt * 10.0)
        mix(10.65 + off, ch, gain=0.38)
    n = int(0.22 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    buzz = np.sin(2 * np.pi * 145.0 * nt) * np.sin(np.pi * nt / 0.22) ** 2
    mix(10.64, buzz, gain=0.22)

    # 4. Scene 4 (15.4..17.0s): Typing palduy.pratama + (18.55s) HEART CRACK shatter!
    for k in range(8):
        tap_click(15.40 + k * 0.19, freq=1400.0 + k * 55.0, gain=0.20)
    # Heart crack "krak!"
    n = int(0.42 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    crk = highpass(rng.normal(0, 1, n).astype(np.float32), 1600, order=2) * np.exp(-nt * 22.0)
    thud = np.sin(2 * np.pi * (120 * np.exp(-nt * 8) + 45) * nt) * np.exp(-nt * 11.0)
    mix(18.55, crk * 0.55 + thud * 0.65, gain=0.72)

    # 5. Scene 5 (23.8..28.2s): Soft distant footsteps as Palduy walks past without looking
    for step_i in range(7):
        st = 24.0 + step_i * 0.58
        n = int(0.09 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        step = lowpass(rng.normal(0, 1, n).astype(np.float32), 450, order=2) * np.exp(-nt * 35.0)
        mix(st, step, gain=0.24, pan=max(0.0, min(1.0, 1.0 - step_i / 6.0)))

    # 6. Scene 6 (30.05s notif pop, 30.85s tap, 31.0s zoom whoosh, 31.65..36.0s WA typing + backspace!)
    tap_click(30.10, freq=880.0, gain=0.24)
    tap_click(30.85, freq=1900.0, gain=0.45)
    n = int(0.38 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    whoosh = lowpass(rng.normal(0, 1, n).astype(np.float32), 1600, order=2) * np.sin(np.pi * nt / 0.38) ** 2
    mix(30.95, whoosh, gain=0.28)

    # Typing Draft 1 (31.65..33.10s)
    for k in range(13):
        tap_click(31.68 + k * 0.11, freq=1420.0 + (k % 4) * 90.0, gain=0.22)
    # Rapid Backspace delete clicks (33.50..34.40s — deeper tone!)
    for k in range(10):
        tap_click(33.50 + k * 0.088, freq=920.0, gain=0.25)
    # Retyping final message (34.62..37.25s)
    for k in range(22):
        tap_click(34.62 + k * 0.118, freq=1480.0 + (k % 5) * 85.0, gain=0.22)

    # 7. Scene 7 (37.40s): Send button pop + upward SWOOSH!
    tap_click(37.40, freq=2150.0, gain=0.42)
    n = int(0.34 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    # Upward frequency-swept airy swoosh
    sw_noise = lowpass(rng.normal(0, 1, n).astype(np.float32), 2400, order=2)
    sw_tone = np.sin(2 * np.pi * np.cumsum(380.0 + nt * 1800.0) / SR) * 0.25
    sw_env = np.sin(np.pi * nt / 0.34) ** 1.6
    mix(37.42, (sw_noise * 0.65 + sw_tone) * sw_env, gain=0.46)

    # Status ticks progression (43.0s check1, 43.5s check2 grey, 44.0s BLUE CHECK chime!)
    tap_click(43.00, freq=1500.0, gain=0.20)
    tap_click(43.50, freq=1750.0, gain=0.24)
    n = int(0.32 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    blue_ping = (np.sin(2 * np.pi * 1396.9 * nt) + 0.4 * np.sin(2 * np.pi * 2093.0 * nt)) * np.exp(-nt * 9.5)
    mix(44.00, blue_ping, gain=0.34)

    # 8. Scene 8 (45.2, 46.2, 47.45, 48.35s): Deep cinematic lub-dub heartbeat during silence + Nara cutaway!
    for bt in [45.20, 46.20, 47.45, 48.35]:
        for offset, f0, amp in [(0.0, 76.0, 0.85), (0.19, 58.0, 0.60)]:
            n = int(0.24 * SR)
            nt = np.arange(n, dtype=np.float32) / SR
            f_sw = f0 * np.exp(-nt * 5.0) + 32.0
            hb = np.sin(2 * np.pi * np.cumsum(f_sw) / SR) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 14.5)
            mix(bt + offset, hb, gain=amp)

    # 9. Scene 9 (49.25s & 51.85s): Custom warm incoming chat notification pops ("bloop-ting!")
    for nt_s, base_f in [(49.25, 880.0), (51.85, 1046.5)]:
        for off, mult in [(0.0, 1.0), (0.075, 1.334)]:
            n = int(0.30 * SR)
            nt = np.arange(n, dtype=np.float32) / SR
            pop = (np.sin(2 * np.pi * base_f * mult * nt) + 0.3 * np.sin(2 * np.pi * base_f * mult * 2 * nt)) * np.minimum(1.0, nt / 0.008) * np.exp(-nt * 11.0)
            mix(nt_s + off, pop, gain=0.42)

    # 10. Scene 10 (55.15s): Dreamy sparkle chime shimmer for follow notification + warm TAMAT bloom!
    for idx, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0, 2637.0]):
        n = int(1.05 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        ch = np.sin(2 * np.pi * f * nt) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 3.6)
        mix(55.12 + idx * 0.09, ch, gain=0.18, pan=0.25 + idx * 0.12)


def build_word_subtitles(scene_timings):
    """Distribute one-word pop timings proportionally by syllable/char length inside each spoken clip."""
    subs = []
    for s_num, _, _, text in SCENE_SPECS:
        info = scene_timings[str(s_num)]
        t0, t1 = info["start"], info["end"]
        words = text.split()
        weights = [max(2.0, len(re.sub(r"[^a-zA-Z0-9]", "", w)) + (1.6 if w[-1] in ".!?" else 0.0)) for w in words]
        total_w = sum(weights)
        cur = t0
        for w, wt in zip(words, weights):
            dur = (t1 - t0) * (wt / total_w)
            subs.append({
                "s": round(cur, 3),
                "e": round(cur + dur, 3),
                "word": w,
                "key": w.lower() in KEY_WORDS,
            })
            cur += dur
    return subs


def main():
    if not os.path.exists(VO_RAW):
        raise RuntimeError(f"Missing single-pass VO file: {VO_RAW}")

    subprocess.run(
        ["ffmpeg", "-y", "-i", VO_RAW, "-ar", str(SR), "-ac", "1", "-c:a", "pcm_s16le", VO_44K],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    sr, data = wavfile.read(VO_44K)
    assert sr == SR
    full = data.astype(np.float32) / 32768.0

    # Use exact verified Gemini TTS Leda single-pass segment slices!
    ranges = LEDA_SEGMENTS

    L_bgm, R_bgm = synth_emotional_bgm_60s()
    L_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    R_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    duck = np.ones(N_SAMPLES, dtype=np.float32)

    timings = {}
    for (s_num, src0, src1), (_, tgt_start, tgt_max_end, _) in zip(ranges, SCENE_SPECS):
        raw_clip = full[int(src0 * SR):int(src1 * SR)]
        clip = master_vocal(raw_clip)
        clip = fit_clip_to_window(clip, tgt_max_end - tgt_start)
        dur = len(clip) / SR
        i0 = int(tgt_start * SR)
        n = min(len(clip), N_SAMPLES - i0)
        L_vo[i0:i0 + n] += clip[:n]
        R_vo[i0:i0 + n] += clip[:n]

        d0 = max(0, i0 - int(0.08 * SR))
        d1 = min(N_SAMPLES, i0 + n + int(0.12 * SR))
        duck[d0:d1] = 0.50

        timings[str(s_num)] = {"start": round(tgt_start, 3), "end": round(tgt_start + dur, 3), "dur": round(dur, 3)}
        print(f"Scene {s_num:02d} VO: src {src0:.2f}..{src1:.2f}s -> placed {tgt_start:.2f}..{tgt_start + dur:.2f}s (dur {dur:.2f}s)")

    duck = lowpass(duck, 6.0, order=2)
    L = L_bgm * duck + L_vo * 1.15
    R = R_bgm * duck + R_vo * 1.15
    add_sfx_part34(L, R)

    stereo = np.stack([L, R], axis=1)
    stereo = np.tanh(stereo * 1.08) * 0.94

    out_wav = os.path.join(INT_DIR, "master_audio_part34.wav")
    wavfile.write(out_wav, SR, (np.clip(stereo, -1, 1) * 32767).astype(np.int16))

    with open(os.path.join(ASSETS_DIR, "vo_timings_part34.json"), "w") as f:
        json.dump(timings, f, indent=2)

    # Inject synchronized SUBTITLES JSON directly into scene_renderer.html!
    subs = build_word_subtitles(timings)
    with open(os.path.join(ASSETS_DIR, "subtitles_part34.json"), "w") as f:
        json.dump(subs, f, indent=2, ensure_ascii=False)

    html = open(HTML_PATH, encoding="utf-8").read()
    subs_js = json.dumps(subs, ensure_ascii=False)
    if "__SUBTITLES_JSON__" in html:
        html = html.replace("__SUBTITLES_JSON__", subs_js)
    else:
        html = re.sub(r"const SUBTITLES = \[.*?\];", f"const SUBTITLES = {subs_js};", html, count=1, flags=re.S)
    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"Saved 60s master audio -> {out_wav} and synced {len(subs)} word subtitles into scene_renderer.html")


if __name__ == "__main__":
    main()
