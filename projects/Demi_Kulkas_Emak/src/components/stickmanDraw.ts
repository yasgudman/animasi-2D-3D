// Mesin gambar karakter 2D Stickman original di HTML5 Canvas (dipakai oleh plane 3D & lembar karakter).
// Kepala bulat putih besar, garis tepi hitam tebal, tangan & kaki garis, badan lonjong berbaju warna flat.

export type CharacterId = 'dadang' | 'emak' | 'juragan' | 'ujang' | 'warga1' | 'warga2';

export type Expression = 'senang' | 'datar' | 'kaget' | 'sedih' | 'licik' | 'marah' | 'tidur';

export type StickPose =
  | 'idle'
  | 'rebahan'
  | 'point'
  | 'shrug'
  | 'lookUp'
  | 'proud'
  | 'work'
  | 'row'
  | 'flail'
  | 'sneak'
  | 'king'
  | 'hug'
  | 'cheer'
  | 'yawn'
  | 'binocular'
  | 'hose'
  | 'sit';

export type DrawStickmanOpts = {
  character: CharacterId;
  expression?: Expression;
  pose?: StickPose;
  frame?: number;
  seed?: number;
  talking?: boolean;
  walk?: number;
  flipX?: boolean;
  wet?: boolean;
  starEyes?: boolean;
  zzz?: boolean;
  blackout?: boolean;
};

const INK = '#111111';
const HEAD_WHITE = '#FFFFFF';

const SHIRT_COLORS: Record<CharacterId, string> = {
  dadang: '#F2C230',
  emak: '#C2476B',
  juragan: '#5B2A86',
  ujang: '#E8EEF5',
  warga1: '#2AA198',
  warga2: '#EA580C',
};

const PANTS_COLORS: Record<CharacterId, string> = {
  dadang: '#2F4B7C',
  emak: '#C2476B',
  juragan: '#27272A',
  ujang: '#334155',
  warga1: '#1E293B',
  warga2: '#1E293B',
};

function drawFlower(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.fillStyle = '#FFE4E6';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * r * 0.68, cy + Math.sin(a) * r * 0.68, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FACC15';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, outerR: number, innerR: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawStickman2D(ctx: CanvasRenderingContext2D, w: number, h: number, opts: DrawStickmanOpts) {
  const {
    character,
    expression = 'datar',
    pose = 'idle',
    frame = 0,
    seed = 0,
    talking = false,
    walk = 0,
    flipX = false,
    wet = false,
    starEyes = false,
    zzz = false,
    blackout = false,
  } = opts;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  // Normalisasi ke ruang koordinat 512 x 640
  ctx.scale(w / 512, h / 640);
  if (flipX) {
    ctx.translate(512, 0);
    ctx.scale(-1, 1);
  }

  // Kedip deterministik tiap 2-4 detik (66 - 114 frame @ 30fps)
  const blinkPeriod = 68 + ((seed * 13 + character.length * 7) % 45);
  const blinkTick = (frame + seed * 19) % blinkPeriod;
  const isBlinking = expression !== 'tidur' && expression !== 'kaget' && blinkTick >= 0 && blinkTick < 3;

  // Mode gelap total S24: hanya mata putih besar & pupil hitam yang menyala di kegelapan!
  if (blackout) {
    const headX = 256;
    const headY = 205;
    for (const s of [-1, 1]) {
      const ex = headX + s * 30;
      const ey = headY + 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(ex, ey, 22, isBlinking ? 3 : 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!isBlinking) {
        ctx.fillStyle = '#09090B';
        ctx.beginPath();
        ctx.arc(ex + s * 2, ey + 1, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  const breathe = Math.sin((frame + seed * 11) * 0.12) * 3;
  const walkPhase = walk > 0 ? (frame + seed * 7) * walk : 0;
  const walkBob = walk > 0 ? Math.abs(Math.sin(walkPhase)) * 8 : 0;

  const cx = 256;
  const headR = 82;
  const headY = (pose === 'sneak' ? 212 : 194) + breathe * 0.6 - walkBob;
  const headX = cx + (pose === 'sneak' ? 14 : pose === 'lookUp' ? -4 : 0);

  const torsoTop = headY + headR - 4;
  const isEmak = character === 'emak';
  const isJuragan = character === 'juragan';
  const torsoRx = isJuragan ? 86 : isEmak ? 64 : 56;
  const torsoRy = isJuragan ? 94 : isEmak ? 104 : 88;
  const torsoCy = torsoTop + torsoRy - 6;
  const hipY = isEmak ? torsoCy + torsoRy - 18 : torsoCy + torsoRy - 8;

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // ==================== 1. KAKI GARIS ====================
  const drawLimb = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, footDir = 1) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    if (footDir !== 0) {
      ctx.lineTo(x3 + footDir * 22, y3 + 2);
    }
    ctx.stroke();
  };

  if (pose === 'sit' || pose === 'king' || pose === 'row') {
    // Duduk: paha ke depan/samping, betis turun
    drawLimb(cx - 26, hipY, cx - 64, hipY + 26, cx - 60, hipY + 96, -1);
    drawLimb(cx + 26, hipY, cx + 70, hipY + 24, cx + 66, hipY + 96, 1);
  } else if (pose === 'rebahan') {
    // Rebahan santai kaki selonjor menyilang
    drawLimb(cx - 24, hipY, cx - 42, hipY + 62, cx - 22, hipY + 128, -1);
    drawLimb(cx + 24, hipY, cx + 48, hipY + 56, cx + 64, hipY + 124, 1);
  } else if (pose === 'flail') {
    const k = Math.sin(frame * 0.7) * 28;
    drawLimb(cx - 28, hipY, cx - 68, hipY + 42 - k, cx - 96, hipY + 95 + k, -1);
    drawLimb(cx + 28, hipY, cx + 72, hipY + 42 + k, cx + 98, hipY + 92 - k, 1);
  } else if (walk > 0) {
    const s1 = Math.sin(walkPhase) * 42;
    const s2 = -s1;
    const lift1 = Math.max(0, -Math.cos(walkPhase)) * 18;
    const lift2 = Math.max(0, Math.cos(walkPhase)) * 18;
    drawLimb(cx - 24, hipY, cx - 24 + s1 * 0.55, hipY + 68 - lift1 * 0.5, cx - 22 + s1, 596 - lift1, 1);
    drawLimb(cx + 24, hipY, cx + 24 + s2 * 0.55, hipY + 68 - lift2 * 0.5, cx + 22 + s2, 596 - lift2, 1);
  } else if (pose === 'sneak') {
    const st = Math.sin(frame * 0.25) * 18;
    drawLimb(cx - 26, hipY, cx - 52 + st, hipY + 62, cx - 38 + st, 596, 1);
    drawLimb(cx + 26, hipY, cx + 46 - st, hipY + 60, cx + 42 - st, 596, 1);
  } else {
    // Berdiri tegak santai
    drawLimb(cx - 27, hipY, cx - 33, (hipY + 596) / 2, cx - 35, 596, -1);
    drawLimb(cx + 27, hipY, cx + 33, (hipY + 596) / 2, cx + 35, 596, 1);
  }

  // ==================== 2. LENGAN BELAKANG (KIRI) ====================
  const shoulderY = torsoTop + 34;
  const shoulderLx = cx - torsoRx * 0.78;
  const shoulderRx = cx + torsoRx * 0.78;

  const drawArm = (sx: number, sy: number, ex: number, ey: number, hx: number, hy: number) => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();

    // Tangan bulat putih bergaris hitam tebal
    ctx.fillStyle = HEAD_WHITE;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(hx, hy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };

  let lElbow: [number, number] = [shoulderLx - 34, shoulderY + 58];
  let lHand: [number, number] = [shoulderLx - 24, shoulderY + 118];
  let rElbow: [number, number] = [shoulderRx + 34, shoulderY + 58];
  let rHand: [number, number] = [shoulderRx + 24, shoulderY + 118];

  const wSwing = walk > 0 ? Math.sin(walkPhase) * 32 : 0;
  const workSwing = Math.sin(frame * 0.45) * 26;

  switch (pose) {
    case 'idle':
      lHand = [shoulderLx - 22 - wSwing, shoulderY + 116];
      rHand = [shoulderRx + 22 + wSwing, shoulderY + 116];
      break;
    case 'rebahan':
      // Tangan di belakang kepala santai
      lElbow = [shoulderLx - 48, shoulderY - 38];
      lHand = [headX - 38, headY - 22];
      rElbow = [shoulderRx + 48, shoulderY - 38];
      rHand = [headX + 38, headY - 22];
      break;
    case 'point': {
      const jab = Math.sin(frame * 0.45) * 10;
      lElbow = [shoulderLx - 34, shoulderY + 42];
      lHand = [shoulderLx - 10, shoulderY + 76];
      rElbow = [shoulderRx + 48, shoulderY - 12];
      rHand = [shoulderRx + 112 + jab, shoulderY - 28 + jab * 0.3];
      break;
    }
    case 'shrug':
      lElbow = [shoulderLx - 42, shoulderY + 44];
      lHand = [shoulderLx - 78, shoulderY + 4];
      rElbow = [shoulderRx + 42, shoulderY + 44];
      rHand = [shoulderRx + 78, shoulderY + 4];
      break;
    case 'lookUp':
      lHand = [shoulderLx - 18, shoulderY + 110];
      rElbow = [shoulderRx + 44, shoulderY - 22];
      rHand = [headX + 46, headY - 58];
      break;
    case 'proud':
      // Tolak pinggang bangga
      lElbow = [shoulderLx - 52, shoulderY + 46];
      lHand = [cx - torsoRx + 6, shoulderY + 86];
      rElbow = [shoulderRx + 52, shoulderY + 46];
      rHand = [cx + torsoRx - 6, shoulderY + 86];
      break;
    case 'work':
      lElbow = [shoulderLx - 24, shoulderY + 34];
      lHand = [cx - 22, shoulderY + 56 + workSwing];
      rElbow = [shoulderRx + 28, shoulderY + 28];
      rHand = [cx + 26, shoulderY + 52 - workSwing];
      break;
    case 'row': {
      const rSw = Math.sin(frame * 0.28) * 30;
      lElbow = [shoulderLx - 22, shoulderY + 38];
      lHand = [cx + 18 + rSw, shoulderY + 62];
      rElbow = [shoulderRx + 32, shoulderY + 42];
      rHand = [shoulderRx + 46 + rSw, shoulderY + 88];
      break;
    }
    case 'flail': {
      const fl = Math.sin(frame * 0.75) * 34;
      lElbow = [shoulderLx - 54, shoulderY - 46 + fl];
      lHand = [shoulderLx - 88, shoulderY - 110 - fl];
      rElbow = [shoulderRx + 54, shoulderY - 46 - fl];
      rHand = [shoulderRx + 88, shoulderY - 110 + fl];
      break;
    }
    case 'sneak':
      lElbow = [shoulderLx - 16, shoulderY + 38];
      lHand = [cx + 34, shoulderY + 48];
      rElbow = [shoulderRx + 34, shoulderY + 32];
      rHand = [shoulderRx + 74, shoulderY + 44];
      break;
    case 'king':
      // Duduk angkuh tangan di sandaran kursi raja + melambai sombong
      lElbow = [shoulderLx - 48, shoulderY + 36];
      lHand = [shoulderLx - 64, shoulderY + 72];
      rElbow = [shoulderRx + 52, shoulderY - 8];
      rHand = [shoulderRx + 78, shoulderY - 56 + Math.sin(frame * 0.25) * 12];
      break;
    case 'hug':
      lElbow = [shoulderLx - 24, shoulderY + 28];
      lHand = [cx + 38, shoulderY + 42];
      rElbow = [shoulderRx + 42, shoulderY + 22];
      rHand = [shoulderRx + 86, shoulderY + 30];
      break;
    case 'cheer': {
      const ch = Math.abs(Math.sin(frame * 0.4 + seed)) * 24;
      lElbow = [shoulderLx - 42, shoulderY - 38 - ch];
      lHand = [shoulderLx - 58, shoulderY - 104 - ch];
      rElbow = [shoulderRx + 42, shoulderY - 38 - ch];
      rHand = [shoulderRx + 58, shoulderY - 104 - ch];
      break;
    }
    case 'yawn':
      lElbow = [shoulderLx - 46, shoulderY - 32];
      lHand = [shoulderLx - 62, shoulderY - 92];
      rElbow = [shoulderRx + 34, shoulderY - 12];
      rHand = [headX + 16, headY + 32];
      break;
    case 'binocular':
      lElbow = [shoulderLx - 36, shoulderY - 14];
      lHand = [headX - 28, headY + 6];
      rElbow = [shoulderRx + 36, shoulderY - 14];
      rHand = [headX + 28, headY + 6];
      break;
    case 'hose':
      lElbow = [shoulderLx - 10, shoulderY + 42];
      lHand = [cx + 32, shoulderY + 62];
      rElbow = [shoulderRx + 38, shoulderY + 36];
      rHand = [shoulderRx + 88, shoulderY + 58];
      break;
    case 'sit':
      lElbow = [shoulderLx - 28, shoulderY + 48];
      lHand = [cx - 38, hipY + 8];
      rElbow = [shoulderRx + 28, shoulderY + 48];
      rHand = [cx + 38, hipY + 8];
      break;
  }

  drawArm(shoulderLx, shoulderY, lElbow[0], lElbow[1], lHand[0], lHand[1]);

  // ==================== 3. BADAN LONJONG BERBAJU WARNA FLAT ====================
  const buildTorsoPath = () => {
    ctx.beginPath();
    if (isEmak) {
      // Daster lonjong melebar sedikit di bawah
      ctx.moveTo(cx, torsoTop);
      ctx.bezierCurveTo(cx + 62, torsoTop, cx + 82, torsoCy + 16, cx + 72, torsoCy + torsoRy);
      ctx.quadraticCurveTo(cx, torsoCy + torsoRy + 14, cx - 72, torsoCy + torsoRy);
      ctx.bezierCurveTo(cx - 82, torsoCy + 16, cx - 62, torsoTop, cx, torsoTop);
      ctx.closePath();
    } else {
      ctx.ellipse(cx + (isJuragan ? 6 : 0), torsoCy, torsoRx, torsoRy, 0, 0, Math.PI * 2);
    }
  };

  ctx.save();
  buildTorsoPath();
  ctx.clip();

  // Warna dasar baju
  ctx.fillStyle = SHIRT_COLORS[character];
  ctx.fillRect(cx - 140, torsoTop - 10, 280, torsoRy * 2 + 40);

  // Celana pendek / bawahan di bagian bawah badan lonjong (kecuali daster Emak)
  if (!isEmak) {
    const waistY = torsoCy + torsoRy * 0.42;
    ctx.fillStyle = PANTS_COLORS[character];
    ctx.fillRect(cx - 140, waistY, 280, torsoRy + 30);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(cx - 120, waistY);
    ctx.lineTo(cx + 120, waistY);
    ctx.stroke();
  }

  // Detail motif per tokoh
  if (isEmak) {
    // Motif bunga daster Emak
    drawFlower(ctx, cx - 26, torsoCy - 24, 15);
    drawFlower(ctx, cx + 28, torsoCy - 6, 14);
    drawFlower(ctx, cx - 18, torsoCy + 38, 16);
    drawFlower(ctx, cx + 30, torsoCy + 56, 14);
    drawFlower(ctx, cx + 2, torsoCy - 56, 13);
  } else if (isJuragan) {
    // Motif kemeja batik Juragan Bon (wajik emas & aksen)
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 5;
    for (let y = torsoTop + 18; y < torsoCy + torsoRy * 0.4; y += 32) {
      for (let x = cx - 72; x <= cx + 84; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, y - 10);
        ctx.lineTo(x + 10, y);
        ctx.lineTo(x, y + 10);
        ctx.lineTo(x - 10, y);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // Jalur kancing tengah batik
    ctx.fillStyle = '#3B175E';
    ctx.fillRect(cx + 2, torsoTop, 14, torsoRy * 1.42);
  } else if (character === 'ujang') {
    // Handuk putih bergaris biru di leher Ujang
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.roundRect(cx - 42, torsoTop - 4, 24, 92, 10);
    ctx.roundRect(cx + 18, torsoTop - 4, 24, 92, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1F78B4';
    ctx.fillRect(cx - 39, torsoTop + 62, 18, 10);
    ctx.fillRect(cx + 21, torsoTop + 62, 18, 10);
  }

  ctx.restore();

  // Garis tepi hitam tebal badan lonjong
  buildTorsoPath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 13;
  ctx.stroke();

  // Kerah handuk melingkar di pangkal leher Ujang
  if (character === 'ujang') {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.ellipse(cx, torsoTop + 4, 42, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // ==================== 4. LENGAN DEPAN (KANAN) ====================
  drawArm(shoulderRx, shoulderY, rElbow[0], rElbow[1], rHand[0], rHand[1]);

  // ==================== 5. KEPALA BULAT PUTIH BESAR ====================
  // Gelung rambut Emak di belakang-atas kepala
  if (isEmak) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(headX - 62, headY - 56, 32, 0, Math.PI * 2);
    ctx.fill();
    // Tusuk konde emas
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(headX - 92, headY - 76);
    ctx.lineTo(headX - 34, headY - 36);
    ctx.stroke();
  }

  ctx.fillStyle = HEAD_WHITE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.arc(headX, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // ==================== 6. CIRI KEPALA (RAMBUT / PECI / TOPI) ====================
  if (character === 'dadang') {
    // Rambut jambul khas Dadang (3 jambul tebal berdiri)
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(headX - 24, headY - headR + 4);
    ctx.quadraticCurveTo(headX - 42, headY - headR - 42, headX - 10, headY - headR - 22);
    ctx.quadraticCurveTo(headX + 4, headY - headR - 58, headX + 16, headY - headR - 18);
    ctx.quadraticCurveTo(headX + 44, headY - headR - 38, headX + 26, headY - headR + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isEmak) {
    // Poni belah pinggir rapi Emak
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(headX, headY, headR, Math.PI * 1.08, Math.PI * 1.92);
    ctx.quadraticCurveTo(headX, headY - headR + 28, headX - headR * 0.94, headY - 22);
    ctx.closePath();
    ctx.fill();
  } else if (isJuragan) {
    // Peci hitam #1B1B1B khas Juragan Bon
    ctx.save();
    ctx.translate(headX, headY - headR + 12);
    ctx.rotate(-0.05);
    ctx.fillStyle = '#1B1B1B';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(-66, 12);
    ctx.lineTo(-56, -42);
    ctx.lineTo(56, -42);
    ctx.lineTo(66, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lis emas tipis peci
    ctx.strokeStyle = '#EAB308';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-54, -26);
    ctx.lineTo(54, -26);
    ctx.stroke();
    ctx.restore();
  } else if (character === 'ujang') {
    // Topi biru #1F78B4 khas Ujang
    ctx.fillStyle = '#1F78B4';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(headX, headY - 22, headR * 0.94, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lidah topi ke kanan-depan
    ctx.beginPath();
    ctx.moveTo(headX + 12, headY - 24);
    ctx.quadraticCurveTo(headX + 116, headY - 30, headX + 112, headY - 10);
    ctx.quadraticCurveTo(headX + 62, headY - 8, headX - 24, headY - 20);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // ==================== 7. EKSPRESI WAJAH (7 EKSPRESI WAJIB) ====================
  const eyeY = headY - 4;
  const eyeLX = headX - 28;
  const eyeRX = headX + 28;

  // Mata
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  if (starEyes) {
    for (const ex of [eyeLX, eyeRX]) {
      drawStar(ctx, ex, eyeY, 24, 10);
      ctx.fillStyle = '#FACC15';
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = INK;
      ctx.stroke();
    }
  } else if (expression === 'tidur' || isBlinking) {
    ctx.lineWidth = 8;
    for (const ex of [eyeLX, eyeRX]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY - 2, 15, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else if (expression === 'senang') {
    ctx.lineWidth = 9;
    for (const ex of [eyeLX, eyeRX]) {
      ctx.beginPath();
      ctx.arc(ex, eyeY + 6, 15, 1.12 * Math.PI, 1.88 * Math.PI);
      ctx.stroke();
    }
  } else if (expression === 'kaget') {
    for (const ex of [eyeLX, eyeRX]) {
      ctx.fillStyle = '#FFFFFF';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === 'licik') {
    for (const ex of [eyeLX, eyeRX]) {
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(ex - 16, eyeY - 5);
      ctx.lineTo(ex + 16, eyeY - 2);
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + 5, eyeY + 5, 8, 0, Math.PI);
      ctx.fill();
    }
  } else if (expression === 'sedih') {
    for (const ex of [eyeLX, eyeRX]) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 3, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex - 3, eyeY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Air mata kecil di sudut mata
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(eyeRX + 14, eyeY + 14, 5, 8, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // datar & marah
    for (const ex of [eyeLX, eyeRX]) {
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Alis
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  const drawBrow = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  if (expression === 'marah') {
    drawBrow(eyeLX - 18, eyeY - 28, eyeLX + 16, eyeY - 14);
    drawBrow(eyeRX + 18, eyeY - 28, eyeRX - 16, eyeY - 14);
  } else if (expression === 'sedih') {
    drawBrow(eyeLX - 16, eyeY - 15, eyeLX + 14, eyeY - 27);
    drawBrow(eyeRX + 16, eyeY - 15, eyeRX - 14, eyeY - 27);
  } else if (expression === 'kaget') {
    drawBrow(eyeLX - 15, eyeY - 30, eyeLX + 15, eyeY - 34);
    drawBrow(eyeRX - 15, eyeY - 34, eyeRX + 15, eyeY - 30);
  } else if (expression === 'licik') {
    drawBrow(eyeLX - 16, eyeY - 22, eyeLX + 15, eyeY - 14);
    drawBrow(eyeRX - 14, eyeY - 20, eyeRX + 17, eyeY - 30);
  } else if (expression === 'senang') {
    drawBrow(eyeLX - 14, eyeY - 22, eyeLX + 14, eyeY - 25);
    drawBrow(eyeRX - 14, eyeY - 25, eyeRX + 14, eyeY - 22);
  } else if (expression === 'datar') {
    drawBrow(eyeLX - 14, eyeY - 21, eyeLX + 14, eyeY - 21);
    drawBrow(eyeRX - 14, eyeY - 21, eyeRX + 14, eyeY - 21);
  }

  // Kumis tebal Juragan Bon
  if (isJuragan) {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(headX, headY + 20);
    ctx.quadraticCurveTo(headX - 24, headY + 10, headX - 42, headY + 28);
    ctx.quadraticCurveTo(headX - 20, headY + 32, headX, headY + 25);
    ctx.quadraticCurveTo(headX + 20, headY + 32, headX + 42, headY + 28);
    ctx.quadraticCurveTo(headX + 24, headY + 10, headX, headY + 20);
    ctx.fill();
  }

  // Mulut (bergerak HANYA kalau talking === true!)
  const mouthY = isJuragan ? headY + 42 : headY + 34;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;

  if (talking) {
    const open = 6 + Math.abs(Math.sin((frame + seed * 5) * 0.62)) * 18;
    ctx.fillStyle = '#7F1D1D';
    ctx.beginPath();
    ctx.ellipse(headX, mouthY, 20, open, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'senang') {
    ctx.beginPath();
    ctx.arc(headX, mouthY - 8, 24, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  } else if (expression === 'licik') {
    ctx.beginPath();
    ctx.moveTo(headX - 18, mouthY + 2);
    ctx.quadraticCurveTo(headX + 6, mouthY + 12, headX + 26, mouthY - 12);
    ctx.stroke();
  } else if (expression === 'kaget') {
    ctx.fillStyle = '#18181B';
    ctx.beginPath();
    ctx.ellipse(headX, mouthY + 2, 14, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expression === 'sedih') {
    ctx.beginPath();
    ctx.arc(headX, mouthY + 16, 20, 1.18 * Math.PI, 1.82 * Math.PI);
    ctx.stroke();
  } else if (expression === 'marah') {
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(headX - 22, mouthY - 8, 44, 18, 6);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(headX - 20, mouthY + 1);
    ctx.lineTo(headX + 20, mouthY + 1);
    ctx.stroke();
  } else if (expression === 'tidur') {
    ctx.beginPath();
    ctx.arc(headX + 4, mouthY + 2, 8, 0, Math.PI * 2);
    ctx.stroke();
    // Gelembung tidur
    const bR = 11 + Math.sin(frame * 0.12) * 4;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.78)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(headX + 22, mouthY - 4, bR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // datar
    ctx.beginPath();
    ctx.moveTo(headX - 18, mouthY);
    ctx.lineTo(headX + 18, mouthY);
    ctx.stroke();
  }

  // Tetesan air saat basah kuyup (S15, S22)
  if (wet) {
    ctx.fillStyle = '#38BDF8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    const drops: Array<[number, number]> = [
      [headX - 66, headY + 18],
      [headX + 68, headY + 8],
      [cx - 56, torsoCy + 10],
      [cx + 60, torsoCy + 28],
    ];
    drops.forEach(([dx, dy], idx) => {
      const fall = ((frame * 2.2 + idx * 14) % 34);
      ctx.beginPath();
      ctx.ellipse(dx, dy + fall, 6, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  }

  // Huruf Zzz saat tidur (S17)
  if (zzz || expression === 'tidur') {
    ctx.font = '900 34px Arial, sans-serif';
    ctx.fillStyle = '#FEF08A';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    const drift = (frame % 45) * 0.6;
    ctx.strokeText('Zzz', headX + 68, headY - 64 - drift * 0.4);
    ctx.fillText('Zzz', headX + 68, headY - 64 - drift * 0.4);
  }

  ctx.restore();
}
