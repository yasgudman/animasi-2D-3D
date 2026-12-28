// Primitif 3D low-poly bebas Z-fighting + Label canvas persistent auto-dispose.
import {useEffect, useMemo, type ReactNode} from 'react';
import * as THREE from 'three';

export type V3 = [number, number, number];

type Base = {
  pos?: V3;
  rot?: V3;
  scale?: V3;
  c?: string;
  glow?: number;
  opacity?: number;
  rough?: number;
  metal?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
};

const Mat = ({c = '#ffffff', glow = 0, opacity = 1, rough = 0.62, metal = 0.04}: Base) => (
  <meshStandardMaterial
    color={c}
    roughness={rough}
    metalness={metal}
    emissive={c}
    emissiveIntensity={glow}
    transparent={opacity < 1}
    opacity={opacity}
    depthWrite={opacity >= 0.85}
  />
);

const Mesh = ({
  pos,
  rot,
  scale,
  opacity = 1,
  castShadow,
  receiveShadow = true,
  children,
}: Base & {children: ReactNode}) => (
  <mesh
    position={pos}
    rotation={rot}
    scale={scale}
    castShadow={castShadow ?? opacity === 1}
    receiveShadow={receiveShadow}
  >
    {children}
  </mesh>
);

export const G = ({pos, rot, scale, children}: {pos?: V3; rot?: V3; scale?: V3; children?: ReactNode}) => (
  <group position={pos} rotation={rot} scale={scale}>
    {children}
  </group>
);

export const Box = ({s, ...p}: Base & {s: V3}) => (
  <Mesh {...p}>
    <boxGeometry args={s} />
    <Mat {...p} />
  </Mesh>
);

export const Ball = ({r, seg = 18, ...p}: Base & {r: number; seg?: number}) => (
  <Mesh {...p}>
    <sphereGeometry args={[r, seg, Math.max(10, Math.round(seg * 0.75))]} />
    <Mat {...p} />
  </Mesh>
);

export const Dome = ({r, ...p}: Base & {r: number}) => (
  <Mesh {...p}>
    <sphereGeometry args={[r, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
    <Mat {...p} />
  </Mesh>
);

export const Cap = ({r, len, ...p}: Base & {r: number; len: number}) => (
  <Mesh {...p}>
    <capsuleGeometry args={[r, len, 6, 14]} />
    <Mat {...p} />
  </Mesh>
);

export const Cyl = ({rt, rb, h, seg = 18, ...p}: Base & {rt: number; rb: number; h: number; seg?: number}) => (
  <Mesh {...p}>
    <cylinderGeometry args={[rt, rb, h, seg]} />
    <Mat {...p} />
  </Mesh>
);

export const Cone = ({r, h, seg = 16, ...p}: Base & {r: number; h: number; seg?: number}) => (
  <Mesh {...p}>
    <coneGeometry args={[r, h, seg]} />
    <Mat {...p} />
  </Mesh>
);

export const Torus = ({r, tube, ...p}: Base & {r: number; tube: number}) => (
  <Mesh {...p}>
    <torusGeometry args={[r, tube, 12, 24]} />
    <Mat {...p} />
  </Mesh>
);

/** Papan tulisan 2D -> plane 3D dengan polygonOffset agar nol Z-fighting pada dinding/spanduk. */
export const Label = ({
  text,
  w,
  h,
  bg,
  fg,
  border,
  pos,
  rot,
}: {
  text: string;
  w: number;
  h: number;
  bg: string;
  fg: string;
  border?: string;
  pos?: V3;
  rot?: V3;
}) => {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = Math.max(64, Math.round((512 * h) / w));
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = Math.max(8, Math.round(canvas.height * 0.06));
      ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, canvas.width - ctx.lineWidth, canvas.height - ctx.lineWidth);
    }
    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = text.split('\n');
    const lineH = canvas.height / (lines.length + 0.35);
    let size = lineH * 0.72;
    ctx.font = `900 ${size}px Arial, sans-serif`;
    const maxW = Math.max(...lines.map((l) => ctx.measureText(l).width), 1);
    size *= Math.min(1, (canvas.width * 0.88) / maxW);
    ctx.font = `900 ${size}px Arial, sans-serif`;
    lines.forEach((l, idx) => {
      const y = canvas.height / 2 + (idx - (lines.length - 1) / 2) * (size * 1.18);
      ctx.fillText(l, canvas.width / 2, y);
    });
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, [text, w, h, bg, fg, border]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={pos} rotation={rot} castShadow={false} receiveShadow={false}>
      <planeGeometry args={[w, h]} />
      <meshBasicMaterial map={texture} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} toneMapped={false} />
    </mesh>
  );
};
