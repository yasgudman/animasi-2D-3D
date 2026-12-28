// Subtitle 1-3 kata putih bergaris hitam di ~72% tinggi layar + stiker pop di atas (tidak menutupi muka).
import {loadFont as loadAnton} from '@remotion/google-fonts/Anton';
import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';
import {AbsoluteFill, spring, useCurrentFrame, useVideoConfig} from 'remotion';

const {fontFamily: anton} = loadAnton();
const {fontFamily: poppins} = loadPoppins('normal', {weights: ['700', '800'], subsets: ['latin']});

type Line = {text: string; sticker?: {text: string; kind: string; at: number}};
export type TimedChunk = {text: string; from: number};

export const chunk = (text: string) => {
  const out: string[] = [];
  let cur: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    if (cur.length && (cur.length >= 3 || [...cur, word].join(' ').length > 20)) {
      out.push(cur.join(' '));
      cur = [];
    }
    cur.push(word);
    if (/[.,!?]$/.test(word)) {
      out.push(cur.join(' '));
      cur = [];
    }
  }
  if (cur.length) out.push(cur.join(' '));
  return out;
};

const BURST = Array.from({length: 26}, (_, i) => {
  const a = (i / 26) * Math.PI * 2;
  const r = i % 2 ? 0.75 : 1;
  return `${310 + Math.cos(a) * 300 * r},${140 + Math.sin(a) * 132 * r}`;
}).join(' ');

export const Overlay = ({
  line,
  voFrames,
  pad,
  watermark,
  timedChunks,
}: {
  line: Line;
  voFrames: number;
  pad: number;
  watermark?: string;
  timedChunks?: TimedChunk[];
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();

  let current = '';
  let chunkStart = Math.floor(pad / 2);
  if (timedChunks && timedChunks.length > 0) {
    current = timedChunks[0].text;
    chunkStart = timedChunks[0].from;
    for (const c of timedChunks) {
      if (frame >= c.from) {
        current = c.text;
        chunkStart = c.from;
      }
    }
  } else {
    const parts = chunk(line.text);
    const total = parts.reduce((s, p) => s + p.length, 0);
    const progress = Math.max(0, ((frame - pad) / Math.max(1, voFrames)) * total);
    let sum = 0;
    let idx = 0;
    for (let i = 0; i < parts.length; i++) {
      const prevSum = sum;
      sum += parts[i].length;
      if (sum > progress || i === parts.length - 1) {
        idx = i;
        chunkStart = pad + Math.floor((prevSum / Math.max(1, total)) * voFrames);
        break;
      }
    }
    current = parts[idx] ?? '';
  }

  const subPop = spring({frame: Math.max(0, frame - chunkStart), fps, config: {damping: 15, stiffness: 270}});
  const subScale = 0.9 + subPop * 0.1;

  const s = line.sticker;
  const start = s ? Math.round(pad + voFrames * s.at) : 0;
  const pop = spring({frame: Math.max(0, frame - start), fps, config: {damping: 11, stiffness: 210}});
  const wobble = s && frame >= start ? Math.sin((frame - start) / 7) * 2.0 : 0;
  const stickerFontSize = s && s.text.length > 11 ? 66 : s && s.text.length > 8 ? 78 : 92;
  const subFontSize = current.length > 18 ? 56 : 64;

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {watermark ? (
        <div
          style={{
            position: 'absolute',
            top: 96,
            width: '100%',
            textAlign: 'center',
            fontFamily: poppins,
            fontWeight: 700,
            fontSize: 28,
            color: '#fff',
            opacity: 0.65,
            textShadow: '0 2px 6px rgba(0,0,0,0.45)',
          }}
        >
          {watermark}
        </div>
      ) : null}

      {/* Stiker pop di bagian atas (top ~150px, aman dari wajah karakter) */}
      {s && frame >= start ? (
        <div
          style={{
            position: 'absolute',
            top: 148,
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            transform: `scale(${pop}) rotate(${-3 + wobble}deg)`,
          }}
        >
          {s.kind === 'burst' ? (
            <div style={{position: 'relative', width: 620, height: 280}}>
              <svg width={620} height={280} style={{position: 'absolute', left: 0, top: 0}}>
                <polygon points={BURST} fill="#ffd93b" stroke="#141414" strokeWidth={11} />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  padding: '0 88px',
                  fontFamily: anton,
                  fontSize: stickerFontSize,
                  lineHeight: 1.04,
                  color: '#ffffff',
                  WebkitTextStroke: '11px #141414',
                  paintOrder: 'stroke fill',
                }}
              >
                {s.text}
              </div>
            </div>
          ) : (
            <div
              style={{
                background: '#e11d48',
                borderRadius: 999,
                padding: '14px 52px',
                fontFamily: anton,
                fontSize: 64,
                letterSpacing: 1,
                color: '#ffffff',
                border: '7px solid #141414',
                boxShadow: '0 8px 0 #141414',
                WebkitTextStroke: '6px #141414',
                paintOrder: 'stroke fill',
                whiteSpace: 'nowrap',
              }}
            >
              {s.text}
            </div>
          )}
        </div>
      ) : null}

      {/* Subtitle 1-3 kata di ~72% tinggi layar (1382px dari 1920px) */}
      {frame >= Math.floor(pad / 2) && frame <= pad + voFrames + 3 ? (
        <div
          style={{
            position: 'absolute',
            top: 1382,
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            padding: '0 56px',
            boxSizing: 'border-box',
            textAlign: 'center',
            fontFamily: poppins,
            fontWeight: 800,
            fontSize: subFontSize,
            lineHeight: 1.15,
            color: '#ffffff',
            WebkitTextStroke: '14px #111111',
            paintOrder: 'stroke fill',
            textShadow: '0 5px 0 rgba(0,0,0,0.45)',
            transform: `scale(${subScale})`,
          }}
        >
          {current}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
