// Pecah vo-full.wav di 23 jeda terpanjang menjadi public/vo/vo01.wav - vo24.wav, lalu tulis src/timeline.json.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FPS = 30;
const PAD = 6; // 6 frame hening sebelum & sesudah VO
const story = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/story.json'), 'utf8'));
const N = story.lines.length;
const name = (i) => `vo${String(i + 1).padStart(2, '0')}.wav`;
const voDir = path.join(ROOT, 'public/vo');

function readWav(file) {
  const b = fs.readFileSync(file);
  if (b.toString('ascii', 0, 4) !== 'RIFF' || b.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error(`${file} bukan WAV. Konversi dulu: ffmpeg -i input -ac 1 -c:a pcm_s16le out.wav`);
  }
  let off = 12, fmt, data;
  while (off + 8 <= b.length) {
    const id = b.toString('ascii', off, off + 4);
    const size = b.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = {format: b.readUInt16LE(off + 8), ch: b.readUInt16LE(off + 10), rate: b.readUInt32LE(off + 12), bits: b.readUInt16LE(off + 22)};
    if (id === 'data') data = b.subarray(off + 8, Math.min(b.length, off + 8 + size));
    off += 8 + size + (size % 2);
  }
  if (!fmt || !data || fmt.bits !== 16 || ![1, 65534].includes(fmt.format)) {
    throw new Error(`${file}: harus WAV PCM 16-bit`);
  }
  const frames = Math.floor(data.length / (2 * fmt.ch));
  const samples = new Int16Array(frames);
  for (let i = 0; i < frames; i++) {
    let sum = 0;
    for (let c = 0; c < fmt.ch; c++) sum += data.readInt16LE((i * fmt.ch + c) * 2);
    samples[i] = Math.round(sum / fmt.ch);
  }
  return {rate: fmt.rate, samples};
}

function writeWav(file, rate, samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVE', 8);
  b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => b.writeInt16LE(s, 44 + i * 2));
  fs.writeFileSync(file, b);
}

function findGaps(rms, loud, threshRatio, minWin) {
  const voiced = rms.map((v) => v > loud * threshRatio);
  const first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
  if (first < 0) throw new Error('File-nya hening.');
  const gaps = [];
  for (let i = first, start = -1; i <= last; i++) {
    if (!voiced[i] && start < 0) start = i;
    if (voiced[i] && start >= 0) {
      if (i - start >= minWin) gaps.push({start, end: i, len: i - start});
      start = -1;
    }
  }
  return {first, last, gaps};
}

function split(file) {
  const {rate, samples} = readWav(file);
  const win = Math.round(rate / 100); // 10 ms
  const rms = [];
  for (let i = 0; i < samples.length; i += win) {
    let s = 0;
    const end = Math.min(i + win, samples.length);
    for (let j = i; j < end; j++) s += samples[j] * samples[j];
    rms.push(Math.sqrt(s / (end - i)));
  }
  const loud = rms.reduce((m, v) => Math.max(m, v), 0);
  let res = findGaps(rms, loud, 0.03, 20);
  if (res.gaps.length < N - 1) res = findGaps(rms, loud, 0.04, 15);
  if (res.gaps.length < N - 1) res = findGaps(rms, loud, 0.055, 12);

  const ranked = [...res.gaps].sort((a, b) => b.len - a.len);
  if (ranked.length < N - 1) {
    throw new Error(`Cuma nemu ${ranked.length} jeda, butuh ${N - 1}. Tambah <long pause> antar kalimat di Gemini.`);
  }
  const chosen = ranked.slice(0, N - 1).sort((a, b) => a.start - b.start);
  const next = ranked[N - 1];
  if (next && ranked[N - 2].len < next.len * 1.25) {
    console.warn(`PERINGATAN: jeda ke-${N - 1} (${ranked[N - 2].len * 10}ms) dekat dengan jeda ke-${N} (${next.len * 10}ms). Cek hasil potongan via Whisper.`);
  }
  fs.mkdirSync(voDir, {recursive: true});
  const edges = [res.first, ...chosen.flatMap((g) => [g.start, g.end]), res.last + 1];
  for (let i = 0; i < N; i++) {
    const a = Math.max(0, (edges[i * 2] - 4) * win);
    const z = Math.min(samples.length, (edges[i * 2 + 1] + 4) * win);
    writeWav(path.join(voDir, name(i)), rate, samples.subarray(a, z));
    console.log(`${name(i)}  ${((z - a) / rate).toFixed(2)}s  ${story.lines[i].text}`);
  }
}

if (process.argv[2]) split(path.resolve(process.argv[2]));

const lines = story.lines.map((line, i) => {
  const file = path.join(voDir, name(i));
  const hasAudio = fs.existsSync(file);
  let seconds = Math.max(2.1, line.tts.length / 13.5);
  if (hasAudio) {
    const {rate, samples} = readWav(file);
    seconds = samples.length / rate;
  }
  const voFrames = Math.ceil(seconds * FPS);
  return {audio: hasAudio ? `vo/${name(i)}` : null, voFrames, duration: voFrames + PAD * 2};
});
fs.writeFileSync(path.join(ROOT, 'src/timeline.json'), JSON.stringify({fps: FPS, pad: PAD, lines}, null, 2) + '\n');
const total = lines.reduce((s, l) => s + l.duration, 0);
console.log(`timeline: ${(total / FPS).toFixed(1)} detik (${total} frame), ${lines.filter((l) => l.audio).length}/${N} kalimat punya suara`);
