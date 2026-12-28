// Babak 2 (Scene 09 - Scene 16): Rakit 3 hari 3 malam -> Ngambang miring -> Juragan ngintip -> 3 Kulkas -> Perahu Sultan -> Latihan kebalik 2x -> Juragan teropong!
import {interpolate, interpolateColors, useCurrentFrame} from 'remotion';
import {Cam} from '../components/Camera';
import {Ball, Box, Cyl, G} from '../components/parts';
import {
  Bush,
  DadangBoat,
  FenceSet,
  Fridge,
  Galon,
  JuraganHouseSet,
  RiverSet,
  Stage,
  SultanBoat,
  Tree,
  WaterSplash,
} from '../components/sets';
import {Stickman} from '../components/Stickman';

type S = {d: number};

// S09: Tiga hari tiga malam, dia ikat galon satu per satu. (rakit tersusun, langit siang-malam, orbit pelan)
export const S09 = ({d}: S) => {
  const frame = useCurrentFrame();
  const p = frame / Math.max(1, d - 1);
  // Siklus langit 3 hari 3 malam (pastikan di p~0.68 hangat senja/pagi terang)
  const sky = interpolateColors(
    p,
    [0, 0.18, 0.32, 0.5, 0.66, 0.82, 1],
    ['#38bdf8', '#fb923c', '#0f172a', '#38bdf8', '#f97316', '#0f172a', '#38bdf8'],
  );
  const ground = interpolateColors(
    p,
    [0, 0.32, 0.5, 0.82, 1],
    ['#4d7c0f', '#1e293b', '#4d7c0f', '#1e293b', '#4d7c0f'],
  );
  const orbitTotal = 0.62;
  // Hitung yaw eksak menghadap kamera orbit agar bidang 2D Dadang selalu penuh (tidak tipis miring)
  const ang = orbitTotal * p;
  const dx = -0.8 - 0;
  const dz = 10.2 - -0.1;
  const camX = 0 + dx * Math.cos(ang) + dz * Math.sin(ang);
  const camZ = -0.1 - dx * Math.sin(ang) + dz * Math.cos(ang);
  const faceCamYaw = Math.atan2(camX - 0, camZ - -0.75);

  return (
    <>
      <Stage skyOverride={sky} groundOverride={ground} />
      <Ball
        r={0.68}
        pos={[Math.cos(p * Math.PI * 5) * 3.2, 5.2 + Math.sin(p * Math.PI * 5) * 0.8, -9]}
        c="#fef08a"
        glow={1.4}
        castShadow={false}
      />
      <Tree pos={[-4.5, 0, -5.2]} scale={1.05} />
      <Tree pos={[4.4, 0, -5.0]} scale={1.0} />
      <Box s={[12, 1.3, 0.14]} pos={[0, 0.65, -4.4]} c="#92400e" />

      <DadangBoat pos={[0, 0.26, 0.25]} buildProgress={0.25 + 0.75 * p} />
      <Galon pos={[-1.85, 0, 0.8]} />
      <Galon pos={[1.85, 0, 0.6]} />
      <Stickman
        character="dadang"
        expression="senang"
        pose="work"
        pos={[0, 0, -0.75]}
        rot={[0, faceCamYaw, 0]}
        seed={11}
      />
      <Cam d={d} from={[-0.8, 2.55, 10.2]} to={[-0.8, 2.55, 10.2]} look={[0, 1.45, -0.1]} orbit={orbitTotal} />
    </>
  );
};

// S10: Jadilah perahu paling jelek sekampung. Tapi ngambang. (miring-miring di sungai, Dadang pose bangga, mundur wide)
export const S10 = ({d}: S) => {
  const frame = useCurrentFrame();
  const tilt = 0.11 + Math.sin(frame * 0.18) * 0.08;
  const bob = Math.sin(frame * 0.14) * 0.06;
  return (
    <>
      <Stage mode="noon" showGround={false} />
      <RiverSet mode="noon" />
      <G pos={[0, 0.06 + bob, 0]} rot={[0.03, 0.08, tilt]}>
        <DadangBoat buildProgress={1} />
        <Stickman character="dadang" expression="senang" pose="proud" pos={[0, 0.58, 0]} scale={0.92} shadow={false} seed={12} />
      </G>
      <Cam d={d} from={[0, 2.15, 7.6]} to={[0, 2.55, 11.4]} look={[0, 1.65, 0]} />
    </>
  );
};

// S11: Sayangnya, ada yang ngintip. Juragan Bon. (Kepala muncul dari balik pagar, zoom cepat)
export const S11 = ({d}: S) => {
  const frame = useCurrentFrame();
  const rise = interpolate(frame, [0, d * 0.35], [-0.55, 0.05], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <>
      <Stage mode="noon" />
      <FenceSet />
      <Stickman character="juragan" expression="licik" pose="sneak" pos={[0, rise, 0.15]} scale={1.04} seed={13} />
      <Cam d={d} from={[0, 2.35, 10.6]} to={[0, 2.25, 6.2]} look={[0, 2.12, 0.2]} />
    </>
  );
};

// S12: Juragan Bon sudah punya tiga kulkas. Dia cuma gak suka lihat orang lain menang. (geser lewati 3 kulkas)
export const S12 = ({d}: S) => (
  <>
    <Stage mode="noon" showGround={false} />
    <JuraganHouseSet />
    <Fridge pos={[-1.9, 0, -1.25]} color="#fef08a" />
    <Fridge pos={[-0.25, 0, -1.25]} color="#e2e8f0" />
    <Fridge pos={[1.4, 0, -1.25]} color="#fbcfe8" />
    <Stickman character="juragan" expression="licik" pose="proud" flipX pos={[2.65, 0, -0.55]} scale={0.98} seed={14} />
    <Cam
      d={d}
      from={[-1.4, 2.15, 9.8]}
      to={[1.35, 2.15, 9.8]}
      look={[-1.4, 1.78, -1.1]}
      lookTo={[1.45, 1.82, -0.95]}
    />
  </>
);

// S13: Jadi dia tiru perahu Dadang, dibikin dua tingkat, pakai kursi raja. (tilt dari bawah ke atas)
export const S13 = ({d}: S) => {
  const frame = useCurrentFrame();
  const sway = Math.sin(frame * 0.14) * 0.04;
  return (
    <>
      <Stage mode="noon" showGround={false} />
      <RiverSet mode="noon" />
      <G pos={[0, 0.04, 0]} rot={[0, 0.12, sway]}>
        <SultanBoat />
        <Stickman
          character="juragan"
          expression="licik"
          pose="king"
          pos={[0, 2.15, 0.08]}
          scale={0.9}
          shadow={false}
          seed={15}
        />
      </G>
      <Cam
        d={d}
        from={[0, 1.25, 11.4]}
        to={[0, 3.45, 10.8]}
        look={[0, 0.75, 0]}
        lookTo={[0, 3.25, 0]}
      />
    </>
  );
};

// S14: Malam sebelum lomba, Dadang latihan sendirian. Byur. Kebalik. (push-in lalu guncang)
export const S14 = ({d}: S) => {
  const frame = useCurrentFrame();
  const flipStart = d * 0.56;
  const flipEnd = d * 0.72;
  const capsized = frame >= flipStart;
  const roll = !capsized
    ? Math.sin(frame * 0.38) * 0.32
    : interpolate(frame, [flipStart, flipEnd], [0.35, Math.PI], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const splashProg = interpolate(frame, [flipStart, Math.min(d, flipStart + 24)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  // Dadang kecebur setengah badan di permukaan air sambil gelagapan
  const dadangY = !capsized
    ? 0.58
    : interpolate(frame, [flipStart, flipEnd], [0.58, -0.38], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <>
      <Stage mode="night" showGround={false} />
      <RiverSet mode="night" />
      <DadangBoat pos={[-0.25, capsized ? 0.18 : 0.05, 0]} rot={[0, 0.08, roll]} />
      <Stickman
        character="dadang"
        expression="kaget"
        pose={capsized ? 'flail' : 'row'}
        wet={capsized}
        tint="#dbeafe"
        pos={[capsized ? 0.88 : -0.25, dadangY, 0.38]}
        rot={[0, 0, capsized ? -0.32 : roll * 0.8]}
        scale={0.9}
        shadow={false}
        seed={16}
      />
      <WaterSplash pos={[0.35, 0.05, 0.3]} progress={splashProg} />
      <Cam
        d={d}
        from={[0, 2.35, 10.6]}
        to={[0, 1.95, 8.8]}
        look={[0, 1.25, 0]}
        shake={0.08}
        shakeFrom={Math.round(flipStart)}
      />
    </>
  );
};

// S15: Dia coba lagi. Kebalik lagi. (Dadang basah kuyup, terbalik kedua kali; diam, wide)
export const S15 = ({d}: S) => {
  const frame = useCurrentFrame();
  const flipStart = d * 0.34;
  const flipEnd = d * 0.5;
  const capsized = frame >= flipStart;
  const roll = !capsized
    ? Math.sin(frame * 0.45) * 0.35
    : interpolate(frame, [flipStart, flipEnd], [-0.35, -Math.PI], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const splashProg = interpolate(frame, [flipStart, Math.min(d, flipStart + 22)], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <>
      <Stage mode="night" showGround={false} />
      <RiverSet mode="night" />
      <DadangBoat pos={[-0.2, capsized ? 0.18 : 0.05, 0]} rot={[0, -0.06, roll]} />
      <Stickman
        character="dadang"
        expression="sedih"
        pose={capsized ? 'flail' : 'row'}
        wet
        tint="#cbd5e1"
        pos={[capsized ? 0.85 : -0.2, capsized ? -0.75 : 0.58, 0.35]}
        rot={[0, 0, capsized ? -0.35 : roll * 0.7]}
        scale={0.92}
        shadow={false}
        seed={17}
      />
      <WaterSplash pos={[0.35, 0.05, 0.3]} progress={splashProg} />
      <Cam d={d} from={[0, 2.55, 11.6]} look={[0, 1.15, 0]} sway={0} />
    </>
  );
};

// S16: Dari semak-semak, Juragan Bon ketawa. Tapi dia masih belum puas. (di semak bawa teropong, close-up)
export const S16 = ({d}: S) => {
  const frame = useCurrentFrame();
  const laughing = frame < d * 0.52;
  return (
    <>
      <Stage mode="night" showGround={false} />
      <RiverSet mode="night" />
      <Stickman
        character="juragan"
        expression="licik"
        pose="binocular"
        talking={laughing}
        tint="#dbeafe"
        pos={[0, -0.1, 1.45]}
        scale={1.02}
        shadow={false}
        seed={18}
      />
      {/* Teropong 3D di depan mata Juragan Bon */}
      <G pos={[0.04, 2.18, 1.72]}>
        <Cyl rt={0.11} rb={0.14} h={0.42} pos={[-0.16, 0, 0]} rot={[Math.PI / 2, 0, 0]} c="#1e293b" />
        <Cyl rt={0.11} rb={0.14} h={0.42} pos={[0.16, 0, 0]} rot={[Math.PI / 2, 0, 0]} c="#1e293b" />
        <Box s={[0.24, 0.07, 0.12]} c="#334155" />
      </G>
      {/* Semak-semak depan kiri & kanan */}
      <Bush pos={[-1.05, -0.15, 2.1]} scale={1.25} night />
      <Bush pos={[1.1, -0.15, 2.1]} scale={1.25} night />
      <Cam d={d} from={[0, 2.25, 7.6]} to={[0, 2.2, 6.6]} look={[0, 1.95, 1.45]} />
    </>
  );
};
