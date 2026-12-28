// Babak 3 (Scene 17 - Scene 24): Sabotase selang air -> Pagi naik perahu -> Anteng pemberat bawah air -> Diagram -> Lomba mulai -> Juragan nyium lele -> Emak senyum kulkas baru -> Token habis TIT TIT TIT!
import {interpolate, useCurrentFrame} from 'remotion';
import {Cam} from '../components/Camera';
import {Ball, Cap, G} from '../components/parts';
import {
  BallastArrows,
  Catfish,
  DadangBoat,
  Fridge,
  KitchenSet,
  RiverSet,
  Stage,
  SultanBoat,
  WaterSplash,
} from '../components/sets';
import {Stickman} from '../components/Stickman';

type S = {d: number};

// S17: Begitu Dadang ketiduran, dia isi semua galon paling bawah pakai air. Biar tenggelam.
export const S17 = ({d}: S) => {
  const frame = useCurrentFrame();
  const fill = interpolate(frame, [d * 0.18, d * 0.85], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const sink = fill * 0.14;

  return (
    <>
      <Stage mode="night" showGround={false} />
      <pointLight position={[0, 2.5, 3.5]} intensity={10} distance={12} color="#93c5fd" />
      <RiverSet mode="night" />
      {/* Dadang ketiduran di pinggir sungai */}
      <Stickman
        character="dadang"
        expression="tidur"
        pose="sit"
        zzz
        tint="#dbeafe"
        pos={[-1.4, 0.55, -1.5]}
        scale={0.82}
        seed={19}
      />
      {/* Perahu Dadang galon bawah berubah biru tua terisi air */}
      <DadangBoat pos={[-0.35, 0.08 - sink, 0.2]} bottomWaterFill={fill} />
      {/* Juragan Bon mengendap bawa selang hijau (masuk utuh dalam frame 9:16) */}
      <Stickman
        character="juragan"
        expression="licik"
        pose="hose"
        flipX
        tint="#dbeafe"
        pos={[1.08, 0.05, 0.35]}
        scale={0.88}
        shadow={false}
        seed={20}
      />
      {/* Selang air hijau & kucuran air ke galon bawah */}
      <G>
        <Cap r={0.045} len={0.85} pos={[0.52, 0.82, 0.42]} rot={[0, 0, 1.15]} c="#22c55e" />
        <Cap r={0.04} len={0.55} pos={[0.08, 0.32, 0.42]} rot={[0, 0, 0.65]} c="#38bdf8" glow={0.45} />
      </G>
      <Cam d={d} from={[-0.35, 1.45, 10.4]} to={[0.05, 1.32, 9.8]} look={[0.0, 0.95, 0.1]} />
    </>
  );
};

// S18: Paginya, Dadang naik perahu tanpa curiga. (Matahari terbit, Dadang menguap lalu naik; kamera naik pelan)
export const S18 = ({d}: S) => {
  const frame = useCurrentFrame();
  const sunY = interpolate(frame, [0, d], [2.8, 4.8]);
  const yawnPhase = frame < d * 0.45;
  return (
    <>
      <Stage mode="morning" showGround={false} />
      <Ball r={0.85} pos={[2.2, sunY, -11]} c="#fde047" glow={1.6} castShadow={false} />
      <RiverSet mode="morning" />
      <DadangBoat pos={[0, -0.14, 0]} bottomWaterFill={1} />
      <Stickman
        character="dadang"
        expression="senang"
        pose={yawnPhase ? 'yawn' : 'proud'}
        pos={[0, 0.44, 0]}
        scale={0.94}
        shadow={false}
        seed={21}
      />
      <Cam d={d} from={[0, 1.45, 9.6]} to={[0, 2.45, 9.2]} look={[0, 1.75, 0]} />
    </>
  );
};

// S19: Perahunya turun sedikit, tapi gak tenggelam. Dan anehnya, gak goyang lagi. (potongan samping bawah air)
export const S19 = ({d}: S) => {
  const frame = useCurrentFrame();
  // Disenggol ombak di awal lalu langsung tegak stabil berkat pemberat air di bawah!
  const tWave = Math.max(0, (frame - d * 0.14) / 30);
  const dampedRoll = frame < d * 0.14 ? 0 : 0.34 * Math.exp(-tWave * 2.8) * Math.cos(tWave * 7.5);

  return (
    <>
      <Stage mode="morning" showGround={false} />
      <RiverSet mode="morning" cutaway />
      <G pos={[0, -0.16, 0]} rot={[0, 0, dampedRoll]}>
        <DadangBoat bottomWaterFill={1} />
        <Stickman
          character="dadang"
          expression={frame < d * 0.38 ? 'kaget' : 'senang'}
          pose="proud"
          pos={[0, 0.58, 0]}
          scale={0.9}
          shadow={false}
          seed={22}
        />
      </G>
      {frame > d * 0.32 ? <BallastArrows pos={[0, -0.12, 0]} /> : null}
      <Cam d={d} from={[0, 1.05, 10.6]} to={[0, 0.9, 9.8]} look={[0, 0.65, 0]} />
    </>
  );
};

// S20: Ternyata, bagian bawah yang berat bikin perahu susah kebalik. (Diagram sederhana: berat di bawah, panah tegak)
export const S20 = ({d}: S) => (
  <>
    <Stage mode="morning" showGround={false} />
    <RiverSet mode="morning" cutaway />
    <G pos={[0, -0.16, 0]}>
      <DadangBoat bottomWaterFill={1} />
      <Stickman
        character="dadang"
        expression="senang"
        pose="point"
        pos={[0, 0.58, 0]}
        scale={0.88}
        shadow={false}
        seed={23}
      />
    </G>
    <BallastArrows pos={[0, -0.12, 0]} showLabels />
    <Cam d={d} from={[0, 0.85, 9.8]} look={[0, 0.55, 0]} sway={0} />
  </>
);

// S21: Lomba dimulai. Juragan Bon langsung duduk di kursi raja, paling atas. (peluit, warga sorak, perahu Juragan goyang)
export const S21 = ({d}: S) => {
  const frame = useCurrentFrame();
  const juraganWobble = Math.sin(frame * 0.36) * 0.22;
  return (
    <>
      <Stage mode="noon" showGround={false} />
      <RiverSet mode="noon" raceArena />
      {/* Warga bersorak di pinggir sungai */}
      <Stickman character="warga1" expression="senang" pose="cheer" talking pos={[-2.1, 1.25, -4.4]} scale={0.72} seed={24} />
      <Stickman character="ujang" expression="senang" pose="cheer" talking pos={[0, 1.25, -4.5]} scale={0.74} seed={25} />
      <Stickman character="warga2" expression="senang" pose="cheer" talking pos={[2.1, 1.25, -4.4]} scale={0.72} seed={26} />

      {/* Dadang stabil di kiri */}
      <G pos={[-1.45, -0.14, 0.35]}>
        <DadangBoat bottomWaterFill={1} />
        <Stickman character="dadang" expression="senang" pose="row" pos={[0, 0.58, 0]} scale={0.78} shadow={false} seed={27} />
      </G>

      {/* Juragan Bon tinggi bergoyang hebat di kursi raja kanan */}
      <G pos={[0.95, 0.04, 0.1]} rot={[0, -0.1, juraganWobble]}>
        <SultanBoat />
        <Stickman
          character="juragan"
          expression="licik"
          pose="king"
          pos={[0, 2.15, 0.08]}
          scale={0.82}
          shadow={false}
          seed={28}
        />
      </G>
      <Cam
        d={d}
        from={[0, 2.85, 13.6]}
        to={[0.7, 2.95, 10.2]}
        look={[0, 2.15, -0.4]}
        lookTo={[0.85, 2.55, 0.1]}
      />
    </>
  );
};

// S22: Belum lima meter, dia sudah nyium ikan lele. (slow motion: perahu tinggi terbalik, Juragan nyemplung, lele muncul)
export const S22 = ({d}: S) => {
  const frame = useCurrentFrame();
  const p = frame / Math.max(1, d - 1);
  const boatRoll = interpolate(p, [0, 0.55, 1], [0.45, 1.95, 2.65]);
  const juraganX = interpolate(p, [0, 0.45, 0.72, 1], [-0.4, -1.35, -1.65, -1.6]);
  const juraganY = interpolate(p, [0, 0.45, 0.72, 1], [1.85, 0.1, -0.55, -0.6]);
  const juraganRot = interpolate(p, [0, 0.55, 1], [0.4, 1.35, 1.42]);
  const leleX = interpolate(p, [0.3, 0.65, 1], [2.1, 1.05, 0.92], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const splashProg = interpolate(p, [0.28, 0.75], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  return (
    <>
      <Stage mode="noon" showGround={false} />
      <RiverSet mode="noon" cutaway raceArena />
      <SultanBoat pos={[-0.65, 0.35, -0.35]} rot={[0.1, 0, boatRoll]} />
      <WaterSplash pos={[-0.1, 0.05, 0.2]} progress={splashProg} />

      {/* Juragan Bon nyemplung miring di bawah air tepat berhadapan nyium bibir ikan lele! */}
      <Stickman
        character="juragan"
        expression="kaget"
        pose="flail"
        wet
        pos={[juraganX, juraganY, 0.35]}
        rot={[0, 0, -juraganRot]}
        scale={0.84}
        shadow={false}
        seed={29}
      />
      {p > 0.28 ? <Catfish pos={[leleX, -0.82, 0.4]} scale={1.32} /> : null}
      {p > 0.45
        ? [0, 1, 2, 3].map((i) => (
            <Ball
              key={i}
              r={0.07 + (i % 2) * 0.03}
              pos={[0.25 + (i - 1.5) * 0.22, -0.55 + ((p * 2.2 + i * 0.2) % 0.7), 0.55]}
              c="#e0f2fe"
              castShadow={false}
            />
          ))
        : null}
      <Cam
        d={d}
        from={[0.1, 2.2, 11.4]}
        to={[0.0, 0.45, 9.2]}
        look={[0, 1.4, 0]}
        lookTo={[0.0, -0.35, 0.3]}
      />
    </>
  );
};

// S23: Dadang menang. Kulkasnya diantar sampai rumah. Emak senyum, pertama kalinya minggu ini.
export const S23 = ({d}: S) => (
  <>
    <Stage mode="noon" showGround={false} />
    <KitchenSet />
    <Fridge pos={[0.05, 0, -1.95]} color="#f8fafc" ribbon />
    <Stickman character="emak" expression="senang" pose="hug" pos={[-0.78, 0, -0.65]} scale={0.95} seed={30} />
    <Stickman character="dadang" expression="senang" pose="proud" flipX pos={[0.88, 0, -0.65]} scale={0.93} seed={31} />
    <Cam
      d={d}
      from={[0.1, 2.2, 9.8]}
      to={[0.0, 2.12, 8.2]}
      look={[0.05, 1.85, -1.1]}
      lookTo={[0.0, 1.92, -0.8]}
    />
  </>
);

// S24: Pas dicolok, listriknya mati. Token habis. (Layar gelap, hanya mata Dadang dan Emak; meteran bunyi)
export const S24 = ({d}: S) => {
  const frame = useCurrentFrame();
  const blackout = frame >= Math.round(d * 0.2);

  return (
    <>
      <Stage mode={blackout ? 'blackout' : 'noon'} showGround={false} />
      <KitchenSet blackout={blackout} />
      {/* Kulkas di belakang z=-1.95 agar 4 mata putih Emak & Dadang di z=-0.65 100% menyala utuh tanpa terhalang! */}
      <Fridge pos={[0.05, 0, -1.95]} color="#f8fafc" ribbon blackout={blackout} />
      <Stickman
        character="emak"
        expression={blackout ? 'datar' : 'senang'}
        pose="idle"
        blackout={blackout}
        pos={[-0.72, 0, -0.65]}
        scale={0.98}
        seed={32}
      />
      <Stickman
        character="dadang"
        expression={blackout ? 'datar' : 'senang'}
        pose="point"
        blackout={blackout}
        pos={[0.68, 0, -0.65]}
        scale={0.96}
        seed={33}
      />
      <Cam d={d} from={[0.15, 2.25, 8.6]} look={[0.15, 2.05, -1.2]} sway={0} />
    </>
  );
};
