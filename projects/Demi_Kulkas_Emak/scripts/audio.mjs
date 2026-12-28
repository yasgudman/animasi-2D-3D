#!/usr/bin/env node
// Generator 100% original Musik (santai, licik, lomba) & 14 SFX WAV PCM 16-bit tanpa unduhan.
// Jika pemilik sudah menaruh file WAV sendiri dengan nama sama, file pemilik dipertahankan (pakai --force untuk timpa).
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MUSIC_DIR = path.join(ROOT, 'public/music');
const SFX_DIR = path.join(ROOT, 'public/sfx');
const FORCE = process.argv.includes('--force');
const SR = 44100;

fs.mkdirSync(MUSIC_DIR, {recursive: true});
fs.mkdirSync(SFX_DIR, {recursive: true});

// Deterministic PRNG (Mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randn(rng) {
  const u = Math.max(1e-7, rng());
  const v = Math.max(1e-7, rng());
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function midiHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function writeStereoWav(filePath, left, right, peak = 0.88) {
  if (!FORCE && fs.existsSync(filePath) && fs.statSync(filePath).size > 100) {
    console.log(`Keep existing ${path.relative(ROOT, filePath)}`);
    return;
  }
  const n = left.length;
  let max = 1e-6;
  for (let i = 0; i < n; i++) {
    const al = Math.abs(left[i]);
    const ar = Math.abs(right[i]);
    if (al > max) max = al;
    if (ar > max) max = ar;
  }
  const gain = peak / max;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(2, 22); // Stereo
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const sl = Math.max(-1, Math.min(1, left[i] * gain));
    const sr = Math.max(-1, Math.min(1, right[i] * gain));
    buf.writeInt16LE(Math.round(sl * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(sr * 32767), 44 + i * 4 + 2);
  }
  fs.writeFileSync(filePath, buf);
  console.log(`Wrote ${path.relative(ROOT, filePath).padEnd(28)} (${(n / SR).toFixed(2)}s)`);
}

function lowpass(arr, cutoffHz) {
  const rc = 1 / (2 * Math.PI * cutoffHz);
  const dt = 1 / SR;
  const alpha = dt / (rc + dt);
  const out = new Float32Array(arr.length);
  let y = 0;
  for (let i = 0; i < arr.length; i++) {
    y += alpha * (arr[i] - y);
    out[i] = y;
  }
  return out;
}

function bandpass(arr, loHz, hiHz) {
  const lpHi = lowpass(arr, hiHz);
  const lpLo = lowpass(arr, loHz);
  const out = new Float32Array(arr.length);
  for (let i = 0; i < arr.length; i++) out[i] = lpHi[i] - lpLo[i];
  return out;
}

function addClip(mixL, mixR, t0, sig, gain = 1, pan = 0) {
  const idx0 = Math.round(t0 * SR);
  const gl = gain * Math.sqrt(0.5 * (1 - pan));
  const gr = gain * Math.sqrt(0.5 * (1 + pan));
  const end = Math.min(sig.length, mixL.length - idx0);
  for (let i = Math.max(0, -idx0); i < end; i++) {
    mixL[idx0 + i] += sig[i] * gl;
    mixR[idx0 + i] += sig[i] * gr;
  }
}

// ==================== 14 SFX ====================
function buildSfx() {
  // 1. pop.wav
  {
    const n = Math.round(0.16 * SR);
    const s = new Float32Array(n);
    const rng = makeRng(101);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 320 + 680 * (1 - Math.exp(-t * 40));
      ph += (2 * Math.PI * f) / SR;
      const env = Math.min(1, t / 0.004) * Math.exp(-t * 28);
      s[i] = Math.sin(ph) * env + 0.25 * Math.sin(ph * 2) * Math.exp(-t * 45) + randn(rng) * Math.exp(-t * 220) * 0.25;
    }
    writeStereoWav(path.join(SFX_DIR, 'pop.wav'), s, s, 0.85);
  }

  // 2. jeglek.wav (MCB turun / kulkas mati clunk + power-down)
  {
    const n = Math.round(0.75 * SR);
    const rng = makeRng(102);
    const noise = new Float32Array(n);
    for (let i = 0; i < n; i++) noise[i] = randn(rng);
    const bp = bandpass(noise, 350, 3400);
    const s = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const snap1 = bp[i] * Math.exp(-t * 55) * 1.6;
      const snap2 = t > 0.06 ? bp[i] * Math.exp(-(t - 0.06) * 75) * 1.2 : 0;
      const fDown = Math.max(38, 190 * Math.exp(-t * 4.5));
      ph += (2 * Math.PI * fDown) / SR;
      const hum = Math.sin(ph) * Math.exp(-t * 5.2) * 0.7;
      s[i] = Math.tanh((snap1 + snap2 + hum) * 1.3);
    }
    writeStereoWav(path.join(SFX_DIR, 'jeglek.wav'), s, s, 0.88);
  }

  // 3. tetes.wav (3 tetesan air es cair)
  {
    const n = Math.round(1.15 * SR);
    const s = new Float32Array(n);
    for (const [t0, fBase] of [[0.04, 780], [0.44, 860], [0.84, 740]]) {
      const m = Math.round(0.22 * SR);
      const drop = new Float32Array(m);
      let ph = 0;
      for (let i = 0; i < m; i++) {
        const t = i / SR;
        const f = fBase + 900 * Math.pow(t / 0.14, 1.4);
        ph += (2 * Math.PI * f) / SR;
        drop[i] = Math.sin(ph) * Math.min(1, t / 0.003) * Math.exp(-t * 24);
      }
      addClip(s, s, t0, drop, 0.5, 0);
    }
    writeStereoWav(path.join(SFX_DIR, 'tetes.wav'), s, s, 0.82);
  }

  // 4. boing.wav (per komedi dompet kosong / ngengat)
  {
    const n = Math.round(0.72 * SR);
    const s = new Float32Array(n);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const f = 220 + 210 * Math.pow(t / 0.72, 0.6) + Math.sin(2 * Math.PI * 15 * t) * 48 * Math.exp(-t * 2.5);
      ph += (2 * Math.PI * f) / SR;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 3.8);
      s[i] = (Math.sin(ph) + 0.35 * Math.sin(ph * 2) + 0.15 * Math.sin(ph * 3)) * env;
    }
    writeStereoWav(path.join(SFX_DIR, 'boing.wav'), s, s, 0.84);
  }

  // 5. whoosh.wav (geser kamera / zoom cepat)
  {
    const n = Math.round(0.45 * SR);
    const rng = makeRng(105);
    const rawL = new Float32Array(n);
    const rawR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      rawL[i] = randn(rng);
      rawR[i] = randn(rng);
    }
    const bpL = bandpass(rawL, 260, 2600);
    const bpR = bandpass(rawR, 260, 2600);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.pow(Math.sin((Math.PI * t) / 0.45), 1.6);
      bpL[i] *= env * (1 - t);
      bpR[i] *= env * (0.4 + t);
    }
    writeStereoWav(path.join(SFX_DIR, 'whoosh.wav'), bpL, bpR, 0.82);
  }

  // 6. ting.wav (ide cemerlang / kilau hadiah kulkas)
  {
    const n = Math.round(0.95 * SR);
    const s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.003) * Math.exp(-t * 4.4);
      s[i] =
        (Math.sin(2 * Math.PI * 1760 * t) +
          0.55 * Math.sin(2 * Math.PI * 2637 * t) * Math.exp(-t * 6) +
          0.3 * Math.sin(2 * Math.PI * 3520 * t) * Math.exp(-t * 9)) *
        env;
    }
    writeStereoWav(path.join(SFX_DIR, 'ting.wav'), s, s, 0.84);
  }

  // 7. gagal.wav (wah-wah-waaah komedi)
  {
    const n = Math.round(1.35 * SR);
    const s = new Float32Array(n);
    const notes = [
      [0.0, 0.32, 62, 62],
      [0.34, 0.32, 61, 61],
      [0.68, 0.62, 60, 56],
    ];
    for (const [t0, dur, mStart, mEnd] of notes) {
      const m = Math.round(dur * SR);
      const clip = new Float32Array(m);
      let ph = 0;
      for (let i = 0; i < m; i++) {
        const t = i / SR;
        const p = t / dur;
        const f = midiHz(mStart + (mEnd - mStart) * p) + Math.sin(2 * Math.PI * 6 * t) * 4;
        ph += (2 * Math.PI * f) / SR;
        const env = Math.min(1, t / 0.015) * Math.min(1, (dur - t) / 0.06);
        clip[i] = (0.65 * Math.sin(ph) + 0.35 * Math.sin(ph * 2) + 0.18 * Math.sin(ph * 3)) * env;
      }
      addClip(s, s, t0, clip, 0.5, 0);
    }
    writeStereoWav(path.join(SFX_DIR, 'gagal.wav'), s, s, 0.84);
  }

  // 8. byur.wav (cebur air sungai besar)
  {
    const n = Math.round(1.25 * SR);
    const rng = makeRng(108);
    const rawL = new Float32Array(n);
    const rawR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      rawL[i] = randn(rng);
      rawR[i] = randn(rng);
    }
    const splashL = bandpass(rawL, 220, 4200);
    const splashR = bandpass(rawR, 220, 4200);
    const thud = bandpass(rawL, 55, 220);
    let ph = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.015) * Math.exp(-t * 3.1);
      ph += (2 * Math.PI * (140 * Math.exp(-t * 8) + 45)) / SR;
      const drop = Math.sin(ph) * Math.exp(-t * 9) * 0.7;
      splashL[i] = Math.tanh((splashL[i] * env + thud[i] * Math.exp(-t * 6) + drop) * 1.3);
      splashR[i] = Math.tanh((splashR[i] * env + thud[i] * Math.exp(-t * 6) + drop) * 1.3);
    }
    writeStereoWav(path.join(SFX_DIR, 'byur.wav'), splashL, splashR, 0.88);
  }

  // 9. ssst.wav (bisik sssttt sabotase)
  {
    const n = Math.round(0.65 * SR);
    const rng = makeRng(109);
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) raw[i] = randn(rng);
    const s = bandpass(raw, 2400, 7500);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.03) * Math.exp(-t * 4.5);
      s[i] *= env;
    }
    writeStereoWav(path.join(SFX_DIR, 'ssst.wav'), s, s, 0.78);
  }

  // 10. blubuk.wav (gelembung air bawah sungai)
  {
    const n = Math.round(1.05 * SR);
    const s = new Float32Array(n);
    const bubbles = [
      [0.03, 280],
      [0.16, 360],
      [0.31, 310],
      [0.48, 430],
      [0.64, 340],
      [0.8, 490],
    ];
    for (const [t0, f0] of bubbles) {
      const m = Math.round(0.14 * SR);
      const b = new Float32Array(m);
      let ph = 0;
      for (let i = 0; i < m; i++) {
        const t = i / SR;
        const f = f0 + 480 * Math.pow(t / 0.14, 1.5);
        ph += (2 * Math.PI * f) / SR;
        b[i] = Math.sin(ph) * Math.sin((Math.PI * t) / 0.14);
      }
      addClip(s, s, t0, b, 0.5, 0);
    }
    writeStereoWav(path.join(SFX_DIR, 'blubuk.wav'), s, s, 0.84);
  }

  // 11. priit.wav (peluit wasit lomba 17-an)
  {
    const n = Math.round(0.85 * SR);
    const s = new Float32Array(n);
    const rng = makeRng(111);
    let ph1 = 0;
    let ph2 = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const pea = 0.65 + 0.35 * Math.sin(2 * Math.PI * 38 * t);
      ph1 += (2 * Math.PI * (2780 + 40 * Math.sin(2 * Math.PI * 38 * t))) / SR;
      ph2 += (2 * Math.PI * 2940) / SR;
      const env = Math.min(1, t / 0.012) * (t < 0.68 ? 1 : Math.max(0, 1 - (t - 0.68) / 0.15));
      s[i] = (0.65 * Math.sin(ph1) + 0.35 * Math.sin(ph2) + randn(rng) * 0.08) * pea * env;
    }
    writeStereoWav(path.join(SFX_DIR, 'priit.wav'), s, s, 0.84);
  }

  // 12. sorak.wav (sorak penonton + tepuk tangan kampung)
  {
    const n = Math.round(2.1 * SR);
    const rng = makeRng(112);
    const rawL = new Float32Array(n);
    const rawR = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      rawL[i] = randn(rng);
      rawR[i] = randn(rng);
    }
    const crowdL = bandpass(rawL, 380, 2400);
    const crowdR = bandpass(rawR, 380, 2400);
    // Tepuk tangan ritmis acak
    for (let k = 0; k < 34; k++) {
      const t0 = 0.05 + rng() * 1.85;
      const m = Math.round(0.05 * SR);
      const clap = new Float32Array(m);
      for (let i = 0; i < m; i++) clap[i] = randn(rng) * Math.exp((-i / SR) * 90);
      const bpClap = bandpass(clap, 1100, 4800);
      addClip(crowdL, crowdR, t0, bpClap, 0.6, rng() * 1.4 - 0.7);
    }
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const swell = Math.min(1, t / 0.12) * Math.min(1, (2.1 - t) / 0.35) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 3.1 * t));
      crowdL[i] *= swell;
      crowdR[i] *= swell;
    }
    writeStereoWav(path.join(SFX_DIR, 'sorak.wav'), crowdL, crowdR, 0.84);
  }

  // 13. menang.wav (fanfare kemenangan ceria!)
  {
    const n = Math.round(1.55 * SR);
    const mixL = new Float32Array(n);
    const mixR = new Float32Array(n);
    const notes = [
      [0.0, 0.16, 72],
      [0.17, 0.16, 76],
      [0.34, 0.16, 79],
      [0.52, 0.85, 84],
    ];
    for (const [t0, dur, midi] of notes) {
      const m = Math.round(dur * SR);
      const sig = new Float32Array(m);
      const f = midiHz(midi);
      for (let i = 0; i < m; i++) {
        const t = i / SR;
        const env = Math.min(1, t / 0.008) * Math.exp(-t * (dur > 0.4 ? 2.2 : 5.0));
        sig[i] = (Math.sin(2 * Math.PI * f * t) + 0.45 * Math.sin(2 * Math.PI * f * 2 * t) + 0.2 * Math.sin(2 * Math.PI * f * 3 * t)) * env;
      }
      addClip(mixL, mixR, t0, sig, 0.55, 0);
    }
    writeStereoWav(path.join(SFX_DIR, 'menang.wav'), mixL, mixR, 0.86);
  }

  // 14. tit.wav (bunyi meteran listrik token PLN habis: TIT! TIT! TIT!)
  {
    const n = Math.round(1.15 * SR);
    const s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / SR;
      const on = (t >= 0.02 && t < 0.18) || (t >= 0.36 && t < 0.52) || (t >= 0.7 && t < 0.88);
      if (on) {
        s[i] = (0.75 * Math.sin(2 * Math.PI * 3150 * t) + 0.25 * Math.sign(Math.sin(2 * Math.PI * 3150 * t))) * 0.8;
      }
    }
    writeStereoWav(path.join(SFX_DIR, 'tit.wav'), s, s, 0.86);
  }
}

// ==================== 3 MUSIK LOOP ORIGINAL ====================
function pluckNote(midi, dur, bright = 0.35) {
  const m = Math.round(dur * SR);
  const out = new Float32Array(m);
  const f = midiHz(midi);
  for (let i = 0; i < m; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.006) * Math.exp(-t * 5.2);
    out[i] = (Math.sin(2 * Math.PI * f * t) + bright * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t * 8)) * env;
  }
  return out;
}

function buildMusic() {
  // 1. santai.wav — Groove komedi kampung santai (ukulele/marimba pizzicato C major, 108 BPM, 8 bar seamless)
  {
    const bpm = 108;
    const step = 60 / bpm / 2; // eighth note
    const steps = 64;
    const dur = steps * step;
    const n = Math.round(dur * SR);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    const rng = makeRng(201);

    const bassProg = [48, 55, 45, 52, 41, 48, 43, 50]; // C - Am - F - G
    const melody = [
      72, -1, 76, 79, 76, -1, 72, -1,
      69, -1, 72, 76, 74, -1, 72, -1,
      65, -1, 69, 72, 76, -1, 74, -1,
      79, -1, 76, 74, 72, -1, -1, -1,
    ];

    for (let st = 0; st < steps; st++) {
      const t0 = st * step;
      // Bass tiap 2 step
      if (st % 2 === 0) {
        const bMidi = bassProg[Math.floor((st % 32) / 4)];
        addClip(L, R, t0, pluckNote(bMidi, step * 1.9, 0.2), 0.55, -0.1);
      }
      // Off-beat chord chop ukulele
      if (st % 2 === 1) {
        const root = bassProg[Math.floor((st % 32) / 4)] + 12;
        addClip(L, R, t0, pluckNote(root + 4, step * 0.8, 0.4), 0.24, 0.25);
        addClip(L, R, t0, pluckNote(root + 7, step * 0.8, 0.4), 0.22, -0.25);
      }
      // Melodi marimba lucu
      const mel = melody[st % 32];
      if (mel > 0) {
        addClip(L, R, t0, pluckNote(mel, step * 1.4, 0.45), 0.42, 0.12);
      }
      // Woodblock ringan
      if (st % 4 === 2) {
        const wb = pluckNote(88, 0.05, 0.1);
        addClip(L, R, t0, wb, 0.18, -0.2);
      }
      // Shaker halus
      const shLen = Math.round(0.04 * SR);
      const sh = new Float32Array(shLen);
      for (let i = 0; i < shLen; i++) sh[i] = randn(rng) * Math.exp((-i / SR) * 80);
      addClip(L, R, t0, bandpass(sh, 3500, 8000), st % 2 === 0 ? 0.08 : 0.05, 0.2);
    }
    writeStereoWav(path.join(MUSIC_DIR, 'santai.wav'), L, R, 0.82);
  }

  // 2. licik.wav — Pizzicato mengendap-endap minor (A harmonic minor tiptoe, 116 BPM, 8 bar seamless)
  {
    const bpm = 116;
    const step = 60 / bpm / 2;
    const steps = 64;
    const dur = steps * step;
    const n = Math.round(dur * SR);
    const L = new Float32Array(n);
    const R = new Float32Array(n);

    const sneakBass = [45, -1, 52, -1, 45, -1, 51, 52, 45, -1, 53, -1, 52, -1, 44, -1];
    const sneakMel = [
      69, 71, 72, -1, 76, -1, 75, 76,
      81, -1, 76, -1, 72, -1, -1, -1,
      69, 71, 72, -1, 77, -1, 76, 74,
      72, -1, 71, -1, 69, -1, -1, -1,
    ];

    for (let st = 0; st < steps; st++) {
      const t0 = st * step;
      const b = sneakBass[st % 16];
      if (b > 0) addClip(L, R, t0, pluckNote(b, step * 0.9, 0.35), 0.6, -0.15);
      const m = sneakMel[st % 32];
      if (m > 0) addClip(L, R, t0, pluckNote(m, step * 0.75, 0.6), 0.44, 0.2);
      if (st % 4 === 3) addClip(L, R, t0, pluckNote(93, 0.04, 0.1), 0.22, -0.3);
    }
    writeStereoWav(path.join(MUSIC_DIR, 'licik.wav'), L, R, 0.82);
  }

  // 3. lomba.wav — Musik balap perahu 17 Agustusan heboh & seru (138 BPM koplo-festival upbeat, 8 bar seamless)
  {
    const bpm = 138;
    const step = 60 / bpm / 4; // 16th note
    const steps = 128;
    const dur = steps * step;
    const n = Math.round(dur * SR);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    const rng = makeRng(203);

    // Kendang dut & tak
    const dutLen = Math.round(0.18 * SR);
    const dut = new Float32Array(dutLen);
    let ph = 0;
    for (let i = 0; i < dutLen; i++) {
      const t = i / SR;
      ph += (2 * Math.PI * (68 + 120 * Math.exp(-t * 30))) / SR;
      dut[i] = Math.tanh(Math.sin(ph) * Math.exp(-t * 13) * 1.5);
    }
    const takLen = Math.round(0.07 * SR);
    const takRaw = new Float32Array(takLen);
    for (let i = 0; i < takLen; i++) takRaw[i] = randn(rng) * Math.exp((-i / SR) * 85);
    const tak = bandpass(takRaw, 1500, 6200);

    const groove = ['D', '.', '.', 't', 'D', '.', 'T', '.', '.', 'D', 'D', '.', 'T', '.', 'D', 't'];
    const raceMel = [
      72, -1, 76, -1, 79, -1, 84, -1, 81, -1, 79, -1, 76, -1, 79, -1,
      74, -1, 77, -1, 81, -1, 86, -1, 83, -1, 79, -1, 84, -1, -1, -1,
    ];
    const raceBass = [48, 55, 48, 55, 53, 60, 55, 62];

    for (let st = 0; st < steps; st++) {
      const t0 = st * step;
      const g = groove[st % 16];
      if (g === 'D') addClip(L, R, t0, dut, 0.75, -0.1);
      if (g === 'T') addClip(L, R, t0, tak, 0.55, 0.22);
      if (g === 't') addClip(L, R, t0, tak, 0.32, 0.25);

      if (st % 4 === 0) {
        const bm = raceBass[Math.floor((st % 32) / 4)];
        addClip(L, R, t0, pluckNote(bm, step * 3.5, 0.3), 0.52, 0);
      }
      const mel = raceMel[st % 32];
      if (mel > 0 && st % 2 === 0) {
        addClip(L, R, t0, pluckNote(mel, step * 2.4, 0.65), 0.46, 0.14);
      }
    }
    writeStereoWav(path.join(MUSIC_DIR, 'lomba.wav'), L, R, 0.84);
  }
}

buildSfx();
buildMusic();
