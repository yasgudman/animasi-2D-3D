// Babak 1 (Scene 01 - Scene 08): Teras santai -> Kulkas rusak -> Sayur layu & Emak ngomel -> Dompet ngengat -> Spanduk Pos Ronda -> Ujang Galon!
import {interpolate, useCurrentFrame} from 'remotion';
import {Cam} from '../components/Camera';
import {Ball, G} from '../components/parts';
import {
  Cloud,
  Fridge,
  Galon,
  GalonCart,
  KitchenSet,
  PosRondaSet,
  Stage,
  TerraceSet,
  VillageRoadSet,
  WalletAndMoth,
  WiltedVeggiesTable,
} from '../components/sets';
import {Stickman} from '../components/Stickman';

type S = {d: number};

// S01: Ini Dadang. Hidupnya tenang, sampai hari ini. (Dadang rebahan santai di teras, push-in pelan)
export const S01 = ({d}: S) => (
  <>
    <Stage mode="morning" />
    <Cloud pos={[-3.2, 6.2, -9]} scale={1.1} />
    <Cloud pos={[3.4, 6.6, -10]} scale={1.0} />
    <TerraceSet />
    <Stickman
      character="dadang"
      expression="senang"
      pose="rebahan"
      pos={[0.45, 0.85, -0.42]}
      rot={[0, 0, Math.PI / 2 - 0.14]}
      scale={0.84}
      shadow={false}
      seed={1}
    />
    <Cam d={d} from={[0, 2.35, 10.6]} to={[0, 2.08, 8.6]} look={[0, 1.55, -0.5]} />
  </>
);

// S02: Kulkas emaknya rusak. (Kulkas ngebul, Emak berdiri cemberut, cut ke close-up kulkas)
export const S02 = ({d}: S) => (
  <>
    <Stage mode="morning" showGround={false} />
    <KitchenSet />
    <Fridge pos={[0.68, 0, -1.25]} broken />
    <Stickman character="emak" expression="marah" pose="proud" pos={[-0.78, 0, -0.9]} scale={0.95} seed={2} />
    <Cam
      d={d}
      from={[0.12, 2.1, 8.4]}
      to={[0.2, 2.05, 7.6]}
      look={[0.08, 1.85, -1.05]}
      shake={0.04}
      shakeFrom={Math.round(d * 0.28)}
    />
  </>
);

// S03: Es batunya cair, sayurnya layu, emaknya ngomel dari subuh. (geser dari sayur ke Emak)
export const S03 = ({d}: S) => (
  <>
    <Stage mode="morning" showGround={false} />
    <KitchenSet />
    <Fridge pos={[1.55, 0, -1.65]} open />
    <WiltedVeggiesTable pos={[-0.85, 0, -0.65]} />
    <Stickman character="emak" expression="marah" pose="point" flipX talking pos={[0.52, 0, -0.55]} scale={0.96} seed={3} />
    <Stickman character="dadang" expression="sedih" pose="idle" pos={[-1.45, 0, 0.25]} scale={0.86} seed={4} />
    <Cam
      d={d}
      from={[-0.75, 1.95, 7.6]}
      to={[0.2, 2.12, 8.5]}
      look={[-0.75, 1.42, -0.65]}
      lookTo={[0.1, 1.85, -0.55]}
    />
  </>
);

// S04: Masalahnya, Dadang gak punya uang buat beli yang baru. (Dompet dibuka, ngengat terbang keluar, push-in)
export const S04 = ({d}: S) => {
  const frame = useCurrentFrame();
  return (
    <>
      <Stage mode="morning" showGround={false} />
      <KitchenSet />
      <Fridge pos={[1.65, 0, -1.9]} broken />
      <Stickman character="dadang" expression="sedih" pose="shrug" pos={[0, 0, -0.35]} scale={0.96} seed={5} />
      <WalletAndMoth pos={[0, 1.48, 0.75]} progress={frame / Math.max(1, d)} />
      <Cam d={d} from={[0, 2.15, 8.4]} to={[0, 1.85, 5.7]} look={[0, 1.65, 0.4]} />
    </>
  );
};

// S05: Terus dia lihat spanduk di pos ronda. (Dadang jalan lalu berhenti, mendongak; ikuti dari samping)
export const S05 = ({d}: S) => {
  const frame = useCurrentFrame();
  const walkEnd = d * 0.58;
  const x = interpolate(frame, [0, walkEnd], [-1.75, -0.35], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const walking = frame < walkEnd;
  return (
    <>
      <Stage mode="noon" />
      <Cloud pos={[-2.5, 6.8, -11]} scale={1.1} />
      <PosRondaSet showPrize={false} />
      <Stickman
        character="dadang"
        expression={walking ? 'datar' : 'kaget'}
        pose={walking ? 'idle' : 'lookUp'}
        walk={walking ? 0.36 : 0}
        pos={[x, 0, -0.25]}
        seed={6}
      />
      <Cam
        d={d}
        from={[-1.4, 2.25, 10.4]}
        to={[-0.05, 2.45, 9.8]}
        look={[-1.25, 1.9, -0.8]}
        lookTo={[0.55, 2.65, -1.6]}
      />
    </>
  );
};

// S06: Lomba perahu tujuh belasan. Juara satu dapat kulkas. (dari spanduk turun ke kulkas, mata berbinar)
export const S06 = ({d}: S) => {
  const frame = useCurrentFrame();
  return (
    <>
      <Stage mode="noon" />
      <PosRondaSet showPrize />
      <Stickman
        character="dadang"
        expression="senang"
        starEyes={frame > d * 0.35}
        pose="cheer"
        pos={[-0.75, 0, -0.55]}
        seed={7}
      />
      <Cam
        d={d}
        from={[0.65, 3.85, 9.8]}
        to={[0.45, 2.2, 8.9]}
        look={[1.15, 4.0, -2.4]}
        lookTo={[0.5, 1.95, -1.5]}
      />
    </>
  );
};

// S07: Satu-satunya masalah, Dadang gak punya perahu. (Muka datar, angin lewat, kamera diam)
export const S07 = ({d}: S) => {
  const frame = useCurrentFrame();
  const gustX = interpolate(frame, [0, d], [-3.2, 3.6]);
  return (
    <>
      <Stage mode="noon" />
      <PosRondaSet showPrize />
      <Stickman character="dadang" expression="datar" pose="idle" pos={[0, 0, 0.35]} seed={8} />
      {/* Daun kering & angin lewat melintas */}
      <G>
        {[0, 1, 2].map((i) => (
          <Ball
            key={i}
            r={0.08}
            pos={[gustX - i * 0.9, 1.15 + Math.sin(frame * 0.25 + i) * 0.28, 1.45 + i * 0.2]}
            scale={[1.6, 0.6, 0.4]}
            c="#ca8a04"
            castShadow={false}
          />
        ))}
      </G>
      <Cam d={d} from={[0, 2.1, 7.2]} look={[0, 1.92, 0.35]} sway={0} />
    </>
  );
};

// S08: Tapi dia punya teman tukang air galon. (Ujang datang bawa gerobak penuh galon; mundur, galon memenuhi layar)
export const S08 = ({d}: S) => {
  const frame = useCurrentFrame();
  const cartX = interpolate(frame, [0, d * 0.65], [-1.35, -0.15], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const moving = frame < d * 0.65;
  return (
    <>
      <Stage mode="noon" />
      <VillageRoadSet />
      <Stickman
        character="ujang"
        expression="senang"
        pose="idle"
        walk={moving ? 0.34 : 0}
        pos={[cartX - 1.35, 0, -0.25]}
        scale={0.94}
        seed={9}
      />
      <GalonCart pos={[cartX, 0, -0.2]} />
      <Stickman character="dadang" expression="senang" pose="cheer" flipX pos={[1.38, 0, -0.45]} scale={0.92} seed={10} />
      {/* Tumpukan galon ekstra di foreground saat kamera mundur */}
      <Galon pos={[-1.45, 0, 1.85]} scale={1.18} />
      <Galon pos={[-0.82, 0, 2.05]} scale={1.14} />
      <Galon pos={[1.05, 0, 1.95]} scale={1.16} />
      <Galon pos={[1.58, 0, 1.75]} scale={1.12} />
      <Cam d={d} from={[-0.25, 1.85, 6.2]} to={[0.05, 2.18, 10.2]} look={[0, 1.55, -0.1]} />
    </>
  );
};
