import {useLayoutEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {Easing, interpolate, useCurrentFrame} from 'remotion';
import type {PerspectiveCamera} from 'three';
import type {V3} from './parts';

type Props = {
  from: V3;
  to?: V3;
  look: V3;
  lookTo?: V3;
  d: number;
  shake?: number;
  shakeFrom?: number;
  sway?: number;
  fov?: number;
  orbit?: number;
};

export const Cam = ({
  from,
  to = from,
  look,
  lookTo = look,
  d,
  shake = 0,
  shakeFrom = 0,
  sway = 0.02,
  fov = 40,
  orbit = 0,
}: Props) => {
  const frame = useCurrentFrame();
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const p = interpolate(frame, [0, Math.max(1, d - 1)], [0, 1], {
    easing: Easing.inOut(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const mix = (a: V3, b: V3) => a.map((v, i) => v + (b[i] - v) * p) as V3;
  const basePos = mix(from, to);
  const target = mix(look, lookTo);

  let px = basePos[0];
  let pz = basePos[2];
  if (orbit !== 0) {
    const ang = orbit * p;
    const dx = basePos[0] - target[0];
    const dz = basePos[2] - target[2];
    px = target[0] + dx * Math.cos(ang) + dz * Math.sin(ang);
    pz = target[2] - dx * Math.sin(ang) + dz * Math.cos(ang);
  }

  const activeShake = frame >= shakeFrom ? shake : 0;
  const sx = Math.sin(frame * 0.12) * sway + Math.sin(frame * 2.7) * activeShake;
  const sy = Math.cos(frame * 0.17) * sway * 0.6 + Math.cos(frame * 3.3) * activeShake;

  useLayoutEffect(() => {
    camera.near = 0.25;
    camera.far = 120;
    if (camera.fov !== fov) {
      camera.fov = fov;
    }
    camera.position.set(px + sx, basePos[1] + sy, pz);
    camera.lookAt(target[0], target[1], target[2]);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  });

  return null;
};
