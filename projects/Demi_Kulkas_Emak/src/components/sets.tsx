// Latar 3D low-poly & properti lengkap 24 scene Demi Kulkas Emak (bebas Z-fighting, offset >= 0.025).
import {interpolate, useCurrentFrame} from 'remotion';
import {Ball, Box, Cap, Cone, Cyl, Dome, G, Label, Torus, type V3} from './parts';

export type DayMode = 'morning' | 'noon' | 'sunset' | 'night' | 'blackout';

const SKY_MAP: Record<DayMode, string> = {
  morning: '#7dd3fc',
  noon: '#38bdf8',
  sunset: '#fb923c',
  night: '#0f172a',
  blackout: '#030407',
};

const GROUND_MAP: Record<DayMode, string> = {
  morning: '#65a30d',
  noon: '#4d7c0f',
  sunset: '#78716c',
  night: '#1e293b',
  blackout: '#030407',
};

export const Stage = ({
  mode = 'noon',
  skyOverride,
  groundOverride,
  showGround = true,
}: {
  mode?: DayMode;
  skyOverride?: string;
  groundOverride?: string;
  showGround?: boolean;
}) => {
  const sky = skyOverride ?? SKY_MAP[mode];
  const ground = groundOverride ?? GROUND_MAP[mode];
  const isNight = mode === 'night';
  const isBlackout = mode === 'blackout';
  const isMorning = mode === 'morning';
  const isSunset = mode === 'sunset';

  return (
    <>
      <color attach="background" args={[sky]} />
      {!isBlackout ? <fog attach="fog" args={[sky, 34, 82]} /> : null}
      <hemisphereLight
        args={[
          isBlackout ? '#090d16' : isNight ? '#64748b' : isSunset ? '#fed7aa' : '#f0f9ff',
          isBlackout ? '#020305' : isNight ? '#0f172a' : '#57534e',
          isBlackout ? 0.04 : isNight ? 0.85 : 1.15,
        ]}
      />
      {!isBlackout ? (
        <directionalLight
          position={isMorning ? [9, 9, 7] : isSunset ? [-10, 6, 6] : [6, 13, 8]}
          intensity={isNight ? 1.15 : isMorning ? 2.05 : isSunset ? 1.9 : 2.1}
          color={isNight ? '#93c5fd' : isSunset ? '#fdba74' : isMorning ? '#fef08a' : '#fffbeb'}
          castShadow
          shadow-bias={-0.0006}
          shadow-mapSize={[512, 512]}
          shadow-camera-left={-14}
          shadow-camera-right={14}
          shadow-camera-top={14}
          shadow-camera-bottom={-14}
        />
      ) : null}
      {showGround ? <Box s={[120, 0.3, 120]} pos={[0, -0.2, 0]} c={ground} /> : null}
    </>
  );
};

export const Cloud = ({pos, scale = 1, c = '#f8fafc'}: {pos: V3; scale?: number; c?: string}) => (
  <G pos={pos} scale={[scale, scale, scale]}>
    <Ball r={0.9} c={c} castShadow={false} />
    <Ball r={0.68} pos={[-0.88, -0.14, 0.08]} c={c} castShadow={false} />
    <Ball r={0.72} pos={[0.92, -0.12, -0.05]} c={c} castShadow={false} />
  </G>
);

export const Tree = ({pos, scale = 1, night = false}: {pos: V3; scale?: number; night?: boolean}) => (
  <G pos={pos} scale={[scale, scale, scale]}>
    <Cyl rt={0.14} rb={0.22} h={2.0} pos={[0, 1.0, 0]} c={night ? '#3f2e21' : '#784f2f'} />
    <Ball r={0.95} pos={[0, 2.35, 0]} c={night ? '#1e4620' : '#3d8b37'} />
    <Ball r={0.7} pos={[-0.48, 2.68, 0.22]} c={night ? '#265828' : '#4ca644'} />
    <Ball r={0.68} pos={[0.48, 2.62, -0.18]} c={night ? '#18391a' : '#2f732a'} />
  </G>
);

export const Bush = ({pos, scale = 1, night = false}: {pos: V3; scale?: number; night?: boolean}) => (
  <G pos={pos} scale={[scale, scale, scale]}>
    <Ball r={0.62} pos={[0, 0.48, 0]} c={night ? '#14532d' : '#16a34a'} />
    <Ball r={0.5} pos={[-0.52, 0.38, 0.12]} c={night ? '#166534' : '#22c55e'} />
    <Ball r={0.52} pos={[0.52, 0.4, -0.08]} c={night ? '#15803d' : '#15803d'} />
  </G>
);

/** Umbul-umbul / bendera segitiga merah-putih 17 Agustusan. */
export const BuntingFlags = ({from, to, count = 10}: {from: V3; to: V3; count?: number}) => (
  <G>
    {Array.from({length: count}, (_, i) => {
      const t = (i + 0.5) / count;
      const x = from[0] + (to[0] - from[0]) * t;
      const y = from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * 0.38;
      const z = from[2] + (to[2] - from[2]) * t;
      return (
        <Cone
          key={i}
          r={0.18}
          h={0.42}
          seg={4}
          pos={[x, y, z]}
          rot={[Math.PI, 0, 0]}
          c={i % 2 === 0 ? '#ef4444' : '#f8fafc'}
          castShadow={false}
        />
      );
    })}
  </G>
);

// ==================== LATAR 1: TERAS PAGI (S01) ====================
export const TerraceSet = () => (
  <G>
    {/* Lantai teras keramik terakota */}
    <Box s={[10.5, 0.14, 6.2]} pos={[0, 0.04, -0.6]} c="#c26d4a" />
    {/* Dinding rumah kampung hijau pastel */}
    <Box s={[10.5, 4.8, 0.28]} pos={[0, 2.45, -3.4]} c="#d9f0df" />
    <Box s={[10.5, 0.9, 0.32]} pos={[0, 0.5, -3.38]} c="#86b896" />
    {/* Atap teras genteng */}
    <Box s={[11.2, 0.22, 4.2]} pos={[0, 4.75, -1.8]} rot={[0.16, 0, 0]} c="#b45309" />
    {/* Tiang teras kayu */}
    <Box s={[0.24, 4.6, 0.24]} pos={[-4.2, 2.35, 1.4]} c="#78350f" />
    <Box s={[0.24, 4.6, 0.24]} pos={[4.2, 2.35, 1.4]} c="#78350f" />
    {/* Jendela kayu + kusen */}
    <G pos={[-2.2, 2.65, -3.22]}>
      <Box s={[1.8, 1.6, 0.1]} c="#78350f" />
      <Box s={[1.54, 1.34, 0.13]} pos={[0, 0, 0.02]} c="#bae6fd" glow={0.35} />
      <Box s={[0.08, 1.4, 0.16]} pos={[0, 0, 0.03]} c="#78350f" />
    </G>
    {/* Pintu kayu */}
    <G pos={[2.3, 1.85, -3.22]}>
      <Box s={[1.55, 3.3, 0.1]} c="#92400e" />
      <Ball r={0.07} pos={[-0.55, -0.05, 0.1]} c="#facc15" />
    </G>
    {/* Bangku bambu panjang tempat Dadang rebahan */}
    <G pos={[-0.2, 0, -0.7]}>
      <Box s={[3.6, 0.16, 1.35]} pos={[0, 0.72, 0]} c="#d97706" />
      {[-1.55, 1.55].map((x) =>
        [-0.5, 0.5].map((z) => <Box key={`${x}_${z}`} s={[0.16, 0.68, 0.16]} pos={[x, 0.36, z]} c="#92400e" />),
      )}
      {/* Bantal kecil teras */}
      <Box s={[0.68, 0.22, 0.92]} pos={[-1.28, 0.9, 0]} rot={[0, 0, 0.18]} c="#ef4444" />
    </G>
    {/* Pot tanaman di pojok teras */}
    <G pos={[3.3, 0.11, 0.8]}>
      <Cyl rt={0.32} rb={0.24} h={0.52} pos={[0, 0.26, 0]} c="#b45309" />
      <Ball r={0.44} pos={[0, 0.72, 0]} c="#16a34a" />
    </G>
  </G>
);

// ==================== PROPERTI KULKAS & METERAN TOKEN ====================
export const Fridge = ({
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  color = '#e2e8f0',
  broken = false,
  open = false,
  ribbon = false,
  blackout = false,
}: {
  pos?: V3;
  rot?: V3;
  color?: string;
  broken?: boolean;
  open?: boolean;
  ribbon?: boolean;
  blackout?: boolean;
}) => {
  const frame = useCurrentFrame();
  const jitter = broken ? Math.sin(frame * 1.6) * 0.025 : 0;
  const bodyCol = blackout ? '#0b0f17' : color;
  const trimCol = blackout ? '#070a10' : '#94a3b8';

  return (
    <G pos={[pos[0] + jitter, pos[1], pos[2]]} rot={rot}>
      {/* Bodi utama kulkas 2 pintu */}
      <Box s={[1.52, 3.15, 1.22]} pos={[0, 1.58, 0]} c={bodyCol} rough={0.35} metal={0.18} />
      {/* Garis pemisah freezer & pintu bawah */}
      <Box s={[1.55, 0.05, 1.25]} pos={[0, 2.18, 0.01]} c={trimCol} />
      {/* Pintu atas */}
      <Box s={[1.44, 0.88, 0.08]} pos={[0, 2.67, 0.63]} c={bodyCol} rough={0.3} />
      <Box s={[0.08, 0.44, 0.1]} pos={[-0.56, 2.67, 0.7]} c={trimCol} />

      {/* Pintu bawah (bisa terbuka pas S03) */}
      {open ? (
        <>
          {/* Rongga dalam kulkas hangat/mati + es cair */}
          <Box s={[1.34, 1.9, 0.9]} pos={[0, 1.12, 0.22]} c="#cbd5e1" />
          <Box s={[1.3, 0.05, 0.85]} pos={[0, 1.35, 0.24]} c="#94a3b8" />
          {/* Sayur layu di rak dalam */}
          <Cap r={0.1} len={0.42} pos={[-0.25, 1.44, 0.35]} rot={[0.3, 0.2, 1.25]} c="#84a93c" />
          <Cap r={0.09} len={0.38} pos={[0.22, 1.42, 0.38]} rot={[-0.2, 0.4, 1.4]} c="#a16207" />
          {/* Pintu terbuka ke kanan */}
          <G pos={[0.72, 1.12, 0.62]} rot={[0, 1.95, 0]}>
            <Box s={[1.44, 1.98, 0.08]} pos={[-0.72, 0, 0]} c={bodyCol} />
          </G>
        </>
      ) : (
        <>
          <Box
            s={[1.44, 1.98, 0.08]}
            pos={[0, 1.12, 0.63]}
            rot={[0, 0, broken ? -0.04 : 0]}
            c={bodyCol}
            rough={0.3}
          />
          <Box s={[0.08, 0.72, 0.1]} pos={[-0.56, 1.35, 0.7]} c={trimCol} />
        </>
      )}

      {/* Noda gosong & asap ngebul kalau rusak (S02) */}
      {broken && !blackout ? (
        <G>
          <Ball r={0.32} pos={[0.25, 1.95, 0.66]} scale={[1.2, 0.9, 0.2]} c="#334155" />
          {[0, 1, 2, 3, 4].map((i) => {
            const cyc = ((frame * 0.032 + i * 0.2) % 1);
            const r = 0.22 + cyc * 0.36;
            return (
              <Ball
                key={i}
                r={r}
                pos={[
                  0.15 + Math.sin(cyc * 6 + i) * 0.32,
                  2.45 + cyc * 1.9,
                  0.4 + Math.cos(cyc * 4 + i) * 0.2,
                ]}
                c={i % 2 === 0 ? '#64748b' : '#94a3b8'}
                opacity={Math.max(0.12, 0.82 * (1 - cyc))}
                castShadow={false}
              />
            );
          })}
        </G>
      ) : null}

      {/* Tetesan air & genangan es batu cair (S02-S03) */}
      {(broken || open) && !blackout ? (
        <G>
          <Cyl rt={0.85} rb={0.88} h={0.025} pos={[0.1, 0.02, 0.85]} c="#38bdf8" opacity={0.75} />
          {[0, 1, 2].map((i) => {
            const fall = ((frame * 0.07 + i * 0.33) % 1);
            return (
              <Ball
                key={i}
                r={0.055}
                pos={[-0.25 + i * 0.28, 0.95 - fall * 0.9, 0.76]}
                scale={[0.8, 1.3, 0.8]}
                c="#38bdf8"
                castShadow={false}
              />
            );
          })}
        </G>
      ) : null}

      {/* Pita hadiah merah besar (S06 & S23) */}
      {ribbon && !blackout ? (
        <G>
          <Box s={[1.58, 0.18, 1.28]} pos={[0, 1.85, 0.01]} c="#e11d48" />
          <Box s={[0.18, 3.19, 1.28]} pos={[0, 1.59, 0.01]} c="#e11d48" />
          <Torus r={0.26} tube={0.075} pos={[-0.24, 1.98, 0.69]} rot={[0, 0, 0.35]} c="#f43f5e" />
          <Torus r={0.26} tube={0.075} pos={[0.24, 1.98, 0.69]} rot={[0, 0, -0.35]} c="#f43f5e" />
          <Ball r={0.12} pos={[0, 1.92, 0.72]} c="#fb7185" />
        </G>
      ) : null}
    </G>
  );
};

export const TokenMeter = ({pos = [0, 3.3, -3.15], emptyAlarm = false}: {pos?: V3; emptyAlarm?: boolean}) => {
  const frame = useCurrentFrame();
  const blinkOn = emptyAlarm ? frame % 10 < 5 : true;
  return (
    <G pos={pos}>
      <Box s={[0.72, 0.96, 0.22]} c={emptyAlarm ? '#1e293b' : '#cbd5e1'} />
      <Label
        text={emptyAlarm ? '0.00 kWh\nHABIS!' : '12.4 kWh'}
        w={0.54}
        h={0.28}
        bg={emptyAlarm ? '#450a0a' : '#dcfce7'}
        fg={emptyAlarm ? '#fca5a5' : '#14532d'}
        border="#0f172a"
        pos={[0, 0.22, 0.125]}
      />
      {/* Lampu LED indikator token */}
      <Ball
        r={0.055}
        pos={[0.2, 0.0, 0.13]}
        c={emptyAlarm ? (blinkOn ? '#ff1e1e' : '#450a0a') : '#22c55e'}
        glow={emptyAlarm && blinkOn ? 3.2 : 0.6}
        castShadow={false}
      />
      {/* Tombol keypad 3x3 */}
      {[-0.14, 0, 0.14].map((x) =>
        [-0.32, -0.2, -0.08].map((y) => (
          <Box key={`${x}_${y}`} s={[0.09, 0.07, 0.04]} pos={[x, y, 0.12]} c="#475569" />
        )),
      )}
    </G>
  );
};

// ==================== LATAR 2: DAPUR (S02, S03, S04, S23, S24) ====================
export const KitchenSet = ({blackout = false}: {blackout?: boolean}) => {
  const wall = blackout ? '#05070c' : '#fef3c7';
  const lowerWall = blackout ? '#04060a' : '#fde68a';
  const floor = blackout ? '#040508' : '#d6d3d1';
  const counter = blackout ? '#080b12' : '#92400e';

  return (
    <G>
      <Box s={[12, 0.12, 9]} pos={[0, 0.02, 0]} c={floor} />
      <Box s={[12, 5.2, 0.28]} pos={[0, 2.6, -3.4]} c={wall} />
      <Box s={[12, 1.35, 0.31]} pos={[0, 0.72, -3.38]} c={lowerWall} />
      <Box s={[0.28, 5.2, 9]} pos={[-5.8, 2.6, 0.5]} c={wall} />
      <Box s={[0.28, 5.2, 9]} pos={[5.8, 2.6, 0.5]} c={wall} />

      {/* Meja dapur & kompor di kiri-belakang */}
      <G pos={[-2.9, 0, -2.5]}>
        <Box s={[2.9, 1.25, 1.15]} pos={[0, 0.68, 0]} c={counter} />
        <Box s={[3.0, 0.1, 1.24]} pos={[0, 1.34, 0]} c={blackout ? '#0b0f19' : '#e7e5e4'} />
        {/* Kompor 2 tungku + panci */}
        <Box s={[1.25, 0.12, 0.72]} pos={[-0.45, 1.44, 0]} c={blackout ? '#090d16' : '#334155'} />
        <Cyl rt={0.28} rb={0.25} h={0.34} pos={[-0.72, 1.66, 0]} c={blackout ? '#0f172a' : '#94a3b8'} />
      </G>

      {/* Stopkontak dinding + Meteran Token PLN (dibesarkan saat blackout S24 agar terbaca jelas di HP) */}
      <Box s={[0.24, 0.24, 0.06]} pos={[1.25, 1.55, -3.22]} c={blackout ? '#111827' : '#f8fafc'} />
      <G pos={[1.15, 3.25, -3.16]} scale={blackout ? [1.55, 1.55, 1.55] : [1, 1, 1]}>
        <TokenMeter pos={[0, 0, 0]} emptyAlarm={blackout} />
      </G>
    </G>
  );
};

/** Meja sayur layu & es batu cair (S03). */
export const WiltedVeggiesTable = ({pos = [0, 0, 0]}: {pos?: V3}) => {
  const frame = useCurrentFrame();
  const droop = Math.sin(frame * 0.08) * 0.04;
  return (
    <G pos={pos}>
      <Box s={[2.1, 0.12, 1.15]} pos={[0, 1.18, 0]} c="#a16207" />
      {[-0.88, 0.88].map((x) =>
        [-0.44, 0.44].map((z) => <Box key={`${x}_${z}`} s={[0.11, 1.14, 0.11]} pos={[x, 0.58, z]} c="#713f12" />),
      )}
      {/* Mangkuk es batu mencair */}
      <Cyl rt={0.36} rb={0.24} h={0.22} pos={[-0.52, 1.35, 0.08]} c="#f8fafc" />
      <Cyl rt={0.32} rb={0.32} h={0.04} pos={[-0.52, 1.44, 0.08]} c="#38bdf8" />
      <Box s={[0.12, 0.08, 0.12]} pos={[-0.52, 1.48, 0.08]} rot={[0.1, 0.4, 0.1]} c="#e0f2fe" />
      {/* Telenan + sayur sawi/bayam lemas terkulai */}
      <Box s={[0.92, 0.06, 0.58]} pos={[0.38, 1.27, 0.05]} c="#d97706" />
      <Cap r={0.09} len={0.48} pos={[0.26, 1.35, 0.1]} rot={[0.2, 0.15, 1.48 + droop]} c="#84a93c" />
      <Cap r={0.085} len={0.46} pos={[0.5, 1.34, 0.16]} rot={[0.35, -0.25, 1.56 + droop]} c="#657b32" />
      <Cap r={0.075} len={0.38} pos={[0.38, 1.33, -0.08]} rot={[-0.2, 0.4, 1.52]} c="#a38b2c" />
    </G>
  );
};

/** Dompet kosong terbuka + ngengat terbang keluar (S04). */
export const WalletAndMoth = ({pos = [0, 1.6, 1.5], progress = 0.5}: {pos?: V3; progress?: number}) => {
  const frame = useCurrentFrame();
  const openAng = interpolate(progress, [0, 0.35], [0.15, 1.25], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const fly = interpolate(progress, [0.22, 1], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const wingFlap = Math.sin(frame * 1.45) * 0.75;

  return (
    <G pos={pos}>
      {/* Dompet kulit terbuka kosong */}
      <G rot={[0.35, 0, 0]}>
        <G rot={[0, openAng * 0.5, 0]}>
          <Box s={[0.62, 0.48, 0.06]} pos={[-0.31, 0, 0]} c="#78350f" />
          <Box s={[0.52, 0.36, 0.02]} pos={[-0.31, 0, 0.04]} c="#451a03" />
        </G>
        <G rot={[0, -openAng * 0.5, 0]}>
          <Box s={[0.62, 0.48, 0.06]} pos={[0.31, 0, 0]} c="#78350f" />
          <Box s={[0.52, 0.36, 0.02]} pos={[0.31, 0, 0.04]} c="#451a03" />
        </G>
      </G>

      {/* Ngengat terbang keluar berputar */}
      {fly > 0.01 ? (
        <G
          pos={[
            Math.sin(fly * 7.5) * (0.25 + fly * 0.65),
            0.12 + fly * 1.55,
            0.15 + fly * 0.75,
          ]}
          rot={[0.2, Math.cos(fly * 7.5) * 0.5, 0]}
        >
          <Cap r={0.045} len={0.14} rot={[Math.PI / 2, 0, 0]} c="#a8a29e" />
          <G rot={[0, 0, wingFlap]}>
            <Box s={[0.22, 0.02, 0.16]} pos={[-0.12, 0.02, 0]} c="#e7e5e4" />
          </G>
          <G rot={[0, 0, -wingFlap]}>
            <Box s={[0.22, 0.02, 0.16]} pos={[0.12, 0.02, 0]} c="#e7e5e4" />
          </G>
        </G>
      ) : null}
    </G>
  );
};

// ==================== LATAR 3 & 4: JALAN KAMPUNG & POS RONDA (S05-S08) ====================
export const VillageRoadSet = () => (
  <G>
    {/* Jalan tanah/paving kampung */}
    <Box s={[36, 0.08, 4.6]} pos={[0, 0.02, 0.3]} c="#b49a78" />
    <Box s={[36, 0.1, 0.35]} pos={[0, 0.04, -2.1]} c="#78716c" />
    {/* Rumah-rumah kampung latar jauh */}
    {[
      [-7.5, '#fef08a', '#dc2626'],
      [-2.8, '#bae6fd', '#b45309'],
      [6.2, '#bbf7d0', '#9a3412'],
    ].map(([x, wall, roof], idx) => (
      <G key={idx} pos={[x as number, 0, -7.8]}>
        <Box s={[3.2, 2.5, 2.6]} pos={[0, 1.25, 0]} c={wall as string} />
        <Cone r={2.5} h={1.45} seg={4} pos={[0, 3.2, 0]} rot={[0, Math.PI / 4, 0]} c={roof as string} />
      </G>
    ))}
    <Tree pos={[-5.2, 0, -4.6]} scale={1.1} />
    <Tree pos={[4.4, 0, -4.8]} scale={1.0} />
    <BuntingFlags from={[-6, 5.25, -2.2]} to={[6, 5.25, -2.2]} count={12} />
  </G>
);

export const PosRondaSet = ({showPrize = true}: {showPrize?: boolean}) => (
  <G>
    <VillageRoadSet />
    {/* Bangunan Pos Ronda kayu di kiri */}
    <G pos={[-2.1, 0, -2.8]}>
      <Box s={[2.8, 0.35, 2.3]} pos={[0, 0.45, 0]} c="#92400e" />
      {[-1.25, 1.25].map((x) =>
        [-0.95, 0.95].map((z) => <Box key={`${x}_${z}`} s={[0.16, 3.1, 0.16]} pos={[x, 1.6, z]} c="#78350f" />),
      )}
      <Cone r={2.35} h={1.35} seg={4} pos={[0, 3.8, 0]} rot={[0, Math.PI / 4, 0]} c="#b45309" />
      <Label text="POS RONDA RT 05" w={2.1} h={0.42} bg="#78350f" fg="#fef08a" border="#fef08a" pos={[0, 2.95, 1.04]} />
      {/* Kentongan bambu */}
      <Cyl rt={0.11} rb={0.11} h={0.68} pos={[1.18, 2.05, 0.95]} c="#d97706" />
    </G>

    {/* Spanduk Lomba Perahu 17-an tinggi + Panggung Hadiah Kulkas di kanan */}
    <G pos={[1.45, 0, -2.5]}>
      <Cyl rt={0.07} rb={0.07} h={4.8} pos={[-1.95, 2.4, 0]} c="#78350f" />
      <Cyl rt={0.07} rb={0.07} h={4.8} pos={[1.95, 2.4, 0]} c="#78350f" />
      <Box s={[4.05, 1.35, 0.08]} pos={[0, 4.05, 0]} c="#dc2626" />
      <Label
        text={'LOMBA PERAHU 17-AN\nJUARA 1: KULKAS BARU!'}
        w={3.85}
        h={1.18}
        bg="#fef08a"
        fg="#b91c1c"
        border="#dc2626"
        pos={[0, 4.05, 0.055]}
      />
      {showPrize ? (
        <G pos={[0, 0, 0.15]}>
          <Box s={[2.4, 0.42, 1.7]} pos={[0, 0.22, 0]} c="#b91c1c" />
          <Label text="JUARA 1" w={1.4} h={0.32} bg="#facc15" fg="#111111" pos={[0, 0.23, 0.87]} />
          <Fridge pos={[0, 0.43, 0]} color="#f8fafc" ribbon />
        </G>
      ) : null}
    </G>
  </G>
);

// ==================== PROPERTI GALON, GEROBAK, & PERAHU GALON ====================
export const Galon = ({
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  scale = 1,
  waterFill = 0,
}: {
  pos?: V3;
  rot?: V3;
  scale?: number;
  /** 0 = galon kosong enteng biru muda, 1 = terisi air penuh biru tua berat */
  waterFill?: number;
}) => {
  const emptyCol = '#7dd3fc';
  const fullCol = '#1d4ed8';
  const col = waterFill > 0.5 ? fullCol : emptyCol;
  return (
    <G pos={pos} rot={rot} scale={[scale, scale, scale]}>
      <Cyl rt={0.26} rb={0.26} h={0.58} pos={[0, 0.3, 0]} c={col} rough={0.22} metal={0.08} />
      {waterFill > 0.05 && waterFill <= 0.5 ? (
        <Cyl rt={0.265} rb={0.265} h={0.56 * waterFill * 2} pos={[0, 0.04 + 0.28 * waterFill, 0]} c={fullCol} />
      ) : null}
      <Torus r={0.255} tube={0.022} pos={[0, 0.22, 0]} rot={[Math.PI / 2, 0, 0]} c="#0284c7" />
      <Torus r={0.255} tube={0.022} pos={[0, 0.4, 0]} rot={[Math.PI / 2, 0, 0]} c="#0284c7" />
      <Cyl rt={0.09} rb={0.14} h={0.14} pos={[0, 0.64, 0]} c="#38bdf8" />
      <Cyl rt={0.095} rb={0.095} h={0.07} pos={[0, 0.73, 0]} c="#1e40af" />
    </G>
  );
};

/** Gerobak galon Ujang penuh tumpukan galon biru (S08). */
export const GalonCart = ({pos = [0, 0, 0], rot = [0, 0, 0]}: {pos?: V3; rot?: V3}) => {
  const slots: V3[] = [
    [-0.55, 0.56, -0.32], [0, 0.56, -0.32], [0.55, 0.56, -0.32],
    [-0.55, 0.56, 0.32], [0, 0.56, 0.32], [0.55, 0.56, 0.32],
    [-0.28, 1.3, -0.28], [0.28, 1.3, -0.28],
    [-0.28, 1.3, 0.28], [0.28, 1.3, 0.28],
    [0, 2.04, 0],
  ];
  return (
    <G pos={pos} rot={rot}>
      <Box s={[1.95, 0.14, 1.32]} pos={[0, 0.5, 0]} c="#92400e" />
      <Box s={[1.95, 0.42, 0.08]} pos={[0, 0.76, -0.64]} c="#78350f" />
      <Box s={[1.95, 0.42, 0.08]} pos={[0, 0.76, 0.64]} c="#78350f" />
      <Box s={[0.08, 0.42, 1.32]} pos={[0.95, 0.76, 0]} c="#78350f" />
      {/* Gagang dorong */}
      <Cap r={0.045} len={0.85} pos={[-1.32, 0.85, -0.45]} rot={[0, 0, 1.25]} c="#78350f" />
      <Cap r={0.045} len={0.85} pos={[-1.32, 0.85, 0.45]} rot={[0, 0, 1.25]} c="#78350f" />
      {/* Roda gerobak */}
      {[-0.68, 0.68].map((z) => (
        <Cyl key={z} rt={0.38} rb={0.38} h={0.1} pos={[0.1, 0.38, z]} rot={[Math.PI / 2, 0, 0]} c="#1e293b" />
      ))}
      {slots.map((p, i) => (
        <Galon key={i} pos={p} scale={0.95} />
      ))}
    </G>
  );
};

/** Perahu galon rakitan Dadang (paling jelek sekampung, tapi ngambang!). */
export const DadangBoat = ({
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  buildProgress = 1,
  bottomWaterFill = 0,
}: {
  pos?: V3;
  rot?: V3;
  buildProgress?: number;
  bottomWaterFill?: number;
}) => {
  // 8 galon lapisan bawah (pemberat saat diisi air di S17) + 6 galon lapisan atas
  const bottomCoords: V3[] = [
    [-0.95, -0.22, -0.42], [-0.32, -0.22, -0.44], [0.32, -0.22, -0.41], [0.95, -0.22, -0.43],
    [-0.95, -0.22, 0.42], [-0.32, -0.22, 0.44], [0.32, -0.22, 0.41], [0.95, -0.22, 0.43],
  ];
  const topCoords: V3[] = [
    [-0.82, 0.28, -0.46], [0, 0.28, -0.48], [0.82, 0.28, -0.45],
    [-0.82, 0.28, 0.46], [0, 0.28, 0.48], [0.82, 0.28, 0.45],
  ];
  const totalGalons = bottomCoords.length + topCoords.length;
  const shown = Math.max(2, Math.round(buildProgress * totalGalons));

  return (
    <G pos={pos} rot={rot}>
      {bottomCoords.map((p, i) =>
        i < shown ? (
          <Galon
            key={`b_${i}`}
            pos={p}
            rot={[0, 0, Math.PI / 2 + (i % 2 ? 0.06 : -0.05)]}
            scale={0.92}
            waterFill={bottomWaterFill}
          />
        ) : null,
      )}
      {topCoords.map((p, i) =>
        bottomCoords.length + i < shown ? (
          <Galon
            key={`t_${i}`}
            pos={p}
            rot={[0.05, 0, Math.PI / 2 + (i % 2 ? -0.08 : 0.07)]}
            scale={0.88}
            waterFill={0}
          />
        ) : null,
      )}

      {/* Bambu & papan kayu miring ala kadarnya + tali rafia */}
      {buildProgress > 0.35 ? (
        <G>
          <Cyl rt={0.05} rb={0.05} h={2.7} pos={[0, 0.52, -0.48]} rot={[0, 0, Math.PI / 2]} c="#a16207" />
          <Cyl rt={0.05} rb={0.05} h={2.7} pos={[0, 0.52, 0.48]} rot={[0, 0, Math.PI / 2]} c="#a16207" />
          {/* Lantai papan kayu agak miring khas rakitan Dadang */}
          <Box s={[2.25, 0.09, 1.05]} pos={[0, 0.56, 0]} rot={[0.02, 0.02, -0.02]} c="#b45309" />
          {/* Tali ikatan hitam/kuning */}
          {[-0.85, 0, 0.85].map((x) => (
            <Box key={x} s={[0.09, 0.72, 1.24]} pos={[x, 0.24, 0]} c="#facc15" />
          ))}
        </G>
      ) : null}
    </G>
  );
};

/** Perahu Galon Dua Tingkat + Kursi Raja Merah milik Juragan Bon (S13, S21, S22). */
export const SultanBoat = ({pos = [0, 0, 0], rot = [0, 0, 0]}: {pos?: V3; rot?: V3}) => (
  <G pos={pos} rot={rot}>
    {/* Tingkat 1 galon */}
    {[-1.1, -0.38, 0.38, 1.1].map((x) =>
      [-0.5, 0.5].map((z) => (
        <Galon key={`s1_${x}_${z}`} pos={[x, 0.05, z]} rot={[0, 0, Math.PI / 2]} scale={0.95} />
      )),
    )}
    <Box s={[2.9, 0.12, 1.45]} pos={[0, 0.42, 0]} c="#78350f" />

    {/* Tingkat 2 galon menumpuk tinggi + tiang emas */}
    {[-0.9, 0, 0.9].map((x) =>
      [-0.45, 0.45].map((z) => (
        <Galon key={`s2_${x}_${z}`} pos={[x, 0.82, z]} rot={[0, 0, Math.PI / 2]} scale={0.9} />
      )),
    )}
    {[-1.15, 1.15].map((x) =>
      [-0.55, 0.55].map((z) => (
        <Cyl key={`pil_${x}_${z}`} rt={0.06} rb={0.06} h={1.45} pos={[x, 1.15, z]} c="#eab308" metal={0.45} rough={0.25} />
      )),
    )}
    {/* Dek atas karpet merah */}
    <Box s={[2.6, 0.14, 1.38]} pos={[0, 1.85, 0]} c="#eab308" />
    <Box s={[2.35, 0.05, 1.18]} pos={[0, 1.94, 0]} c="#dc2626" />

    {/* Kursi Raja (Royal Throne) merah-emas paling atas! */}
    <G pos={[0, 1.96, -0.05]}>
      <Box s={[0.98, 0.46, 0.86]} pos={[0, 0.24, 0]} c="#b91c1c" />
      <Box s={[1.06, 1.42, 0.16]} pos={[0, 0.92, -0.36]} c="#991b1b" />
      <Box s={[1.14, 1.5, 0.1]} pos={[0, 0.94, -0.4]} c="#eab308" />
      <Box s={[0.16, 0.65, 0.88]} pos={[-0.5, 0.48, 0]} c="#eab308" />
      <Box s={[0.16, 0.65, 0.88]} pos={[0.5, 0.48, 0]} c="#eab308" />
      <Ball r={0.14} pos={[-0.52, 1.72, -0.38]} c="#facc15" />
      <Ball r={0.14} pos={[0, 1.82, -0.38]} c="#facc15" />
      <Ball r={0.14} pos={[0.52, 1.72, -0.38]} c="#facc15" />
    </G>
  </G>
);

// ==================== LATAR 5: SUNGAI & ARENA LOMBA (S10, S13-S22) ====================
export const RiverSet = ({
  mode = 'noon',
  cutaway = false,
  raceArena = false,
}: {
  mode?: DayMode;
  cutaway?: boolean;
  raceArena?: boolean;
}) => {
  const frame = useCurrentFrame();
  const isNight = mode === 'night';
  const waterTop = isNight ? '#0c4a6e' : '#0284c7';
  const waterDeep = isNight ? '#082f49' : '#0369a1';
  const bankCol = isNight ? '#1e3a29' : '#4d7c0f';

  return (
    <G>
      {/* Tebing rumput seberang sungai */}
      <Box s={[42, 1.6, 12]} pos={[0, 0.55, -9.2]} c={bankCol} />
      <Box s={[42, 0.9, 1.4]} pos={[0, 0.1, -3.5]} c={isNight ? '#3f2e21' : '#78553a'} />

      {/* Tebing pinggir dekat kalau tidak sedang potongan samping */}
      {!cutaway ? (
        <Box s={[42, 1.1, 5]} pos={[0, -0.25, 6.2]} c={bankCol} />
      ) : (
        /* Potongan samping akuarium sungai (S19 & S20): dasar sungai & air bawah terlihat jelas! */
        <G>
          <Box s={[28, 0.4, 10]} pos={[0, -2.55, -1]} c="#57534e" />
          <Box s={[28, 2.35, 6.8]} pos={[0, -1.2, -0.2]} c={waterDeep} opacity={0.42} castShadow={false} />
        </G>
      )}

      {/* Permukaan air sungai (non-coplanar ripple lines di y = 0.03) */}
      <Box s={[42, 0.08, cutaway ? 6.8 : 9.8]} pos={[0, -0.04, cutaway ? -0.2 : 0.9]} c={waterTop} opacity={cutaway ? 0.72 : 0.94} />
      {[-5, -1.8, 1.5, 4.6].map((x, i) => {
        const drift = Math.sin(frame * 0.08 + i * 1.7) * 0.35;
        return (
          <Box
            key={i}
            s={[1.8, 0.015, 0.12]}
            pos={[x + drift, 0.03, -1.2 + (i % 2) * 1.8]}
            c="#bae6fd"
            opacity={0.65}
            castShadow={false}
          />
        );
      })}

      {/* Pohon & semak pinggir sungai */}
      <Tree pos={[-5.4, 1.2, -5.2]} scale={1.05} night={isNight} />
      <Tree pos={[5.2, 1.2, -5.4]} scale={1.15} night={isNight} />
      <Bush pos={[-2.4, 1.1, -4.1]} scale={0.95} night={isNight} />
      <Bush pos={[2.7, 1.1, -4.1]} scale={1.0} night={isNight} />

      {/* Dekorasi Arena Lomba 17 Agustusan (S21 & S22) */}
      {raceArena ? (
        <G>
          <Cyl rt={0.11} rb={0.11} h={6.4} pos={[-4.6, 2.9, -2.6]} c="#dc2626" />
          <Cyl rt={0.11} rb={0.11} h={6.4} pos={[4.6, 2.9, -2.6]} c="#dc2626" />
          <Box s={[9.5, 1.05, 0.12]} pos={[0, 5.55, -2.6]} c="#ef4444" />
          <Label
            text="START — LOMBA PERAHU 17-AN"
            w={8.8}
            h={0.82}
            bg="#fef08a"
            fg="#b91c1c"
            border="#b91c1c"
            pos={[0, 5.55, -2.51]}
          />
          <BuntingFlags from={[-6.5, 4.75, -3.5]} to={[6.5, 4.75, -3.5]} count={16} />
        </G>
      ) : null}
    </G>
  );
};

/** Muncratan air sungai (BYUR! S14, S15, S22). */
export const WaterSplash = ({pos = [0, 0, 0], progress = 0}: {pos?: V3; progress: number}) => {
  if (progress <= 0 || progress >= 1) return null;
  const ringR = 0.35 + progress * 2.1;
  return (
    <G pos={pos}>
      <Torus
        r={ringR}
        tube={Math.max(0.02, 0.11 * (1 - progress))}
        pos={[0, 0.06, 0]}
        rot={[Math.PI / 2, 0, 0]}
        c="#e0f2fe"
        castShadow={false}
      />
      {Array.from({length: 10}, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        const rad = 0.25 + progress * 1.85;
        const h = Math.sin(progress * Math.PI) * (1.5 + (i % 3) * 0.45);
        return (
          <Ball
            key={i}
            r={Math.max(0.05, 0.18 * (1 - progress * 0.7))}
            pos={[Math.cos(a) * rad, Math.max(0.05, h), Math.sin(a) * rad * 0.6]}
            c="#bae6fd"
            castShadow={false}
          />
        );
      })}
    </G>
  );
};

/** Panah pemberat bawah air & gaya pemulih (S19 & S20). */
export const BallastArrows = ({pos = [0, 0, 0], showLabels = false}: {pos?: V3; showLabels?: boolean}) => (
  <G pos={pos}>
    {/* Panah merah/kuning turun di tengah: BERAT AIR DI BAWAH */}
    <G pos={[0, -0.85, 0.85]}>
      <Box s={[0.18, 0.75, 0.08]} pos={[0, 0.22, 0]} c="#facc15" glow={0.35} castShadow={false} />
      <Cone r={0.28} h={0.42} seg={4} pos={[0, -0.28, 0]} rot={[Math.PI, Math.PI / 4, 0]} c="#ef4444" glow={0.35} castShadow={false} />
      {showLabels ? (
        <Label text="BERAT DI BAWAH" w={2.1} h={0.42} bg="#fef08a" fg="#991b1b" border="#991b1b" pos={[0, -0.76, 0.06]} />
      ) : null}
    </G>
    {/* Dua panah hijau dorong tegak di kiri & kanan */}
    {[-1.35, 1.35].map((x) => (
      <G key={x} pos={[x, -0.2, 0.85]} rot={[0, 0, x < 0 ? -0.25 : 0.25]}>
        <Box s={[0.14, 0.68, 0.08]} pos={[0, -0.15, 0]} c="#22c55e" glow={0.35} castShadow={false} />
        <Cone r={0.24} h={0.36} seg={4} pos={[0, 0.32, 0]} rot={[0, Math.PI / 4, 0]} c="#22c55e" glow={0.35} castShadow={false} />
      </G>
    ))}
    {showLabels ? (
      <Label text="DORONG TEGAK!" w={2.2} h={0.42} bg="#dcfce7" fg="#14532d" border="#16a34a" pos={[0, 0.68, 0.92]} />
    ) : null}
  </G>
);

/** Ikan Lele berkumis panjang (S22: Juragan Bon nyium ikan lele!). */
export const Catfish = ({pos = [0, 0, 0], rot = [0, 0, 0], scale = 1}: {pos?: V3; rot?: V3; scale?: number}) => {
  const frame = useCurrentFrame();
  const tailWag = Math.sin(frame * 0.45) * 0.35;
  return (
    <G pos={pos} rot={rot} scale={[scale, scale, scale]}>
      {/* Badan lele licin abu-hitam */}
      <Cap r={0.22} len={0.62} rot={[0, 0, Math.PI / 2]} c="#334155" rough={0.25} />
      {/* Kepala pipih lebar + bibir */}
      <Ball r={0.24} pos={[-0.36, 0.02, 0]} scale={[1.1, 0.82, 1.15]} c="#1e293b" rough={0.25} />
      <Torus r={0.09} tube={0.032} pos={[-0.58, 0.0, 0]} rot={[0, Math.PI / 2, 0]} c="#f472b6" />
      {/* Mata melotot lucu */}
      {[-1, 1].map((s) => (
        <G key={s} pos={[-0.42, 0.13, s * 0.18]}>
          <Ball r={0.065} c="#ffffff" />
          <Ball r={0.032} pos={[-0.04, 0, s * 0.03]} c="#09090b" />
        </G>
      ))}
      {/* 4 Kumis lele melengkung */}
      {[-1, 1].map((s) => (
        <G key={`w_${s}`}>
          <Cap r={0.018} len={0.42} pos={[-0.56, 0.04, s * 0.28]} rot={[s * 0.8, 0, 0.35]} c="#0f172a" />
          <Cap r={0.015} len={0.34} pos={[-0.54, -0.06, s * 0.24]} rot={[s * 0.65, 0, -0.35]} c="#0f172a" />
        </G>
      ))}
      {/* Ekor bergoyang */}
      <G pos={[0.42, 0, 0]} rot={[0, tailWag, 0]}>
        <Box s={[0.34, 0.32, 0.05]} pos={[0.14, 0, 0]} c="#475569" />
      </G>
    </G>
  );
};

// ==================== LATAR 6 & 7: PAGAR NGINTIP (S11) & RUMAH JURAGAN (S12) ====================
export const FenceSet = () => (
  <G>
    <Tree pos={[-3.8, 0, -5.2]} scale={1.1} />
    <Tree pos={[3.9, 0, -5.0]} scale={1.05} />
    {/* Deretan pagar papan kayu di depan tokoh yang mengintip */}
    <G pos={[0, 0, 0.8]}>
      <Box s={[9.5, 0.14, 0.1]} pos={[0, 0.55, -0.04]} c="#78350f" />
      <Box s={[9.5, 0.14, 0.1]} pos={[0, 1.45, -0.04]} c="#78350f" />
      {Array.from({length: 19}, (_, i) => (
        <Box key={i} s={[0.36, 1.88, 0.08]} pos={[-4.5 + i * 0.5, 0.94, 0.04]} c={i % 2 === 0 ? '#b45309' : '#92400e'} />
      ))}
    </G>
    <Bush pos={[-2.6, 0, 1.2]} scale={0.9} />
    <Bush pos={[2.7, 0, 1.2]} scale={0.95} />
  </G>
);

export const JuraganHouseSet = () => (
  <G>
    {/* Lantai marmer mewah & dinding ungu-emas */}
    <Box s={[14, 0.12, 8]} pos={[0, 0.02, 0]} c="#f1f5f9" rough={0.2} />
    <Box s={[14, 5.4, 0.28]} pos={[0, 2.7, -3.4]} c="#ede9fe" />
    <Box s={[14, 0.28, 0.34]} pos={[0, 4.9, -3.35]} c="#eab308" />
    {[-5.2, 5.2].map((x) => (
      <Cyl key={x} rt={0.28} rb={0.32} h={5.0} pos={[x, 2.5, -2.9]} c="#fef08a" />
    ))}
    <Label
      text="KOLEKSI KULKAS JURAGAN BON"
      w={4.6}
      h={0.56}
      bg="#5b2a86"
      fg="#fef08a"
      border="#eab308"
      pos={[0, 4.15, -3.21]}
    />
  </G>
);
