import json
import os
import subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, filtfilt

SR = 44100
DURATION = 35.0
N_SAMPLES = int(SR * DURATION)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INT_DIR = os.path.join(BASE_DIR, "build")
os.makedirs(INT_DIR, exist_ok=True)
VO_RAW = os.path.join(BASE_DIR, "assets", "vo_full_v2.wav")
VO_FULL = os.path.join(INT_DIR, "vo_full_v2_44k.wav")
subprocess.run(["ffmpeg", "-y", "-i", VO_RAW, "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", VO_FULL], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)


def lowpass(sig, cutoff, order=2):
    b, a = butter(order, cutoff / (0.5 * SR), btype="low")
    return filtfilt(b, a, sig)


def highpass(sig, cutoff, order=2):
    b, a = butter(order, cutoff / (0.5 * SR), btype="high")
    return filtfilt(b, a, sig)


def master_vocal(clip):
    """Broadcast-grade voice clarity: HPF 85Hz, soft compression, loud clear level."""
    x = highpass(clip, 85.0, order=2)
    # Gentle soft-knee compressor so quiet syllables stay loud & clear
    env = np.abs(x)
    env = lowpass(env, 25.0, order=1)
    thresh = 0.14
    ratio = 3.0
    gain = np.where(env > thresh, (thresh + (env - thresh) / ratio) / (env + 1e-6), 1.0)
    x = x * gain
    # Normalize RMS to strong, clear social-video vocal loudness (0.34 RMS)
    rms = np.sqrt(np.mean(x ** 2) + 1e-8)
    x = x * (0.34 / rms)
    # Soft tanh saturation limiter
    x = np.tanh(x * 1.15) * 0.90
    # Tiny 12ms fade-in/out to prevent clicks
    fade = min(int(0.012 * SR), len(x) // 4)
    if fade > 0:
        x[:fade] *= np.linspace(0, 1, fade)
        x[-fade:] *= np.linspace(1, 0, fade)
    return x.astype(np.float32)


def synth_full_lofi_bgm():
    """Richer, warmer, fuller lo-fi electric piano + warm bass + soft groove (35s stereo)."""
    t = np.arange(N_SAMPLES, dtype=np.float32) / SR
    L = np.zeros(N_SAMPLES, dtype=np.float32)
    R = np.zeros(N_SAMPLES, dtype=np.float32)
    rng = np.random.default_rng(123)

    # 80 BPM -> 1 beat = 0.75s, 1 bar (4 beats) = 3.0s
    beat = 0.75
    chords = [
        (130.81, [261.63, 329.63, 392.00, 493.88]),  # Cmaj7
        (110.00, [220.00, 261.63, 329.63, 392.00]),  # Am7
        (87.31,  [174.61, 261.63, 329.63, 440.00]),  # Fmaj7
        (98.00,  [196.00, 293.66, 329.63, 493.88]),  # G6
    ]
    bar_dur = beat * 4.0  # 3.0s
    num_bars = int(np.ceil(DURATION / bar_dur))

    for bi in range(num_bars):
        b_start = bi * bar_dur
        bass_f, notes = chords[bi % len(chords)]

        # 1. Warm sustained sub-bass root note
        i0 = int(b_start * SR)
        n = min(int((bar_dur + 0.1) * SR), N_SAMPLES - i0)
        if n > 0:
            nt = np.arange(n, dtype=np.float32) / SR
            b_env = np.minimum(1.0, nt / 0.06) * np.exp(-nt * 0.65)
            bass = (0.8 * np.sin(2 * np.pi * bass_f * nt) + 0.2 * np.sin(2 * np.pi * bass_f * 2 * nt)) * b_env * 0.22
            L[i0 : i0 + n] += bass
            R[i0 : i0 + n] += bass

        # 2. Warm Rhodes chords (struck on beat 1 and gentle re-voicing on beat 3)
        for hit_off, amp in [(0.0, 0.20), (beat * 2.0, 0.14)]:
            for ni, freq in enumerate(notes):
                ns = b_start + hit_off + ni * 0.045
                if ns >= DURATION - 0.1:
                    continue
                i0 = int(ns * SR)
                n = min(int(2.2 * SR), N_SAMPLES - i0)
                nt = np.arange(n, dtype=np.float32) / SR
                env = np.minimum(1.0, nt / 0.025) * np.exp(-nt * 1.1)
                wave = (
                    0.70 * np.sin(2 * np.pi * freq * nt)
                    + 0.22 * np.sin(2 * np.pi * freq * 2 * nt) * np.exp(-nt * 2.0)
                    + 0.08 * np.sin(2 * np.pi * freq * 3 * nt) * np.exp(-nt * 4.5)
                ) * env * amp
                pan = 0.35 + (ni / 3.0) * 0.30
                L[i0 : i0 + n] += wave * (1.0 - pan)
                R[i0 : i0 + n] += wave * pan

        # 3. Playful soft melody plucks
        mel_pattern = [(0.5, 1), (1.5, 3), (2.5, 2), (3.25, 3)]
        for boff, nidx in mel_pattern:
            ms = b_start + boff * beat
            if ms >= DURATION - 0.1:
                continue
            i0 = int(ms * SR)
            n = min(int(0.85 * SR), N_SAMPLES - i0)
            nt = np.arange(n, dtype=np.float32) / SR
            mf = notes[nidx % len(notes)] * 2.0
            env = np.minimum(1.0, nt / 0.012) * np.exp(-nt * 4.2)
            pluck = np.sin(2 * np.pi * mf * nt) * env * 0.075
            L[i0 : i0 + n] += pluck * 0.45
            R[i0 : i0 + n] += pluck * 0.55

        # 4. Soft lo-fi groove (gentle kick on 1 & 2.5, soft brush/rim on 2 & 4)
        for k_off in [0.0, 2.5 * beat]:
            ks = b_start + k_off
            if ks >= DURATION - 0.1:
                continue
            i0 = int(ks * SR)
            n = min(int(0.16 * SR), N_SAMPLES - i0)
            nt = np.arange(n, dtype=np.float32) / SR
            kf = 95.0 * np.exp(-nt * 22.0) + 42.0
            kick = np.sin(2 * np.pi * np.cumsum(kf) / SR) * np.exp(-nt * 16.0) * 0.18
            L[i0 : i0 + n] += kick
            R[i0 : i0 + n] += kick

        for s_off in [1.0 * beat, 3.0 * beat]:
            ss = b_start + s_off
            if ss >= DURATION - 0.1:
                continue
            i0 = int(ss * SR)
            n = min(int(0.08 * SR), N_SAMPLES - i0)
            nt = np.arange(n, dtype=np.float32) / SR
            brush = lowpass(rng.normal(0, 1, n).astype(np.float32), 2600, order=2) * np.exp(-nt * 38.0) * 0.08
            L[i0 : i0 + n] += brush * 0.55
            R[i0 : i0 + n] += brush * 0.45

    L = lowpass(L, 3200, order=2)
    R = lowpass(R, 3200, order=2)

    # Emotional volume curve (much fuller & clearer than v1!)
    env = np.ones(N_SAMPLES, dtype=np.float32) * 0.72
    env *= np.clip(t / 0.35, 0, 1)
    # Scene 4 (9-12s): dreamy lift
    env += 0.14 * np.exp(-((t - 10.5) / 1.4) ** 2)
    # Scene 5 (12-15s): dip low so heartbeat stands out dramatically (still warm, not dead)
    quiet_mask = 1.0 - 0.80 * np.clip((t - 11.85) / 0.35, 0, 1) * np.clip((15.25 - t) / 0.40, 0, 1)
    env *= quiet_mask
    # Scene 10 freeze cut at 32.95s
    freeze_cut = np.clip((32.98 - t) / 0.10, 0, 1)
    env *= freeze_cut

    return L * env, R * env


def add_sfx(L, R):
    rng = np.random.default_rng(42)

    def mix(start_s, sig, gain=1.0, pan=0.5):
        i0 = int(start_s * SR)
        if i0 >= N_SAMPLES:
            return
        n = min(len(sig), N_SAMPLES - i0)
        if n <= 0:
            return
        L[i0 : i0 + n] += sig[:n] * gain * (1.0 - pan * 0.25)
        R[i0 : i0 + n] += sig[:n] * gain * (0.75 + pan * 0.25)

    # 1. Warm classroom ambience (Scenes 1-3, fading out in Scene 4)
    amb_n = int(10.0 * SR)
    amb = lowpass(rng.normal(0, 1, amb_n).astype(np.float32), 520, order=2)
    at = np.arange(amb_n, dtype=np.float32) / SR
    amb_env = np.clip(at / 0.4, 0, 1) * np.clip((9.5 - at) / 1.0, 0, 1) * 0.065
    mix(0.0, amb * amb_env, gain=1.0)

    # 2. Scene 4 dreamy sparkle chime shimmer (9.05s)
    for idx, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0, 2637.0]):
        n = int(0.95 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        chime = np.sin(2 * np.pi * f * nt) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 4.0)
        mix(9.02 + idx * 0.10, chime, gain=0.16, pan=0.25 + idx * 0.12)

    # 3. Scene 5 punchy heartbeat lub-dub (12.15s, 13.20s, 14.25s)
    for bt in [12.15, 13.20, 14.25]:
        for offset, f0, amp in [(0.0, 74.0, 0.78), (0.19, 58.0, 0.56)]:
            n = int(0.24 * SR)
            nt = np.arange(n, dtype=np.float32) / SR
            freq_sweep = f0 * np.exp(-nt * 5.0) + 32.0
            hb = np.sin(2 * np.pi * np.cumsum(freq_sweep) / SR) * np.minimum(1.0, nt / 0.01) * np.exp(-nt * 15.0)
            mix(bt + offset, hb, gain=amp)

    # 4. Scene 5->6 frosted wipe whoosh (14.78s)
    n = int(0.55 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    w_noise = lowpass(rng.normal(0, 1, n).astype(np.float32), 1400, order=2)
    mix(14.78, w_noise * (np.sin(np.pi * nt / 0.55) ** 2), gain=0.28)

    # 5. Scene 6 crisp phone typing clicks (15.48s..16.92s) + autocomplete pop & tap (17.08s, 18.34s)
    for k in range(6):
        kt = 15.48 + k * 0.24
        n = int(0.05 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        click = (
            np.sin(2 * np.pi * (1450 + k * 75) * nt) * np.exp(-nt * 120.0)
            + rng.normal(0, 0.28, n).astype(np.float32) * np.exp(-nt * 165.0)
        )
        mix(kt, click, gain=0.28)
    # Soft UI pop when autocomplete appears + crisp tap on palduy.pratama
    for pt, f1, f2, g_amp in [(17.08, 680.0, 1020.0, 0.20), (18.34, 1750.0, 2900.0, 0.36)]:
        n = int(0.065 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        pop = (np.sin(2 * np.pi * f1 * nt) + 0.5 * np.sin(2 * np.pi * f2 * nt)) * np.exp(-nt * 95.0)
        mix(pt, pop, gain=g_amp)

    # 6. Scene 7 UI scroll swipe (19.75s) + tap on "Mengikuti" (22.32s)
    n = int(0.32 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    sw = lowpass(rng.normal(0, 1, n).astype(np.float32), 1100, order=2) * np.sin(np.pi * nt / 0.32) ** 2
    mix(19.75, sw, gain=0.22)
    n = int(0.065 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    tap7 = (np.sin(2 * np.pi * 1820 * nt) + 0.45 * np.sin(2 * np.pi * 3100 * nt)) * np.exp(-nt * 95.0)
    mix(22.32, tap7, gain=0.38)

    # 7. Scene 8 loud crisp tap "tik" on resbob_aja (24.65s)
    n = int(0.075 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    tik = (
        np.sin(2 * np.pi * 1900 * nt) * np.exp(-nt * 90.0)
        + 0.55 * np.sin(2 * np.pi * 3300 * nt) * np.exp(-nt * 135.0)
    )
    mix(24.65, tik, gain=0.58)

    # 8. Scene 9 magnifying glass discovery ding (29.40s)
    n = int(0.48 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    ding = (np.sin(2 * np.pi * 1174.66 * nt) + 0.35 * np.sin(2 * np.pi * 2349.32 * nt)) * np.exp(-nt * 8.0)
    mix(29.40, ding, gain=0.24)

    # 9. Scene 10 tense clock ticks + freeze sting + Bersambung boom
    for ct, amp in [(31.25, 0.32), (32.00, 0.38), (32.65, 0.44)]:
        n = int(0.05 * SR)
        nt = np.arange(n, dtype=np.float32) / SR
        tick = (np.sin(2 * np.pi * 2450 * nt) + 0.35 * np.sin(2 * np.pi * 4100 * nt)) * np.exp(-nt * 130.0)
        mix(ct, tick, gain=amp)

    n = int(0.45 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    sting = (
        np.sin(2 * np.pi * 110 * nt) * np.exp(-nt * 6.0)
        + 0.40 * np.sin(2 * np.pi * 880 * nt) * np.exp(-nt * 11.0)
    )
    mix(32.95, sting, gain=0.48)

    n = int(1.0 * SR)
    nt = np.arange(n, dtype=np.float32) / SR
    f_sweep = 98.0 * np.exp(-nt * 2.8) + 40.0
    boom = np.sin(2 * np.pi * np.cumsum(f_sweep) / SR) * np.minimum(1.0, nt / 0.015) * np.exp(-nt * 3.5)
    mix(33.55, boom, gain=0.62)


def main():
    sr, data = wavfile.read(VO_FULL)
    assert sr == SR
    full = data.astype(np.float32) / 32768.0

    # Exact 10 clean segments from single-pass vo_full_v2.wav (100% consistent voice!)
    # (scene_num, src_start, src_end, target_start)
    segments = [
        (1,  0.00,  1.98,  0.25),
        (2,  2.42,  3.92,  3.25),
        (3,  4.92,  7.10,  6.20),
        (4,  7.66,  9.30,  9.25),
        (5,  10.06, 11.86, 12.25),
        (6,  13.16, 15.38, 15.35),
        (7,  16.04, 17.56, 19.35),
        (8,  18.40, 20.10, 23.35),
        (9,  20.84, 22.20, 27.35),
        (10, 22.88, 24.30, 31.15),
    ]

    L_bgm, R_bgm = synth_full_lofi_bgm()
    L_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    R_vo = np.zeros(N_SAMPLES, dtype=np.float32)
    duck = np.ones(N_SAMPLES, dtype=np.float32)

    timings = {}
    for s_idx, s0, s1, tgt in segments:
        raw_clip = full[int(s0 * SR) : int(s1 * SR)]
        clip = master_vocal(raw_clip)
        dur = len(clip) / SR
        i0 = int(tgt * SR)
        n = min(len(clip), N_SAMPLES - i0)
        L_vo[i0 : i0 + n] += clip[:n]
        R_vo[i0 : i0 + n] += clip[:n]

        d0 = max(0, i0 - int(0.08 * SR))
        d1 = min(N_SAMPLES, i0 + n + int(0.12 * SR))
        duck[d0:d1] = 0.52

        timings[str(s_idx)] = {"start": round(tgt, 3), "end": round(tgt + dur, 3), "dur": round(dur, 3)}
        print(f"Scene {s_idx:02d} VO (consistent single-pass): {tgt:.2f}s .. {tgt + dur:.2f}s (dur {dur:.2f}s)")

    duck = lowpass(duck, 6.0, order=2)

    L = L_bgm * duck + L_vo * 1.15
    R = R_bgm * duck + R_vo * 1.15
    add_sfx(L, R)

    # Final broadcast loudness polish via soft limiter
    stereo = np.stack([L, R], axis=1)
    stereo = np.tanh(stereo * 1.08) * 0.94

    out_wav = f"{INT_DIR}/master_audio_v2.wav"
    wavfile.write(out_wav, SR, (np.clip(stereo, -1, 1) * 32767).astype(np.int16))
    with open(f"{INT_DIR}/vo_timings_v2.json", "w") as f:
        json.dump(timings, f, indent=2)
    print(f"Saved loud, consistent master audio v2 -> {out_wav}")


if __name__ == "__main__":
    main()
