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
DURATION = 50.0
N_SAMPLES = int(SR * DURATION)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ASSETS_DIR = os.path.join(BASE_DIR, "assets")
INT_DIR = os.path.join(BASE_DIR, "build")
os.makedirs(INT_DIR, exist_ok=True)

VO_RAW = os.path.join(ASSETS_DIR, "vo_full_cbr.wav")
VO_44K = os.path.join(INT_DIR, "vo_full_cbr_44k.wav")
VO_ONLY_50S = os.path.join(INT_DIR, "vo_only_50s.wav")
VO_ONLY_16K = os.path.join(INT_DIR, "vo_only_50s_16k.wav")
HTML_PATH = os.path.join(BASE_DIR, "scene_renderer.html")

KEY_WORDS = {
    "ngebut", "cbr,", "balapan.", "ketahuan", "ketoprak,", "sok-sokan",
    "pacar", "puasa.", "kerupuk,", "gerobak,", "difoto", "bukti.",
    "meledak.", "ketopraknya", "sayang,", "ribu.", "nyawa", "melayang.",
    "spion,", "ngejar.", "mentok,", "duluan!", "aman.", "umpetin",
    "ketopraknya.", "nunggu", "gerbang.", "foto", "kerupuk.",
}

# Exact 7 Whisper-verified single-pass slices from assets/vo_full_cbr.wav
PUCK_CBR_SEGMENTS = [
    (1,  0.00,  5.85),
    (2,  6.60, 13.58),
    (3, 14.30, 20.08),
    (4, 20.80, 28.75),
    (5, 29.20, 35.28),
    (6, 35.98, 39.95),
    (7, 40.70, 46.72),
]

# Exact target windows (scene_num, start_s, max_end_s, clean Indonesian script)
SCENE_SPECS = [
    (1,  0.20,  5.85, "Jam sembilan malem, gua lagi ngebut sekenceng-kencengnya naik CBR, bukan karena mau balapan."),
    (2,  6.15, 12.88, "Tapi karena gua barusan ketahuan beli ketoprak, padahal dari pagi gua udah sok-sokan bilang ke pacar gua kalo gua lagi puasa."),
    (3, 13.20, 20.65, "Pas abangnya lagi ngasih kerupuk, eh dia malah lewat depan gerobak, langsung difoto buat barang bukti."),
    (4, 21.12, 27.88, "Sekarang kepala gua rasanya mau meledak. Mau buang ketopraknya sayang, udah bayar lima belas ribu. Mau dibawa pulang, nyawa gua yang melayang."),
    (5, 28.15, 34.85, "Tiap liat lampu motor di spion, gua kira dia ngejar. Gas mentok, pokoknya harus nyampe kosan duluan!"),
    (6, 35.25, 41.35, "Akhirnya nyampe gerbang kosan, aman. Masih sempet umpetin ketopraknya."),
    (7, 42.08, 46.88, "Baru aja mau turun, ternyata dia udah nunggu di depan gerbang. Sambil bawa foto gua lagi pegang kerupuk."),
]


def lowpass(sig, cutoff, order=2):
    b, a = butter(order, min(0.95, cutoff / (0.5 * SR)), btype="low")
    return filtfilt(b, a, sig)


def highpass(sig, cutoff, order=2):
    b, a = butter(order, min(0.95, cutoff / (0.5 * SR)), btype="high")
    return filtfilt(b, a, sig)


def bandpass(sig, lo, hi, order=2):
    b, a = butter(order, [lo / (0.5 * SR), min(0.95, hi / (0.5 * SR))], btype="band")
    return filtfilt(b, a, sig)


def master_vocal(clip):
    x = highpass(clip, 85.0, order=2)
    env = lowpass(np.abs(x), 26.0, order=1)
    thresh, ratio = 0.14, 3.2
    gain = np.where(env > thresh, (thresh + (env - thresh) / ratio) / (env + 1e-6), 1.0)
    x = x * gain
    rms = np.sqrt(np.mean(x ** 2) + 1e-8)
    x = x * (0.35 / rms)
    x = np.tanh(x * 1.12) * 0.92
    fade = min(int(0.012 * SR), len(x) // 4)
    if fade > 0:
        x[:fade] *= np.linspace(0, 1, fade)
        x[-fade:] *= np.linspace(1, 0, fade)
    return x.astype(np.float32)


def trim_and_tighten_silences(clip, thresh=0.012, max_pause=0.20):
    win = int(0.02 * SR)
    rms = np.sqrt(np.convolve(clip ** 2, np.ones(win) / win, mode="same"))
    active = rms > thresh
    idx = np.where(active)[0]
    if len(idx) == 0:
        return clip
    pad = int(0.032 * SR)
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


def fit_clip_to_window(clip, max_dur, max_pause=0.18):
    clip = trim_and_tighten_silences(clip, max_pause=max_pause)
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


def synth_cbr_bgm_50s():
    """128 BPM Night-Ride Synthwave -> Afternoon Comedy Flashback -> Panic Synth -> Brake Relief -> Horror Twist."""
    t = np.arange(N_SAMPLES, dtype=np.float32) / SR
    L = np.zeros(N_SAMPLES, dtype=np.float32)
    R = np.zeros(N_SAMPLES, dtype=np.float32)
    rng = np.random.default_rng(150)

    beat = 60.0 / 128.0       # 0.46875s
    bar_dur = beat * 4.0      # 1.875s
    step16 = beat / 4.0

    # Synthwave progression (Am - F - C - G)
    synth_chords = [
        (55.00,  [220.00, 261.63, 329.63, 440.00]),  # Am
        (43.65,  [174.61, 220.00, 261.63, 349.23]),  # F
        (65.41,  [261.63, 329.63, 392.00, 523.25]),  # C
        (49.00,  [196.00, 246.94, 293.66, 392.00]),  # G
    ]
    # Playful afternoon flashback chords (C - G - Am - F)
    flash_chords = [
        (130.81, [261.63, 329.63, 392.00, 523.25]),
        (98.00,  [196.00, 246.94, 293.66, 392.00]),
        (110.00, [220.00, 261.63, 329.63, 440.00]),
        (87.31,  [174.61, 220.00, 261.63, 349.23]),
    ]

    num_bars = int(np.ceil(DURATION / bar_dur))
    for bi in range(num_bars):
        b_start = bi * bar_dur
        if b_start >= 47.0:
            break

        # Determine section mode
        if b_start < 13.0:
            mode = "synth_chase"
            bass_f, notes = synth_chords[bi % 4]
        elif b_start < 21.0:
            mode = "flashback"
            bass_f, notes = flash_chords[bi % 4]
        elif b_start < 35.0:
            mode = "synth_panic"
            bass_f, notes = synth_chords[bi % 4]
        elif b_start < 42.0:
            mode = "brake_relief"
            bass_f, notes = synth_chords[bi % 4]
        else:
            mode = "horror_twist"
            bass_f, notes = (46.25, [185.00, 220.00, 261.63, 311.13])  # tense diminished

        if mode in ("synth_chase", "synth_panic"):
            # Driving 16th-note saw/sub synthwave bassline!
            for s in range(16):
                ns = b_start + s * step16
                if ns >= 35.5:
                    continue
                i0 = int(ns * SR)
                n = min(int(step16 * 0.92 * SR), N_SAMPLES - i0)
                if n <= 0:
                    continue
                nt = np.arange(n, dtype=np.float32) / SR
                f = bass_f * (2.0 if (s % 2 == 1) else 1.0)
                env = np.minimum(1.0, nt / 0.006) * np.exp(-nt * 16.0)
                wave = (0.72 * np.sin(2 * np.pi * f * nt) + 0.28 * np.sin(2 * np.pi * f * 2 * nt) + 0.12 * np.sin(2 * np.pi * f * 3 * nt)) * env * 0.24
                L[i0:i0 + n] += wave
                R[i0:i0 + n] += wave

            # Neon synthwave arpeggio (8th notes panned L/R)
            arp_steps = 8 if mode == "synth_chase" else 16
            step_len = bar_dur / arp_steps
            for s in range(arp_steps):
                ns = b_start + s * step_len
                if ns >= 35.5:
                    continue
                i0 = int(ns * SR)
                n = min(int(step_len * 1.3 * SR), N_SAMPLES - i0)
                if n <= 0:
                    continue
                nt = np.arange(n, dtype=np.float32) / SR
                af = notes[s % len(notes)] * (2.0 if (mode == "synth_panic" and s % 4 == 3) else 1.0)
                env = np.minimum(1.0, nt / 0.005) * np.exp(-nt * 12.5)
                arp = (0.65 * np.sin(2 * np.pi * af * nt) + 0.35 * np.sin(2 * np.pi * af * 2 * nt) * np.exp(-nt * 8.0)) * env * 0.11
                pan = 0.28 if s % 2 == 0 else 0.72
                L[i0:i0 + n] += arp * (1.0 - pan * 0.4)
                R[i0:i0 + n] += arp * (0.6 + pan * 0.4)

            # Four-on-the-floor punchy kick + crisp synth snare on 2 & 4 + 8th hi-hats
            for k in range(4):
                ks = b_start + k * beat
                if ks >= 35.5:
                    continue
                i0 = int(ks * SR)
                n = min(int(0.15 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                kf = 128.0 * np.exp(-nt * 28.0) + 46.0
                kick = np.sin(2 * np.pi * np.cumsum(kf) / SR) * np.exp(-nt * 18.0) * 0.26
                L[i0:i0 + n] += kick
                R[i0:i0 + n] += kick

                if k in (1, 3):
                    nsn = min(int(0.13 * SR), N_SAMPLES - i0)
                    nt2 = np.arange(nsn, dtype=np.float32) / SR
                    sn = (highpass(rng.normal(0, 1, nsn).astype(np.float32), 1400, order=2) * 0.7 + np.sin(2 * np.pi * 195 * nt2) * 0.3) * np.exp(-nt2 * 24.0) * 0.15
                    L[i0:i0 + nsn] += sn
                    R[i0:i0 + nsn] += sn

            for h in range(8):
                hs = b_start + h * (beat * 0.5)
                if hs >= 35.5:
                    continue
                i0 = int(hs * SR)
                n = min(int(0.045 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                hh = highpass(rng.normal(0, 1, n).astype(np.float32), 6200, order=2) * np.exp(-nt * 68.0) * (0.055 if h % 2 == 1 else 0.03)
                L[i0:i0 + n] += hh
                R[i0:i0 + n] += hh

        elif mode == "flashback":
            # Playful plucky afternoon marimba / ukulele comedy bounce!
            for s in range(8):
                ns = b_start + s * (beat * 0.5)
                if ns >= 21.0:
                    continue
                # Brief comedic silence right after CEKREK flash (17.25..18.0s)
                if 17.22 <= ns <= 17.95:
                    continue
                i0 = int(ns * SR)
                n = min(int(0.28 * SR), N_SAMPLES - i0)
                if n <= 0:
                    continue
                nt = np.arange(n, dtype=np.float32) / SR
                pf = notes[(s + (s // 4)) % len(notes)] * (2.0 if s % 2 == 1 else 1.0)
                env = np.minimum(1.0, nt / 0.004) * np.exp(-nt * 14.0)
                pluck = (0.78 * np.sin(2 * np.pi * pf * nt) + 0.22 * np.sin(2 * np.pi * pf * 3 * nt) * np.exp(-nt * 22.0)) * env * 0.15
                L[i0:i0 + n] += pluck * 0.9
                R[i0:i0 + n] += pluck * 0.9

            # Light bouncy bass on beats 1 and 3
            for k in (0, 2):
                ks = b_start + k * beat
                if ks >= 21.0 or (17.22 <= ks <= 17.95):
                    continue
                i0 = int(ks * SR)
                n = min(int(0.32 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                bwave = np.sin(2 * np.pi * bass_f * nt) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 7.5) * 0.16
                L[i0:i0 + n] += bwave
                R[i0:i0 + n] += bwave

        elif mode == "brake_relief":
            # Warm relieved pad settling down after hard brake
            i0 = int(b_start * SR)
            n = min(int((bar_dur + 0.2) * SR), N_SAMPLES - i0)
            nt = np.arange(n, dtype=np.float32) / SR
            env = np.minimum(1.0, nt / 0.15) * np.exp(-nt * 0.9)
            for ni, freq in enumerate(notes[:3]):
                pad = np.sin(2 * np.pi * freq * nt) * env * 0.08
                L[i0:i0 + n] += pad * (0.85 if ni % 2 == 0 else 1.0)
                R[i0:i0 + n] += pad * (1.0 if ni % 2 == 0 else 0.85)

        elif mode == "horror_twist":
            # Low ominous suspense drone + slow heartbeat pulse
            i0 = int(b_start * SR)
            n = min(int(min(bar_dur, 47.0 - b_start) * SR), N_SAMPLES - i0)
            if n <= 0:
                continue
            nt = np.arange(n, dtype=np.float32) / SR
            drone = (0.7 * np.sin(2 * np.pi * 55.0 * nt) + 0.35 * np.sin(2 * np.pi * 58.27 * nt)) * 0.14
            L[i0:i0 + n] += drone
            R[i0:i0 + n] += drone

    L = lowpass(L, 5200, order=2)
    R = lowpass(R, 5200, order=2)

    # Smooth macro envelope & clean hard cut at 47.0s TAMAT
    env = np.ones(N_SAMPLES, dtype=np.float32) * 0.62
    env *= np.clip(t / 0.20, 0, 1)
    # Hard cut at 47.0s for TAMAT comedy sting!
    env *= np.where(t < 46.96, 1.0, np.clip((47.04 - t) / 0.08, 0, 1))
    return L * env, R * env


def add_sfx_cbr_50s(L, R):
    rng = np.random.default_rng(150150)

    def mix(start_s, sig, gain=1.0, pan=0.5):
        i0 = int(start_s * SR)
        if i0 >= N_SAMPLES:
            return
        n = min(len(sig), N_SAMPLES - i0)
        if n <= 0:
            return
        L[i0:i0 + n] += sig[:n] * gain * (1.0 - pan * 0.35)
        R[i0:i0 + n] += sig[:n] * gain * (0.65 + pan * 0.35)

    # 1) Continuous 150cc 4-stroke engine purr/rev (during riding windows: 0..13s & 21..38.8s)
    def add_engine_segment(t0, t1, rpm_fn, vol=0.14):
        i0 = int(t0 * SR)
        n = min(int((t1 - t0) * SR), N_SAMPLES - i0)
        if n <= 0:
            return
        nt = np.arange(n, dtype=np.float32) / SR
        rpm = rpm_fn(nt)
        # 4-stroke single fires once every 2 revs -> fundamental = rpm / 120 Hz
        f0 = rpm / 120.0
        phase = 2.0 * np.pi * np.cumsum(f0) / SR
        eng = (
            0.55 * np.sin(phase)
            + 0.38 * np.sin(2.0 * phase)
            + 0.22 * np.sin(3.0 * phase)
            + 0.12 * np.sin(4.0 * phase)
        )
        eng = bandpass(eng, 65.0, 420.0, order=2)
        fade = np.minimum(1.0, nt / 0.25) * np.minimum(1.0, (t1 - t0 - nt) / 0.25)
        mix(t0, eng * fade, gain=vol, pan=0.5)

    # S1+S2 riding (0..13.0s): rev climbing through gears 3 -> 4 -> 5 -> 6!
    def rpm_s12(nt):
        r = 6800.0 + nt * 380.0
        r = np.where(nt > 3.1, r - 1100.0 + (nt - 3.1) * 420.0, r)
        r = np.where(nt > 7.9, r - 1300.0 + (nt - 7.9) * 480.0, r)
        r = np.where(nt > 10.5, r - 1200.0 + (nt - 10.5) * 450.0, r)
        return np.clip(r, 5200.0, 10200.0)

    add_engine_segment(0.0, 13.0, rpm_s12, vol=0.13)

    # S4+S5+S6 riding & braking (21.0..38.8s): high-rev overtake -> panic top speed -> hard downshift brake to idle!
    def rpm_s456(nt):
        t_abs = 21.0 + nt
        r = np.where(
            t_abs < 35.0,
            7800.0 + 1600.0 * np.sin(nt * 0.55) ** 2 + 500.0 * ((t_abs - 21.0) / 14.0),
            np.maximum(2100.0, 9200.0 - (t_abs - 35.0) * 2050.0),
        )
        return np.clip(r, 2100.0, 10500.0)

    add_engine_segment(21.0, 38.8, rpm_s456, vol=0.14)

    # 2) Night wind stereo rush (subtle atmospheric speed feel during riding)
    for w0, w1, wgain in [(0.0, 13.0, 0.055), (21.0, 36.2, 0.068)]:
        n = int((w1 - w0) * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        wL = bandpass(rng.normal(0, 1, n).astype(np.float32), 280.0, 1100.0, order=2)
        wR = bandpass(rng.normal(0, 1, n).astype(np.float32), 280.0, 1100.0, order=2)
        env = np.minimum(1.0, nt / 0.3) * np.minimum(1.0, (w1 - w0 - nt) / 0.4) * (0.75 + 0.25 * np.sin(nt * 2.2))
        i0 = int(w0 * SR)
        L[i0:i0 + n] += wL * env * wgain
        R[i0:i0 + n] += wR * env * wgain

    # 3) Scene 2: Urgent WA notification chimes (6.4s, 8.3s) + phone vibrate burst (10.3s)
    for ts, base_f in [(6.40, 1046.5), (8.30, 1174.7)]:
        for off, mult in [(0.0, 1.0), (0.085, 1.335)]:
            n = int(0.24 * SR)
            nt = np.arange(n, dtype=np.float32) / SR
            chime = (np.sin(2 * np.pi * base_f * mult * nt) + 0.3 * np.sin(2 * np.pi * base_f * mult * 2 * nt)) * np.minimum(1.0, nt / 0.005) * np.exp(-nt * 13.0)
            mix(ts + off, chime, gain=0.38, pan=0.55)

    for v_off in [0.0, 0.36, 0.72]:
        n = int(0.22 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        vib = (np.sin(2 * np.pi * 145.0 * nt) + 0.5 * np.sin(2 * np.pi * 290.0 * nt)) * np.sin(np.pi * nt / 0.22) ** 0.5
        mix(10.30 + v_off, vib, gain=0.34, pan=0.5)

    # 4) Scene 3: Camera shutter "CEKREK!!" + flash pop at 17.25s!
    n = int(0.18 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    click1 = highpass(rng.normal(0, 1, n).astype(np.float32), 2200.0, order=2) * np.exp(-nt * 65.0)
    click2 = highpass(rng.normal(0, 1, n).astype(np.float32), 1800.0, order=2) * np.exp(-np.maximum(0.0, nt - 0.055) * 75.0) * (nt >= 0.055)
    flash_pop = np.sin(2 * np.pi * 920.0 * nt) * np.exp(-nt * 32.0) * 0.45
    mix(17.25, click1 * 0.9 + click2 * 0.75 + flash_pop, gain=0.82, pan=0.35)

    # 5) Scene 4: Car pass whoosh (23.0s) + CBR 150R exhaust backfire flame pops (22.50s, 25.40s)!
    n = int(0.65 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    whoosh = bandpass(rng.normal(0, 1, n).astype(np.float32), 240.0, 1400.0, order=2) * np.sin(np.pi * nt / 0.65) ** 2
    mix(22.95, whoosh, gain=0.34, pan=0.75)

    for pop_t in [22.50, 25.40]:
        for sub_off, amp in [(0.0, 0.72), (0.09, 0.50)]:
            n = int(0.14 * SR)
            nt = np.arange(n, dtype=np.float32) / SR
            pop = (lowpass(rng.normal(0, 1, n).astype(np.float32), 950.0, order=2) * 0.65 + np.sin(2 * np.pi * (160 * np.exp(-nt * 22) + 55) * nt) * 0.6) * np.exp(-nt * 28.0)
            mix(pop_t + sub_off, pop, gain=amp, pan=0.25)

    # 6) Scene 5: Ojol zooming past right mirror — Doppler whoosh at 32.2s!
    n = int(0.72 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    f_dop = 280.0 - 165.0 * (nt / 0.72)
    dop = (np.sin(2 * np.pi * np.cumsum(f_dop) / SR) * 0.35 + bandpass(rng.normal(0, 1, n).astype(np.float32), 320.0, 1600.0, order=2) * 0.55) * np.sin(np.pi * nt / 0.72) ** 1.8
    mix(32.15, dop, gain=0.45, pan=0.82)

    # 7) Scene 6: Sharp disc brake tire squeal (36.4..38.6s) + Visor flip-up relief click (39.2s)!
    n = int(2.15 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    squeal_f = 2450.0 - 380.0 * (nt / 2.15) + 45.0 * np.sin(2 * np.pi * 16.0 * nt)
    squeal = (
        np.sin(2 * np.pi * np.cumsum(squeal_f) / SR) * 0.16
        + bandpass(rng.normal(0, 1, n).astype(np.float32), 900.0, 2800.0, order=2) * 0.35
    ) * np.sin(np.pi * nt / 2.15) ** 1.1
    mix(36.45, squeal, gain=0.44, pan=0.5)

    # Visor flip-up soft click at 39.20s
    n = int(0.08 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    v_up = (np.sin(2 * np.pi * 1450.0 * nt) * 0.4 + highpass(rng.normal(0, 1, n).astype(np.float32), 1800.0, order=2) * 0.5) * np.exp(-nt * 75.0)
    mix(39.20, v_up, gain=0.42, pan=0.5)

    # 8) Scene 7: Dramatic horror sting at 42.02s (headlights reveal girlfriend!) + loud helmet visor KLAK! slam at 44.65s!
    n = int(1.35 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    sting = (
        0.55 * np.sin(2 * np.pi * np.cumsum(115.0 * np.exp(-nt * 2.8) + 38.0) / SR) * np.exp(-nt * 2.2)
        + 0.28 * np.sin(2 * np.pi * 622.25 * nt) * np.exp(-nt * 2.6)
        + 0.24 * np.sin(2 * np.pi * 659.25 * nt) * np.exp(-nt * 2.6)  # dissonant minor-2nd horror sting!
    ) * np.minimum(1.0, nt / 0.015)
    mix(42.02, sting, gain=0.68, pan=0.5)

    # Loud helmet visor "KLAK!!" slam at 44.65s
    n = int(0.16 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    klak = (
        np.sin(2 * np.pi * (240.0 * np.exp(-nt * 26.0) + 75.0) * nt) * 0.72
        + bandpass(rng.normal(0, 1, n).astype(np.float32), 900.0, 4200.0, order=2) * 0.85
    ) * np.exp(-nt * 48.0)
    mix(44.65, klak, gain=0.88, pan=0.62)

    # 9) Scene 8 (47.0s): Comedy record scratch + punchy sub boom for TAMAT!
    n = int(0.32 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    scr_f = 920.0 * np.exp(-nt * 7.5) + 180.0 + 260.0 * np.sin(2 * np.pi * 18.0 * nt)
    scratch = np.sin(2 * np.pi * np.cumsum(scr_f) / SR) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 8.5)
    mix(46.96, scratch, gain=0.56, pan=0.5)

    n = int(0.85 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    boom = np.sin(2 * np.pi * np.cumsum(135.0 * np.exp(-nt * 5.2) + 42.0) / SR) * np.minimum(1.0, nt / 0.008) * np.exp(-nt * 3.8)
    mix(47.06, boom, gain=0.78, pan=0.5)


def norm_tok(w):
    t = re.sub(r"[^a-z0-9]", "", w.lower())
    repl = {
        "gue": "gua",
        "malam": "malem",
        "berusaha": "barusan",
        "ketauan": "ketahuan",
        "kalau": "kalo",
        "15": "limabelas",
        "layang": "melayang",
        "spyon": "spion",
        "sempat": "sempet",
        "tumpetin": "umpetin",
        "9": "sembilan",
    }
    return repl.get(t, t)


def align_scene_words(script_words, whisper_words, fallback_t0, fallback_t1):
    """Align clean Indonesian script words onto exact Whisper millisecond word timestamps per scene."""
    if not whisper_words:
        dur = (fallback_t1 - fallback_t0) / max(1, len(script_words))
        return [{"s": round(fallback_t0 + i * dur, 3), "e": round(fallback_t0 + (i + 1) * dur, 3), "word": w, "key": w.lower() in KEY_WORDS}
                for i, w in enumerate(script_words)]

    w_chars = []
    for ww in whisper_words:
        nt = norm_tok(ww["w"])
        if not nt:
            continue
        s, e = ww["s"], ww["e"]
        L_len = len(nt)
        for ci, ch in enumerate(nt):
            w_chars.append((ch, s + (e - s) * (ci / L_len), s + (e - s) * ((ci + 1) / L_len)))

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
                char_times[i1 + k] = (
                    t_start + (t_end - t_start) * (k / span),
                    t_start + (t_end - t_start) * ((k + 1) / span),
                )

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
        ts = max(fallback_t0 - 0.02, ts - 0.03)
        te = min(fallback_t1 + 0.12, max(ts + 0.14, te + 0.04))
        subs.append({"s": round(ts, 3), "e": round(te, 3), "word": w, "key": w.lower() in KEY_WORDS})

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

    L_bgm, R_bgm = synth_cbr_bgm_50s()
    L_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    R_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    duck = np.ones(N_SAMPLES, dtype=np.float32)

    timings = {}
    for (s_num, src0, src1), (_, tgt_start, tgt_max_end, _) in zip(PUCK_CBR_SEGMENTS, SCENE_SPECS):
        raw_clip = full[int(src0 * SR):int(src1 * SR)]
        clip = master_vocal(raw_clip)
        if s_num in (4, 7):
            max_p = 0.12
        elif s_num in (2, 5):
            max_p = 0.15
        else:
            max_p = 0.20
        clip = fit_clip_to_window(clip, tgt_max_end - tgt_start, max_pause=max_p)
        dur = len(clip) / SR
        i0 = int(tgt_start * SR)
        n = min(len(clip), N_SAMPLES - i0)
        L_vo[i0:i0 + n] += clip[:n]
        R_vo[i0:i0 + n] += clip[:n]

        d0 = max(0, i0 - int(0.07 * SR))
        d1 = min(N_SAMPLES, i0 + n + int(0.10 * SR))
        duck[d0:d1] = 0.48

        timings[str(s_num)] = {"start": round(tgt_start, 3), "end": round(tgt_start + dur, 3), "dur": round(dur, 3)}
        print(f"Scene {s_num:02d} Puck VO: src {src0:.2f}..{src1:.2f}s -> placed {tgt_start:.2f}..{tgt_start + dur:.2f}s (dur {dur:.2f}s)")

    # Save exact 50s solo VO track & run faster-whisper directly on it for millisecond word-level subtitle lock!
    wavfile.write(VO_ONLY_50S, SR, (np.clip(L_vo, -1, 1) * 32767).astype(np.int16))
    subprocess.run(
        ["ffmpeg", "-y", "-i", VO_ONLY_50S, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", VO_ONLY_16K],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True,
    )
    _, d16 = wavfile.read(VO_ONLY_16K)
    audio16 = d16.astype(np.float32) / 32768.0

    print("Running faster-whisper forced word alignment on final 50s VO track...")
    model = WhisperModel("small", device="cpu", compute_type="int8")
    segs, _ = model.transcribe(audio16, language="id", word_timestamps=True, vad_filter=False)
    whisp_words = []
    for seg in segs:
        if seg.words:
            for w in seg.words:
                whisp_words.append({"s": float(w.start), "e": float(w.end), "w": w.word.strip()})
    print(f"Whisper aligned {len(whisp_words)} words across final 50s VO timeline!")

    all_subs = []
    for s_num, tgt_start, _, text in SCENE_SPECS:
        t0 = timings[str(s_num)]["start"]
        t1 = timings[str(s_num)]["end"]
        scene_w = [w for w in whisp_words if (w["s"] + w["e"]) * 0.5 >= t0 - 0.15 and (w["s"] + w["e"]) * 0.5 <= t1 + 0.15]
        aligned = align_scene_words(text.split(), scene_w, t0, t1)
        all_subs.extend(aligned)
        sample_str = " | ".join(f"{x['word']}@{x['s']:.2f}" for x in aligned[:5])
        print(f"  S{s_num:02d} synced ({len(aligned)}w): {sample_str} ... last={aligned[-1]['word']}@{aligned[-1]['e']:.2f}")

    duck = lowpass(duck, 6.0, order=2)
    L = L_bgm * duck + L_vo * 1.18
    R = R_bgm * duck + R_vo * 1.18
    add_sfx_cbr_50s(L, R)

    stereo = np.stack([L, R], axis=1)
    stereo = np.tanh(stereo * 1.08) * 0.94

    out_wav = os.path.join(INT_DIR, "master_audio_cbr.wav")
    wavfile.write(out_wav, SR, (np.clip(stereo, -1, 1) * 32767).astype(np.int16))

    with open(os.path.join(ASSETS_DIR, "vo_timings_cbr.json"), "w") as f:
        json.dump(timings, f, indent=2)
    with open(os.path.join(ASSETS_DIR, "subtitles_cbr.json"), "w") as f:
        json.dump(all_subs, f, indent=2, ensure_ascii=False)

    html = open(HTML_PATH, encoding="utf-8").read()
    subs_js = json.dumps(all_subs, ensure_ascii=False)
    html, n_rep = re.subn(r"const SUBTITLES = (__SUBTITLES_JSON__|\[.*?\]);", f"const SUBTITLES = {subs_js};", html, count=1, flags=re.S)
    if n_rep != 1:
        raise RuntimeError("Failed to inject SUBTITLES into scene_renderer.html")
    with open(HTML_PATH, "w", encoding="utf-8") as f:
        f.write(html)

    print(f"DONE! Saved 50s audio -> {out_wav} and millisecond-locked {len(all_subs)} subtitles into scene_renderer.html")


if __name__ == "__main__":
    main()
