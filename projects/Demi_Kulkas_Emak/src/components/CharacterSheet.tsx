// Lembar Karakter (CEK 1 PRD): Menampilkan semua 4 tokoh utama + 7 ekspresi wajib di 1 kanvas tajam.
import {useEffect, useRef} from 'react';
import {loadFont as loadAnton} from '@remotion/google-fonts/Anton';
import {loadFont as loadPoppins} from '@remotion/google-fonts/Poppins';
import {AbsoluteFill} from 'remotion';
import {drawStickman2D, type CharacterId, type Expression, type StickPose} from './stickmanDraw';

const {fontFamily: anton} = loadAnton();
const {fontFamily: poppins} = loadPoppins('normal', {weights: ['700', '800'], subsets: ['latin']});

const CHARACTERS: Array<{id: CharacterId; name: string; desc: string; badge: string; exp: Expression; pose: StickPose}> = [
  {id: 'dadang', name: 'DADANG', desc: 'Kaus #F2C230 • Celana #2F4B7C • Jambul', badge: '#F2C230', exp: 'senang', pose: 'proud'},
  {id: 'emak', name: 'EMAK', desc: 'Daster Bunga #C2476B • Rambut Digelung', badge: '#C2476B', exp: 'marah', pose: 'point'},
  {id: 'juragan', name: 'JURAGAN BON', desc: 'Batik #5B2A86 • Peci #1B1B1B • Kumis & Buncit', badge: '#5B2A86', exp: 'licik', pose: 'king'},
  {id: 'ujang', name: 'UJANG', desc: 'Topi Biru #1F78B4 • Handuk di Leher', badge: '#1F78B4', exp: 'senang', pose: 'idle'},
];

const EXPRESSIONS: Expression[] = ['senang', 'datar', 'kaget', 'sedih', 'licik', 'marah', 'tidur'];

const StickCanvasBox = ({
  character,
  expression,
  pose = 'idle',
  w,
  h,
  cropHead = false,
}: {
  character: CharacterId;
  expression: Expression;
  pose?: StickPose;
  w: number;
  h: number;
  cropHead?: boolean;
}) => {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    if (!cropHead) {
      drawStickman2D(ctx, w, h, {character, expression, pose, frame: 15});
    } else {
      const off = document.createElement('canvas');
      off.width = 512;
      off.height = 640;
      drawStickman2D(off.getContext('2d')!, 512, 640, {character, expression, pose: 'idle', frame: 15});
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(off, 96, 48, 320, 290, 0, 0, w, h);
    }
  }, [character, expression, pose, w, h, cropHead]);

  return <canvas ref={ref} width={w} height={h} style={{width: w, height: h}} />;
};

export const CharacterSheet = () => (
  <AbsoluteFill
    style={{
      backgroundColor: '#f8fafc',
      padding: '38px 46px',
      fontFamily: poppins,
      color: '#0f172a',
      boxSizing: 'border-box',
    }}
  >
    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 22}}>
      <div style={{fontFamily: anton, fontSize: 48, letterSpacing: 1, color: '#111827'}}>
        LEMBAR KARAKTER — DEMI KULKAS EMAK
      </div>
      <div style={{fontSize: 20, fontWeight: 700, color: '#475569'}}>
        2D Canvas Stickman on 3D Low-Poly Plane • Original Design
      </div>
    </div>

    {/* Baris Atas: 4 Tokoh Utama Full Body */}
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 22, marginBottom: 28}}>
      {CHARACTERS.map((c) => (
        <div
          key={c.id}
          style={{
            background: '#ffffff',
            border: '5px solid #111827',
            borderRadius: 22,
            boxShadow: '0 8px 0 #111827',
            padding: '14px 14px 16px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              background: '#f1f5f9',
              borderRadius: 16,
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              padding: '6px 0',
            }}
          >
            <StickCanvasBox character={c.id} expression={c.exp} pose={c.pose} w={290} h={362} />
          </div>
          <div
            style={{
              marginTop: 12,
              background: c.badge,
              color: c.id === 'dadang' ? '#111827' : '#ffffff',
              fontFamily: anton,
              fontSize: 28,
              padding: '4px 22px',
              borderRadius: 999,
              border: '3px solid #111827',
            }}
          >
            {c.name}
          </div>
          <div style={{marginTop: 8, fontSize: 15, fontWeight: 700, color: '#334155', textAlign: 'center'}}>{c.desc}</div>
        </div>
      ))}
    </div>

    {/* Baris Bawah: 7 Ekspresi Wajib */}
    <div
      style={{
        background: '#ffffff',
        border: '5px solid #111827',
        borderRadius: 22,
        boxShadow: '0 8px 0 #111827',
        padding: '18px 24px 22px',
      }}
    >
      <div style={{fontFamily: anton, fontSize: 28, marginBottom: 12, color: '#111827'}}>
        7 EKSPRESI WAJIB (KEDIP 2–4 DETIK • MULUT HANYA GERAK SAAT TOKOH BICARA)
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 14}}>
        {EXPRESSIONS.map((exp, idx) => {
          const sampleChar: CharacterId =
            exp === 'licik' ? 'juragan' : exp === 'marah' ? 'emak' : idx === 3 ? 'dadang' : 'dadang';
          return (
            <div
              key={exp}
              style={{
                background: '#f8fafc',
                border: '3px solid #1e293b',
                borderRadius: 16,
                padding: '10px 6px 12px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
              }}
            >
              <StickCanvasBox character={sampleChar} expression={exp} w={175} h={160} cropHead />
              <div
                style={{
                  marginTop: 8,
                  fontFamily: anton,
                  fontSize: 22,
                  letterSpacing: 0.8,
                  textTransform: 'uppercase',
                  color: '#0f172a',
                }}
              >
                {exp}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  </AbsoluteFill>
);
