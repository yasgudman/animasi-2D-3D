// Komponen karakter 2D Canvas ditempel sebagai bidang (plane) di dunia 3D low-poly.
// Bebas flickering: 1 persistent HTMLCanvasElement + 1 persistent THREE.CanvasTexture per instance,
// di-update sinkron di useLayoutEffect sebelum ManualFrameRenderer memanggil WebGL advance().
import {useEffect, useLayoutEffect, useState} from 'react';
import {useThree} from '@react-three/fiber';
import {useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import type {V3} from './parts';
import {drawStickman2D, type CharacterId, type Expression, type StickPose} from './stickmanDraw';

export type StickmanProps = {
  character: CharacterId;
  expression?: Expression;
  pose?: StickPose;
  pos?: V3;
  rot?: V3;
  scale?: number;
  talking?: boolean;
  walk?: number;
  flipX?: boolean;
  wet?: boolean;
  starEyes?: boolean;
  zzz?: boolean;
  blackout?: boolean;
  tint?: string;
  shadow?: boolean;
  seed?: number;
};

const PLANE_W = 2.56;
const PLANE_H = 3.2;

export const Stickman = ({
  character,
  expression = 'datar',
  pose = 'idle',
  pos = [0, 0, 0],
  rot = [0, 0, 0],
  scale = 1,
  talking = false,
  walk = 0,
  flipX = false,
  wet = false,
  starEyes = false,
  zzz = false,
  blackout = false,
  tint = '#ffffff',
  shadow = true,
  seed = 0,
}: StickmanProps) => {
  const frame = useCurrentFrame();
  const invalidate = useThree((s) => s.invalidate);

  const [surface] = useState(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 640;
    const ctx = canvas.getContext('2d')!;
    drawStickman2D(ctx, 512, 640, {
      character,
      expression,
      pose,
      frame,
      seed,
      talking,
      walk,
      flipX,
      wet,
      starEyes,
      zzz,
      blackout,
    });
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return {canvas, ctx, texture};
  });

  useLayoutEffect(() => {
    drawStickman2D(surface.ctx, 512, 640, {
      character,
      expression,
      pose,
      frame,
      seed,
      talking,
      walk,
      flipX,
      wet,
      starEyes,
      zzz,
      blackout,
    });
    surface.texture.needsUpdate = true;
    invalidate();
  }, [
    surface,
    character,
    expression,
    pose,
    frame,
    seed,
    talking,
    walk,
    flipX,
    wet,
    starEyes,
    zzz,
    blackout,
    invalidate,
  ]);

  useEffect(() => () => surface.texture.dispose(), [surface]);

  return (
    <group position={pos} rotation={rot} scale={[scale, scale, scale]}>
      {/* Contact shadow lembut di lantai tanpa shadow-map acne di wajah 2D */}
      {shadow && !blackout ? (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} receiveShadow={false} castShadow={false}>
          <circleGeometry args={[0.56, 20]} />
          <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
        </mesh>
      ) : null}

      <mesh position={[0, PLANE_H / 2, 0]} castShadow={false} receiveShadow={false}>
        <planeGeometry args={[PLANE_W, PLANE_H]} />
        <meshBasicMaterial
          map={surface.texture}
          color={tint}
          transparent
          alphaTest={0.35}
          depthWrite
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
};
