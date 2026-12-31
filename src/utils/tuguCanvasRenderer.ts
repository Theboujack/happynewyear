import { TuguLayout, sampleFusePoint } from './tuguLayout';

export interface LightTrail {
  x: number;
  yFrac: number; // 0..1 between groundY and fgGroundY
  lenFrac: number; // 0.2..0.7
  thicknessU: number; // 1..5
  speed: number; // px/sec signed
  color: string;
  alpha: number;
}

export interface ForegroundDrawState {
  fuseProgress: number;
  ignitionActive: boolean;
  rocketLaunched: boolean;
  rocketExploded: boolean;
  rocketScreenX: number;
  rocketScreenY: number;
  rocketAngleRad: number;
  rocketScale: number;
  thrustAmount: number;
  emberGlow: number;
  fgScale: number;
  fgOffsetX: number;
  fgOffsetY: number;
  catStartled: boolean;
  hasWish: boolean;
  wishScrollUnrolled: boolean;
  showInteractiveMatch: boolean;
  matchHeadX: number;
  matchHeadY: number;
  matchFlameActive: boolean;
  matchDragging: boolean;
  matchHintVisible: boolean;
  timeSec: number;
  reducedMotion: boolean;
}

// Deterministic pseudo-random helper so ResizeObserver redraws never flicker
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createLightTrails(isPortrait: boolean): LightTrail[] {
  const rand = mulberry32(20270101);
  const count = isPortrait ? 14 : 26;
  const palette = ['#FF3B24', '#FFB020', '#FFF4D6', '#FF4D2E', '#FFC145', '#FFFFFF'];
  const trails: LightTrail[] = [];
  for (let i = 0; i < count; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    const lenFrac = 0.28 + rand() * 0.52;
    const speed = (140 + rand() * 280) * dir;
    trails.push({
      x: rand() * 1.4 - 0.2, // normalized 0..1 screen fraction
      yFrac: 0.06 + (i / count) * 0.78 + (rand() - 0.5) * 0.04,
      lenFrac,
      thicknessU: 1.8 + rand() * 4.6,
      speed,
      color: palette[i % palette.length],
      alpha: 0.48 + rand() * 0.42,
    });
  }
  return trails;
}

/**
 * Draw the deepest `langit` canvas (redrawn only on resize):
 * Pitch-black long-exposure sky, warm ambient Tugu glow, and 60 dim upper stars.
 */
export function drawLangitCanvas(ctx: CanvasRenderingContext2D, layout: TuguLayout): void {
  const { w, h, u, groundY, tuguX } = layout;
  const rand = mulberry32(18890707);
  ctx.clearRect(0, 0, w, h);

  // Pitch-black long-exposure night sky with warm subtle horizon glow
  const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY + 60 * u);
  skyGrad.addColorStop(0, '#030305');
  skyGrad.addColorStop(0.58, '#07060B');
  skyGrad.addColorStop(0.88, '#14101A');
  skyGrad.addColorStop(1, '#261816');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(-40, -60, w + 80, h + 120);

  // Soft warm ambient city glow behind Tugu intersection
  const ambGlow = ctx.createRadialGradient(
    tuguX,
    groundY - 40 * u,
    20 * u,
    tuguX,
    groundY - 40 * u,
    Math.max(w * 0.55, 420 * u)
  );
  ambGlow.addColorStop(0, 'rgba(255, 212, 138, 0.24)');
  ambGlow.addColorStop(0.45, 'rgba(180, 110, 62, 0.08)');
  ambGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ambGlow;
  ctx.fillRect(0, 0, w, groundY + 140 * u);

  // 60 dim subtle static stars in upper sky
  for (let i = 0; i < 60; i++) {
    const sx = rand() * w;
    const sy = rand() * groundY * 0.72;
    const sr = 0.6 + rand() * 1.1;
    ctx.fillStyle = `rgba(255, 244, 214, ${0.14 + rand() * 0.25})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw the static midground `latar` canvas (redrawn only when viewport size changes).
 * Transparent sky above buildings so `langit` parallax moves independently behind it.
 * Colonial left shophouses (with weathered gable + cupola), lower right shophouses + lit trees +
 * blank sign boxes, exact 520u Tugu Pal Putih, orange-red crowd barriers + 2 red road barrier blocks,
 * and patterned dark cobblestone asphalt.
 */
export function drawLatarCanvas(ctx: CanvasRenderingContext2D, layout: TuguLayout): void {
  const { w, h, u, groundY, tuguX } = layout;
  const rand = mulberry32(18890799);
  ctx.clearRect(0, 0, w, h);

  // 1. LEFT COLONIAL HERITAGE BUILDINGS (repeated from Tugu edge past x = 0)
  drawLeftColonialRow(ctx, tuguX - 115 * u, groundY, u, rand);

  // 2. RIGHT LOW SHOPHOUSES, BLANK LIGHT BOXES & UPLIGHTED TREES (repeated past x = w)
  drawRightShophouseRow(ctx, tuguX + 125 * u, groundY, w, u, rand);

  // 3. Dark distant background treeline / roofs directly behind Tugu flank
  ctx.fillStyle = '#0D0C10';
  ctx.fillRect(tuguX - 180 * u, groundY - 96 * u, 360 * u, 96 * u);

  // 4. TUGU PAL PUTIH (exact 520u architecture per design.md section 5)
  drawAuthenticTuguPalPutih(ctx, tuguX, groundY, u);

  // 5. Orange-red crowd barriers & two red road barrier blocks wrapping Tugu's foot
  drawTuguBarriers(ctx, tuguX, groundY, u);

  // 6. Dark patterned asphalt & cobblestone road extending well below bottom edge (for parallax)
  drawAsphaltRoad(ctx, w, h, groundY, tuguX, u);
}

function drawLeftColonialRow(
  ctx: CanvasRenderingContext2D,
  rightEdge: number,
  G: number,
  u: number,
  rand: () => number
): void {
  // Block A immediately left of Tugu: weathered white gable wall + small cupola (echoing photo!)
  const wA = 165 * u;
  const hA = 195 * u;
  const xA = rightEdge - wA;
  // White weathered facade wall
  ctx.fillStyle = '#B9B2A6';
  ctx.fillRect(xA, G - hA * 0.72, wA, hA * 0.72);
  // Gable pitched roof face
  ctx.fillStyle = '#8F897F';
  ctx.beginPath();
  ctx.moveTo(xA, G - hA * 0.72);
  ctx.lineTo(xA + wA * 0.52, G - hA);
  ctx.lineTo(rightEdge + 6 * u, G - hA * 0.68);
  ctx.lineTo(rightEdge + 6 * u, G - hA * 0.65);
  ctx.lineTo(xA, G - hA * 0.65);
  ctx.closePath();
  ctx.fill();
  // Organic aged plaster/damp patina clipped strictly inside the white gable + facade wall
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(xA, G - hA * 0.72);
  ctx.lineTo(xA + wA * 0.52, G - hA);
  ctx.lineTo(rightEdge + 6 * u, G - hA * 0.68);
  ctx.lineTo(rightEdge + 6 * u, G);
  ctx.lineTo(xA, G);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < 65; i++) {
    const px = xA + rand() * wA;
    const py = G - hA + rand() * (hA * 0.62);
    const pr = (8 + rand() * 24) * u;
    const stain = ctx.createRadialGradient(px, py, 0, px, py, pr);
    stain.addColorStop(0, `rgba(38, 33, 34, ${(0.22 + rand() * 0.26).toFixed(2)})`);
    stain.addColorStop(1, 'rgba(38, 33, 34, 0)');
    ctx.fillStyle = stain;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle vertical rainwater streaks from roofline
  ctx.strokeStyle = 'rgba(34, 29, 30, 0.2)';
  ctx.lineWidth = Math.max(1, 2.2 * u);
  for (let i = 0; i < 14; i++) {
    const sx = xA + 10 * u + rand() * (wA - 20 * u);
    const syTop = G - hA * 0.92 + rand() * (hA * 0.14);
    ctx.beginPath();
    ctx.moveTo(sx, syTop);
    ctx.lineTo(sx + (rand() - 0.5) * 6 * u, syTop + (28 + rand() * 48) * u);
    ctx.stroke();
  }
  ctx.restore();
  // Tiny classical rooftop cupola/kubah peeking above weathered wall
  const cupX = xA + wA * 0.42;
  const cupY = G - hA - 2 * u;
  ctx.fillStyle = '#2A2729';
  ctx.fillRect(cupX - 18 * u, cupY - 22 * u, 36 * u, 22 * u);
  ctx.beginPath();
  ctx.arc(cupX, cupY - 22 * u, 18 * u, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#A89E8E';
  ctx.fillRect(cupX - 10 * u, cupY - 16 * u, 6 * u, 12 * u);
  ctx.fillRect(cupX + 4 * u, cupY - 16 * u, 6 * u, 12 * u);
  // Warm lower shadow and tiny glowing windows
  ctx.fillStyle = '#282426';
  ctx.fillRect(xA, G - 70 * u, wA + 6 * u, 70 * u);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = '#3A3638';
    ctx.fillRect(xA + (38 + i * 68) * u, G - hA * 0.58, 22 * u, 18 * u);
    ctx.fillStyle = 'rgba(255, 210, 122, 0.48)';
    ctx.fillRect(xA + (41 + i * 68) * u, G - hA * 0.56, 16 * u, 12 * u);
  }

  // Tile 2-story colonial shophouses smoothly left past x = -100
  let curRight = xA;
  let blockIdx = 0;
  while (curRight > -120) {
    const bw = (138 + (blockIdx % 2) * 26) * u;
    const bh = (146 + ((blockIdx + 1) % 3) * 28) * u;
    const bx = curRight - bw;

    // Main wall (warm cream/white colonial plaster)
    ctx.fillStyle = blockIdx % 2 === 0 ? '#B9B2A6' : '#A49B8E';
    ctx.fillRect(bx, G - bh, bw, bh);
    // Darker ground-floor veranda overhang
    ctx.fillStyle = '#3A3638';
    ctx.fillRect(bx, G - 62 * u, bw, 62 * u);
    // Gable/pitched dark roof
    ctx.fillStyle = '#2E2627';
    if (blockIdx === 0) {
      // Prominent colonial gable facing street (matches photo!)
      ctx.beginPath();
      ctx.moveTo(bx - 6 * u, G - bh);
      ctx.lineTo(bx + bw * 0.5, G - bh - 56 * u);
      ctx.lineTo(curRight + 6 * u, G - bh);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#CEC6B8';
      ctx.beginPath();
      ctx.moveTo(bx + 6 * u, G - bh + 2 * u);
      ctx.lineTo(bx + bw * 0.5, G - bh - 44 * u);
      ctx.lineTo(curRight - 6 * u, G - bh + 2 * u);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(bx - 3 * u, G - bh - 26 * u, bw + 6 * u, 26 * u);
      ctx.fillStyle = '#CEC6B8';
      ctx.fillRect(bx, G - bh - 3 * u, bw, 4 * u);
    }

    // Glowing second-floor arched colonial windows
    const winCount = Math.max(2, Math.floor(bw / (44 * u)));
    const winGap = bw / (winCount + 1);
    for (let wi = 0; wi < winCount; wi++) {
      const wx = bx + (wi + 1) * winGap - 11 * u;
      const wy = G - bh + 24 * u;
      const lit = (blockIdx + wi) % 3 !== 2;
      ctx.fillStyle = lit ? '#FFD27A' : '#4A433E';
      ctx.beginPath();
      ctx.roundRect(wx, wy, 22 * u, 36 * u, [11 * u, 11 * u, 2 * u, 2 * u]);
      ctx.fill();
      if (lit) {
        ctx.fillStyle = 'rgba(255, 210, 122, 0.22)';
        ctx.beginPath();
        ctx.arc(wx + 11 * u, wy + 18 * u, 20 * u, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle wooden muntin cross
      ctx.strokeStyle = 'rgba(58, 46, 36, 0.55)';
      ctx.lineWidth = Math.max(1, 1.4 * u);
      ctx.beginPath();
      ctx.moveTo(wx + 11 * u, wy);
      ctx.lineTo(wx + 11 * u, wy + 36 * u);
      ctx.stroke();
    }

    // Ground floor warm shop doorway/glow (NO signage text!)
    for (let di = 0; di < 2; di++) {
      const dx = bx + (18 + di * (bw * 0.48)) * u;
      ctx.fillStyle = (blockIdx + di) % 2 === 0 ? 'rgba(255, 216, 138, 0.52)' : 'rgba(255, 198, 108, 0.34)';
      ctx.fillRect(dx, G - 44 * u, bw * 0.28, 38 * u);
    }

    // Classical white pilaster divider
    ctx.fillStyle = 'rgba(225, 218, 204, 0.45)';
    ctx.fillRect(bx, G - bh, 5 * u, bh);

    curRight = bx;
    blockIdx++;
  }
}

function drawRightShophouseRow(
  ctx: CanvasRenderingContext2D,
  leftEdge: number,
  G: number,
  w: number,
  u: number,
  rand: () => number
): void {
  // Lush dark-emerald/amber-lit trees right beside Tugu
  const treeClusters = [
    { x: leftEdge + 55 * u, y: G - 68 * u, r: 46 * u },
    { x: leftEdge + 118 * u, y: G - 54 * u, r: 38 * u },
    { x: leftEdge + 360 * u, y: G - 62 * u, r: 42 * u },
  ];

  // Tile low shophouses smoothly right past w + 120
  let curLeft = leftEdge + 26 * u;
  let idx = 0;
  while (curLeft < w + 140) {
    const bw = (130 + (idx % 3) * 28) * u;
    const bh = (118 + (idx % 2) * 34) * u;

    ctx.fillStyle = idx % 2 === 0 ? '#3A3638' : '#7D766D';
    ctx.fillRect(curLeft, G - bh, bw, bh);
    // Crisp pitched/sloped white gable wing matching photo right side
    if (idx === 1) {
      ctx.fillStyle = '#C9C2B6';
      ctx.beginPath();
      ctx.moveTo(curLeft, G - bh);
      ctx.lineTo(curLeft + bw * 0.55, G - bh - 26 * u);
      ctx.lineTo(curLeft + bw, G - bh + 4 * u);
      ctx.lineTo(curLeft + bw, G);
      ctx.lineTo(curLeft, G);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#252124';
      ctx.fillRect(curLeft - 2 * u, G - bh - 12 * u, bw + 4 * u, 12 * u);
    }

    // Plain blank glowing light box / awning (ZERO text per design.md §5!)
    if (idx % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 224, 152, 0.72)';
      ctx.fillRect(curLeft + 18 * u, G - bh * 0.58, bw * 0.42, 16 * u);
      const glow = ctx.createRadialGradient(
        curLeft + 18 * u + bw * 0.21,
        G - bh * 0.52,
        4 * u,
        curLeft + 18 * u + bw * 0.21,
        G - bh * 0.52,
        44 * u
      );
      glow.addColorStop(0, 'rgba(255, 214, 130, 0.28)');
      glow.addColorStop(1, 'rgba(255, 214, 130, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(curLeft - 10 * u, G - bh, bw + 20 * u, bh);
    }

    // Subtle warm windows
    for (let wi = 0; wi < 2; wi++) {
      ctx.fillStyle = (idx + wi) % 2 === 0 ? 'rgba(255, 210, 122, 0.65)' : 'rgba(62, 52, 46, 0.8)';
      ctx.fillRect(curLeft + (20 + wi * 48) * u, G - bh + 20 * u, 22 * u, 28 * u);
    }

    // Ground storefront glow
    ctx.fillStyle = 'rgba(255, 206, 118, 0.34)';
    ctx.fillRect(curLeft + 14 * u, G - 38 * u, bw - 28 * u, 34 * u);

    curLeft += bw;
    idx++;
  }

  // Paint uplighted lush trees over building feet
  for (const tc of treeClusters) {
    if (tc.x - tc.r > w + 40) continue;
    ctx.fillStyle = '#1E1A16';
    ctx.fillRect(tc.x - 4 * u, tc.y + tc.r * 0.3, 8 * u, G - tc.y);
    for (let k = 0; k < 7; k++) {
      const ox = (rand() - 0.5) * tc.r * 0.9;
      const oy = (rand() - 0.5) * tc.r * 0.7;
      ctx.fillStyle = k % 2 === 0 ? '#18241C' : '#253322';
      ctx.beginPath();
      ctx.arc(tc.x + ox, tc.y + oy, tc.r * (0.42 + rand() * 0.25), 0, Math.PI * 2);
      ctx.fill();
    }
    // Warm amber foliage highlight facing street lamp
    const leafGlow = ctx.createRadialGradient(
      tc.x + tc.r * 0.22,
      tc.y - tc.r * 0.12,
      2 * u,
      tc.x,
      tc.y,
      tc.r * 1.1
    );
    leafGlow.addColorStop(0, 'rgba(255, 212, 118, 0.36)');
    leafGlow.addColorStop(1, 'rgba(255, 212, 118, 0)');
    ctx.fillStyle = leafGlow;
    ctx.beginPath();
    ctx.arc(tc.x, tc.y, tc.r * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draw authentic Tugu Pal Putih (520u tall) strictly following design.md §5 table:
 * - Alas bertingkat: 90u (210u -> 170u), 3 white steps
 * - Badan persegi: 130u (130u), centered gold-framed panel
 * - Mahkota tengah: 40u (160u), gold list + pointed ornamental dentils
 * - Tiang mengerucut: 170u (90u -> 45u), white + thin vertical dark grooves & tiny accents
 * - Kepala: 40u (60u), gold collar rings
 * - Pucuk: 50u (8u -> 1u), delicate gold spiral finial
 */
function drawAuthenticTuguPalPutih(
  ctx: CanvasRenderingContext2D,
  cx: number,
  G: number,
  u: number
): void {
  // Radiant soft white-gold uplight halo behind Tugu
  const halo = ctx.createRadialGradient(cx, G - 180 * u, 20 * u, cx, G - 210 * u, 310 * u);
  halo.addColorStop(0, 'rgba(255, 244, 214, 0.34)');
  halo.addColorStop(0.5, 'rgba(217, 166, 46, 0.12)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, G - 210 * u, 310 * u, 0, Math.PI * 2);
  ctx.fill();

  // Warm vertical brightness wash from bottom (bright) to top (softer)
  const makeLitGrad = (topY: number, botY: number) => {
    const g = ctx.createLinearGradient(cx, botY, cx, topY);
    g.addColorStop(0, '#FFF8E8');
    g.addColorStop(0.6, '#F4EFE4');
    g.addColorStop(1, '#DBD2C3');
    return g;
  };

  // --- 1. Alas bertingkat (90u tall, 210u -> 170u, 3 stepped tiers) ---
  const yBase = G;
  ctx.fillStyle = makeLitGrad(yBase - 90 * u, yBase);
  // Step 1 (bottom wide)
  ctx.fillRect(cx - 105 * u, yBase - 32 * u, 210 * u, 32 * u);
  // Step 2 (middle)
  ctx.fillRect(cx - 95 * u, yBase - 62 * u, 190 * u, 32 * u);
  // Step 3 (top narrower)
  ctx.fillRect(cx - 85 * u, yBase - 90 * u, 170 * u, 30 * u);
  // Right-side shading & crisp horizontal step shadows
  ctx.fillStyle = '#BFB4A4';
  ctx.fillRect(cx + 35 * u, yBase - 32 * u, 70 * u, 32 * u);
  ctx.fillRect(cx + 32 * u, yBase - 62 * u, 63 * u, 32 * u);
  ctx.fillRect(cx + 28 * u, yBase - 90 * u, 57 * u, 30 * u);
  ctx.fillStyle = 'rgba(58, 50, 44, 0.32)';
  ctx.fillRect(cx - 105 * u, yBase - 32 * u, 210 * u, 3 * u);
  ctx.fillRect(cx - 95 * u, yBase - 62 * u, 190 * u, 3 * u);
  ctx.fillRect(cx - 85 * u, yBase - 90 * u, 170 * u, 3 * u);

  // --- 2. Badan persegi (130u tall, 130u wide, centered gold-framed panel) ---
  const yBodyBot = yBase - 90 * u; // -90u
  const yBodyTop = yBodyBot - 130 * u; // -220u
  ctx.fillStyle = makeLitGrad(yBodyTop, yBodyBot);
  ctx.fillRect(cx - 65 * u, yBodyTop, 130 * u, 130 * u);
  // Right shaded bevel face
  ctx.fillStyle = '#BFB4A4';
  ctx.fillRect(cx + 26 * u, yBodyTop, 39 * u, 130 * u);
  // Corner pilasters
  ctx.fillStyle = '#E6DEC9';
  ctx.fillRect(cx - 69 * u, yBodyTop + 4 * u, 10 * u, 122 * u);
  ctx.fillRect(cx + 59 * u, yBodyTop + 4 * u, 10 * u, 122 * u);
  // Center gold-framed prasasti plaque panel (matching photo!)
  const pw = 54 * u;
  const ph = 78 * u;
  const px = cx - pw / 2 - 4 * u;
  const py = yBodyTop + 26 * u;
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(px - 4 * u, py - 4 * u, pw + 8 * u, ph + 8 * u);
  ctx.fillStyle = '#D9CDB8';
  ctx.fillRect(px, py, pw, ph);
  // Subtle relief lines suggesting Javanese inscription (no fake text)
  ctx.strokeStyle = 'rgba(120, 96, 52, 0.42)';
  ctx.lineWidth = Math.max(1, 1.3 * u);
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(px + 9 * u, py + (14 + i * 10) * u);
    ctx.lineTo(px + pw - 9 * u, py + (14 + i * 10) * u);
    ctx.stroke();
  }

  // --- 3. Mahkota tengah (40u tall, 160u wide, gold trim + pointed ornamental dentils) ---
  const yCrownBot = yBodyTop; // -220u
  const yCrownTop = yCrownBot - 40 * u; // -260u
  // Lower gold frieze band + tiny gold star motifs
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(cx - 72 * u, yCrownBot - 10 * u, 144 * u, 10 * u);
  // Flared overhanging cornice ledge
  ctx.fillStyle = '#F4EFE4';
  ctx.fillRect(cx - 80 * u, yCrownBot - 24 * u, 160 * u, 14 * u);
  ctx.fillStyle = '#BFB4A4';
  ctx.fillRect(cx + 32 * u, yCrownBot - 24 * u, 48 * u, 14 * u);
  // Ornate pointed gold-white dentils/flames rising around crown (signature silhouette from photo!)
  for (let i = -3; i <= 3; i++) {
    const ox = cx + i * 22 * u;
    ctx.fillStyle = i % 2 === 0 ? '#F4EFE4' : '#D9A62E';
    ctx.beginPath();
    ctx.moveTo(ox - 7 * u, yCrownBot - 24 * u);
    ctx.lineTo(ox, yCrownTop);
    ctx.lineTo(ox + 7 * u, yCrownBot - 24 * u);
    ctx.closePath();
    ctx.fill();
  }
  // Tiny golden star accents at bottom of shaft neck
  for (const sx of [-28, 0, 28]) {
    ctx.fillStyle = '#D9A62E';
    ctx.beginPath();
    ctx.arc(cx + sx * u, yCrownBot - 31 * u, 3.4 * u, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- 4. Tiang mengerucut (170u tall, 90u -> 45u, white + thin dark vertical lines & accents) ---
  const yShaftBot = yCrownTop; // -260u
  const yShaftTop = yShaftBot - 170 * u; // -430u
  ctx.fillStyle = makeLitGrad(yShaftTop, yShaftBot);
  ctx.beginPath();
  ctx.moveTo(cx - 45 * u, yShaftBot);
  ctx.lineTo(cx - 22.5 * u, yShaftTop);
  ctx.lineTo(cx + 22.5 * u, yShaftTop);
  ctx.lineTo(cx + 45 * u, yShaftBot);
  ctx.closePath();
  ctx.fill();
  // Shaded right facet of tapered obelisk
  ctx.fillStyle = '#BFB4A4';
  ctx.beginPath();
  ctx.moveTo(cx + 10 * u, yShaftBot);
  ctx.lineTo(cx + 5 * u, yShaftTop);
  ctx.lineTo(cx + 22.5 * u, yShaftTop);
  ctx.lineTo(cx + 45 * u, yShaftBot);
  ctx.closePath();
  ctx.fill();
  // Thin vertical dark lines defining the crisp 4-sided shaft
  ctx.strokeStyle = 'rgba(42, 36, 32, 0.45)';
  ctx.lineWidth = Math.max(1, 1.4 * u);
  ctx.beginPath();
  ctx.moveTo(cx - 12 * u, yShaftBot);
  ctx.lineTo(cx - 6 * u, yShaftTop);
  ctx.moveTo(cx + 12 * u, yShaftBot);
  ctx.lineTo(cx + 6 * u, yShaftTop);
  ctx.stroke();
  // Two subtle dark ornate diamond/vent details seen in the real photo!
  for (const frac of [0.34, 0.68]) {
    const vy = yShaftBot - frac * 170 * u;
    ctx.fillStyle = '#2B2420';
    ctx.fillRect(cx - 3 * u, vy - 5 * u, 6 * u, 10 * u);
    ctx.fillStyle = '#D9A62E';
    ctx.fillRect(cx - 13 * u, vy - 1.5 * u, 26 * u, 3 * u);
  }

  // --- 5. Kepala (40u tall, 60u wide, flared classical cap + gold collar ring) ---
  const yCapBot = yShaftTop; // -430u
  const yCapTop = yCapBot - 40 * u; // -470u
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(cx - 26 * u, yCapBot - 8 * u, 52 * u, 8 * u);
  ctx.fillStyle = '#F4EFE4';
  ctx.beginPath();
  ctx.moveTo(cx - 30 * u, yCapBot - 8 * u);
  ctx.lineTo(cx - 34 * u, yCapBot - 22 * u);
  ctx.lineTo(cx + 34 * u, yCapBot - 22 * u);
  ctx.lineTo(cx + 30 * u, yCapBot - 8 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#BFB4A4';
  ctx.fillRect(cx + 10 * u, yCapBot - 22 * u, 22 * u, 14 * u);
  // Steep golden-white cap dome
  ctx.fillStyle = '#F4EFE4';
  ctx.beginPath();
  ctx.moveTo(cx - 24 * u, yCapBot - 22 * u);
  ctx.lineTo(cx, yCapTop);
  ctx.lineTo(cx + 24 * u, yCapBot - 22 * u);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D9A62E';
  ctx.fillRect(cx - 14 * u, yCapBot - 30 * u, 28 * u, 4 * u);

  // --- 6. Pucuk (50u tall, 8u -> 1u, spiral golden finial tip) ---
  const yTipBot = yCapTop; // -470u
  const yTipTop = yTipBot - 50 * u; // -520u
  ctx.fillStyle = '#F4EFE4';
  ctx.beginPath();
  ctx.moveTo(cx - 4 * u, yTipBot);
  ctx.lineTo(cx - 0.8 * u, yTipTop);
  ctx.lineTo(cx + 0.8 * u, yTipTop);
  ctx.lineTo(cx + 4 * u, yTipBot);
  ctx.closePath();
  ctx.fill();
  // Diagonal spiral gold bands wrapping the finial needle
  ctx.strokeStyle = '#D9A62E';
  ctx.lineWidth = Math.max(1, 1.8 * u);
  for (let i = 0; i < 6; i++) {
    const sy = yTipBot - i * 8 * u;
    const hw = Math.max(1, (4 - i * 0.55)) * u;
    ctx.beginPath();
    ctx.moveTo(cx - hw, sy);
    ctx.lineTo(cx + hw, sy - 4.5 * u);
    ctx.stroke();
  }
}

function drawTuguBarriers(
  ctx: CanvasRenderingContext2D,
  cx: number,
  G: number,
  u: number
): void {
  // Tall orange-red crowd fences surrounding foot of Tugu (matches photo closely!)
  const fenceTop = G - 76 * u;
  const fenceBot = G + 6 * u;
  const leftX = cx - 260 * u;
  const rightX = cx + 260 * u;

  ctx.strokeStyle = 'rgba(240, 120, 42, 0.85)';
  ctx.lineWidth = Math.max(1.2, 2.2 * u);
  // Horizontal top, mid, and bottom rails
  for (const ry of [fenceTop, fenceTop + 34 * u, fenceBot]) {
    ctx.beginPath();
    ctx.moveTo(leftX, ry);
    ctx.lineTo(rightX, ry);
    ctx.stroke();
  }
  // Vertical pickets spaced cleanly
  const picketStep = 22 * u;
  ctx.strokeStyle = 'rgba(240, 120, 42, 0.72)';
  ctx.lineWidth = Math.max(0.8, 1.4 * u);
  for (let px = leftX; px <= rightX; px += picketStep) {
    ctx.beginPath();
    ctx.moveTo(px, fenceTop);
    ctx.lineTo(px, fenceBot);
    ctx.stroke();
  }

  // Two bright red road barrier blocks (pembatas jalan) with glowing warning dots
  const barriers = [cx - 210 * u, cx + 165 * u];
  for (const bx of barriers) {
    const bw = 72 * u;
    const bh = 38 * u;
    ctx.fillStyle = '#E0432D';
    ctx.beginPath();
    ctx.roundRect(bx, G - bh + 4 * u, bw, bh, 5 * u);
    ctx.fill();
    ctx.fillStyle = '#FF6948';
    ctx.fillRect(bx + 4 * u, G - bh + 6 * u, bw - 8 * u, 6 * u);
    // Two glowing white/amber reflector circles
    ctx.fillStyle = '#FFF4D6';
    ctx.beginPath();
    ctx.arc(bx + 20 * u, G - bh / 2 + 4 * u, 4 * u, 0, Math.PI * 2);
    ctx.arc(bx + bw - 20 * u, G - bh / 2 + 4 * u, 4 * u, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawAsphaltRoad(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  G: number,
  cx: number,
  u: number
): void {
  const roadGrad = ctx.createLinearGradient(0, G, 0, h + 180 * u);
  roadGrad.addColorStop(0, '#2B201A');
  roadGrad.addColorStop(0.28, '#17120F');
  roadGrad.addColorStop(1, '#0C0908');
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, G, w, h - G + 260 * u);

  // Subtle curved stone cobblestone plaza arcs radiating around Tugu foreground
  ctx.strokeStyle = 'rgba(130, 114, 98, 0.16)';
  ctx.lineWidth = Math.max(1, 1.5 * u);
  for (let i = 1; i <= 7; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, G + 10 * u, (160 + i * 115) * u, (26 + i * 28) * u, 0, 0, Math.PI);
    ctx.stroke();
  }

  // Warm ambient reflection pool from street lamps and Tugu uplighting
  const ref = ctx.createRadialGradient(cx, G + 32 * u, 10 * u, cx, G + 55 * u, Math.max(w * 0.48, 320 * u));
  ref.addColorStop(0, 'rgba(255, 210, 128, 0.25)');
  ref.addColorStop(0.5, 'rgba(240, 120, 42, 0.08)');
  ref.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ref;
  ctx.fillRect(0, G, w, h - G + 120 * u);
}

/**
 * Draw the per-frame `cahaya` canvas:
 * - Subtle star twinkling
 * - Long-exposure vehicle light trails (red/yellow/white, lighter blending)
 * - Two iconic starburst street lamps (12-16 sharp rays pulsing gently)
 * - Warm flickering teplok lamp halo (landscape)
 * - Subtle firework bounce reflection tint (opacity max 0.25)
 * - Optional dimming veil when particle text displays (dims Tugu/lamps to ~55%)
 */
export function drawCahayaCanvas(
  ctx: CanvasRenderingContext2D,
  layout: TuguLayout,
  trails: LightTrail[],
  opts: {
    dt: number;
    timeSec: number;
    reducedMotion: boolean;
    dimStrength: number; // 0..0.45 when particle text displays
    glowColor: string | null;
    glowAlpha: number; // 0..0.25
    skyShiftY: number;
    skyScale: number;
    skyOffsetX: number;
    skyOffsetY: number;
    bgShiftY: number;
    midScale: number;
    bgOffsetX: number;
    bgOffsetY: number;
  }
): void {
  const { w, h, u, cx, groundY, fgGroundY } = layout;
  ctx.clearRect(0, 0, w, h);

  // 1. Far-plane twinkling stars (locked to langit transformOrigin 50% 100%)
  ctx.save();
  ctx.translate(cx + opts.skyOffsetX, h + opts.skyShiftY + opts.skyOffsetY);
  ctx.scale(opts.skyScale, opts.skyScale);
  ctx.translate(-cx, -h);
  const twinkleRand = mulberry32(424242);
  for (let i = 0; i < 18; i++) {
    const sx = twinkleRand() * w;
    const sy = twinkleRand() * groundY * 0.54;
    const phase = twinkleRand() * Math.PI * 2;
    const alpha = opts.reducedMotion ? 0.35 : 0.12 + 0.45 * (0.5 + 0.5 * Math.sin(opts.timeSec * (1.4 + (i % 3) * 0.6) + phase));
    ctx.fillStyle = `rgba(255, 244, 214, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, (1 + (i % 2) * 0.6), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Midground plane (locked to latar transformOrigin 50% 82% = groundY)
  ctx.save();
  ctx.translate(cx + opts.bgOffsetX, groundY + opts.bgShiftY + opts.bgOffsetY);
  ctx.scale(opts.midScale, opts.midScale);
  ctx.translate(-cx, -groundY);

  // 2. Long-exposure vehicle light trails between G and Gp
  const bandTop = groundY - 8 * u;
  const bandHeight = Math.max(24, fgGroundY - groundY + 12 * u);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const tr of trails) {
    if (!opts.reducedMotion) {
      tr.x += (tr.speed * opts.dt) / Math.max(320, w);
      if (tr.speed > 0 && tr.x > 1.35) tr.x = -tr.lenFrac - 0.15;
      if (tr.speed < 0 && tr.x + tr.lenFrac < -0.35) tr.x = 1.15;
    }

    const startX = tr.x * w;
    const lenPx = tr.lenFrac * w;
    const endX = startX + lenPx;
    const ty = bandTop + tr.yFrac * bandHeight;
    const lw = Math.max(1, tr.thicknessU * u);

    const grad = ctx.createLinearGradient(startX, ty, endX, ty);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(tr.speed > 0 ? 0.72 : 0.28, tr.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.globalAlpha = tr.alpha;
    ctx.strokeStyle = grad;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(startX, ty);
    ctx.lineTo(endX, ty);
    ctx.stroke();

    // Hot white inner streak core on thicker trails
    if (tr.thicknessU > 2.4) {
      ctx.globalAlpha = tr.alpha * 0.55;
      ctx.lineWidth = Math.max(0.8, lw * 0.32);
      ctx.beginPath();
      ctx.moveTo(startX + lenPx * 0.15, ty);
      ctx.lineTo(endX - lenPx * 0.15, ty);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. Two dramatic starburst street lamps (posts + sharp 14-ray diffraction stars!)
  drawStarburstLamp(ctx, layout.lampLeftX, layout.lampLeftY, groundY, 14, 72 * u, opts.timeSec, opts.reducedMotion, 0);
  drawStarburstLamp(ctx, layout.lampRightX, layout.lampRightY, groundY, 16, 108 * u, opts.timeSec, opts.reducedMotion, 1.3);

  // 4. Firework bounce reflection coloring Tugu, buildings & asphalt subtly (max 0.25)
  if (opts.glowColor && opts.glowAlpha > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const r = Math.max(w * 0.5, 420 * u);
    const g = ctx.createRadialGradient(layout.tuguX, groundY - 120 * u, 20 * u, layout.tuguX, groundY - 40 * u, r);
    g.addColorStop(0, opts.glowColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = Math.min(0.25, opts.glowAlpha);
    ctx.fillStyle = g;
    ctx.fillRect(-w * 0.2, -h * 0.2, w * 1.4, h * 1.6);
    ctx.restore();
  }

  ctx.restore();

  // 5. Full-viewport smooth dark veil dimming Tugu & lamps to ~55% when particle text displays
  if (opts.dimStrength > 0.01) {
    ctx.fillStyle = `rgba(3, 3, 5, ${Math.min(0.45, opts.dimStrength).toFixed(3)})`;
    ctx.fillRect(0, 0, w, h);
  }
}

const starburstCache = new Map<string, HTMLCanvasElement>();

function getStarburstSprite(rayCount: number, rayLen: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const rRounded = Math.max(24, Math.round(rayLen));
  const key = `${rayCount}_${rRounded}`;
  const existing = starburstCache.get(key);
  if (existing) return existing;

  const pad = Math.ceil(rRounded * 1.32);
  const size = pad * 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const cx = pad;
  const cy = pad;
  const halo = octx.createRadialGradient(cx, cy, 2, cx, cy, rRounded * 1.25);
  halo.addColorStop(0, 'rgba(255, 252, 232, 0.92)');
  halo.addColorStop(0.18, 'rgba(255, 241, 196, 0.48)');
  halo.addColorStop(0.55, 'rgba(255, 196, 92, 0.14)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  octx.fillStyle = halo;
  octx.beginPath();
  octx.arc(cx, cy, rRounded * 1.25, 0, Math.PI * 2);
  octx.fill();

  for (let i = 0; i < rayCount; i++) {
    const ang = (i / rayCount) * Math.PI * 2;
    const len = i % 2 === 0 ? rRounded : rRounded * 0.68;
    const tx = cx + Math.cos(ang) * len;
    const ty = cy + Math.sin(ang) * len;
    const grad = octx.createLinearGradient(cx, cy, tx, ty);
    grad.addColorStop(0, 'rgba(255, 250, 224, 0.85)');
    grad.addColorStop(0.45, 'rgba(255, 232, 166, 0.35)');
    grad.addColorStop(1, 'rgba(255, 220, 140, 0)');
    octx.strokeStyle = grad;
    octx.lineWidth = i % 2 === 0 ? 1.8 : 1.1;
    octx.beginPath();
    octx.moveTo(cx, cy);
    octx.lineTo(tx, ty);
    octx.stroke();
  }

  octx.fillStyle = '#FFFFFF';
  octx.beginPath();
  octx.arc(cx, cy, Math.max(3.5, rRounded * 0.075), 0, Math.PI * 2);
  octx.fill();

  if (starburstCache.size > 12) starburstCache.clear();
  starburstCache.set(key, off);
  return off;
}

function drawStarburstLamp(
  ctx: CanvasRenderingContext2D,
  lx: number,
  ly: number,
  groundY: number,
  rayCount: number,
  rayLen: number,
  timeSec: number,
  reducedMotion: boolean,
  phase: number
): void {
  // Slender dark steel post rising up from horizon
  ctx.fillStyle = '#18161A';
  ctx.fillRect(lx - 2, ly + 4, 4, Math.max(20, groundY - ly + 10));

  const pulse = reducedMotion ? 1 : 0.94 + 0.06 * Math.sin(timeSec * 1.9 + phase);
  const rot = reducedMotion ? 0 : Math.sin(timeSec * 0.25 + phase) * 0.015;
  const sprite = getStarburstSprite(rayCount, rayLen);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (sprite) {
    const drawSize = sprite.width * pulse;
    ctx.translate(lx, ly);
    if (rot !== 0) ctx.rotate(rot);
    ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  }
  ctx.restore();
}

/**
 * Draw foreground interactive props (`bola batu`, orange cat on stone sphere, angkringan,
 * teal bottle, coiled yellow fuse, "Korek Api" matchbox, hero 2027 batik rocket, and matchstick).
 */
export function drawForegroundProps(
  ctx: CanvasRenderingContext2D,
  layout: TuguLayout,
  state: ForegroundDrawState,
  fgShiftY: number
): void {
  const { w, h, u } = layout;
  ctx.clearRect(0, 0, w, h);

  // Foreground depth plane: shifts down faster & scales gently outward around bottom-center
  ctx.save();
  ctx.translate(layout.cx + state.fgOffsetX, layout.fgGroundY + fgShiftY + state.fgOffsetY);
  ctx.scale(state.fgScale, state.fgScale);
  ctx.translate(-layout.cx, -layout.fgGroundY);

  // 1. P1 Gerobak Angkringan (landscape only, with flickering warm teplok lamp)
  if (layout.showAngkringan) {
    drawAngkringan(ctx, layout.angkringanX, layout.angkringanY, u, state.timeSec, state.reducedMotion);
  }

  // 2. Textured speckled foreground stone sphere (`bola batu`, diameter 260u)
  drawBolaBatu(ctx, layout.stoneX, layout.stoneCenterY, layout.stoneRadius, u);

  // 3. Sleeping / startled orange cat right on top of the stone sphere!
  drawOrangeCat(ctx, layout.catX, layout.catY, u, state.catStartled);

  // 4. Translucent teal glass bottle
  drawGlassBottle(ctx, layout.rocketX, layout.bottleTopY, layout.bottleBottomY, layout.bottleWidth, u);

  // 5. Coiled yellow fuse (erased progressively from matchbox end toward rocket base)
  if (!state.rocketLaunched) {
    drawFuse(ctx, layout, state.fuseProgress, u);
  }

  // 6. "Korek Api" matchbox (original design, zero external brand)
  drawMatchbox(ctx, layout, state.showInteractiveMatch, u);

  ctx.restore();

  // 7. Hero rocket (follows true screen-space curved flight trajectory & apex hover wobble!)
  if (!state.rocketExploded) {
    drawHeroRocket(ctx, layout, state);
  }

  // 8. Draw fuse snap ring + draggable wooden matchstick ABOVE rocket & props
  if (state.showInteractiveMatch) {
    ctx.save();
    ctx.translate(layout.cx + state.fgOffsetX, layout.fgGroundY + fgShiftY + state.fgOffsetY);
    ctx.scale(state.fgScale, state.fgScale);
    ctx.translate(-layout.cx, -layout.fgGroundY);
    if (state.matchDragging) {
      ctx.save();
      ctx.strokeStyle = '#F6B21A';
      ctx.fillStyle = 'rgba(246, 178, 26, 0.2)';
      ctx.lineWidth = Math.max(2, 2.6 * u);
      ctx.setLineDash([6 * u, 4 * u]);
      ctx.beginPath();
      ctx.arc(layout.fuseTipX, layout.fuseTipY, 28 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawMatchstick(ctx, state, u);
    ctx.restore();
  }
}

function drawAngkringan(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  u: number,
  timeSec: number,
  reducedMotion: boolean
): void {
  const s = u * 0.92;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  const flicker = reducedMotion ? 0.92 : 0.84 + 0.16 * Math.sin(timeSec * 6.5) * Math.sin(timeSec * 2.3);
  const glow = ctx.createRadialGradient(0, -68, 4, 0, -68, 66);
  glow.addColorStop(0, `rgba(255, 240, 168, ${(0.88 * flicker).toFixed(2)})`);
  glow.addColorStop(0.4, `rgba(246, 178, 26, ${(0.38 * flicker).toFixed(2)})`);
  glow.addColorStop(1, 'rgba(232, 122, 12, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -68, 66, 0, Math.PI * 2);
  ctx.fill();

  // Spoked wooden wheel
  ctx.strokeStyle = '#3B2518';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(-38, -14, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-38, -28);
  ctx.lineTo(-38, 0);
  ctx.moveTo(-52, -14);
  ctx.lineTo(-24, -14);
  ctx.stroke();
  // Legs & wooden cart body
  ctx.fillStyle = '#5C3B24';
  ctx.fillRect(38, -32, 7, 32);
  ctx.fillStyle = '#7D4F30';
  ctx.fillRect(-56, -58, 112, 36);
  ctx.fillStyle = '#9A6540';
  ctx.fillRect(-56, -58, 112, 8);
  // Tray & ceret kettle
  ctx.fillStyle = '#A0AEC0';
  ctx.fillRect(-42, -70, 18, 12);
  ctx.strokeStyle = '#A0AEC0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-24, -66);
  ctx.lineTo(-16, -70);
  ctx.stroke();
  ctx.fillStyle = '#F2C76B';
  ctx.fillRect(18, -66, 26, 8);
  // Canopy & slanted tarpaulin roof
  ctx.fillStyle = '#4E311E';
  ctx.fillRect(-52, -114, 5, 58);
  ctx.fillRect(47, -114, 5, 58);
  ctx.fillStyle = '#2B3647';
  ctx.beginPath();
  ctx.moveTo(-68, -102);
  ctx.lineTo(68, -116);
  ctx.lineTo(62, -130);
  ctx.lineTo(-60, -116);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(233, 199, 102, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-64, -109);
  ctx.lineTo(64, -123);
  ctx.stroke();
  // Hanging teplok lamp
  ctx.strokeStyle = '#2D1B10';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -112);
  ctx.lineTo(0, -80);
  ctx.stroke();
  ctx.fillStyle = '#FFF3B8';
  ctx.beginPath();
  ctx.roundRect(-6, -80, 12, 14, 5);
  ctx.fill();
  ctx.fillStyle = '#5A3921';
  ctx.fillRect(-7, -67, 14, 5);
  // Stool
  ctx.fillStyle = '#8B5A36';
  ctx.fillRect(68, -18, 28, 5);
  ctx.fillStyle = '#5C3B24';
  ctx.fillRect(72, -13, 4, 13);
  ctx.fillRect(88, -13, 4, 13);

  ctx.restore();
}

const bolaBatuCache = new Map<string, HTMLCanvasElement>();

function getBolaBatuSprite(r: number, u: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const rr = Math.max(16, Math.round(r));
  const ur = Math.round(u * 100);
  const key = `${rr}_${ur}`;
  const existing = bolaBatuCache.get(key);
  if (existing) return existing;

  const pad = Math.ceil(rr + 8);
  const size = pad * 2;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const cx = pad;
  const cy = pad;
  octx.save();
  octx.beginPath();
  octx.arc(cx, cy, rr, 0, Math.PI * 2);
  octx.clip();

  const baseGrad = octx.createRadialGradient(cx, cy - rr * 0.72, rr * 0.1, cx, cy, rr * 1.15);
  baseGrad.addColorStop(0, '#B5B0A1');
  baseGrad.addColorStop(0.35, '#7A766A');
  baseGrad.addColorStop(0.82, '#35312D');
  baseGrad.addColorStop(1, '#1A1715');
  octx.fillStyle = baseGrad;
  octx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);

  const rand = mulberry32(990123);
  const speckCount = Math.min(480, Math.round(rr * 3.4));
  for (let i = 0; i < speckCount; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * rr * 0.98;
    const sx = cx + Math.cos(a) * d;
    const sy = cy + Math.sin(a) * d;
    const sz = (1.1 + rand() * 2.4) * Math.max(0.55, u * 0.85);
    octx.fillStyle =
      i % 3 === 0
        ? 'rgba(22, 19, 17, 0.58)'
        : i % 3 === 1
        ? 'rgba(228, 220, 200, 0.34)'
        : 'rgba(92, 86, 74, 0.52)';
    octx.beginPath();
    octx.arc(sx, sy, sz, 0, Math.PI * 2);
    octx.fill();
  }
  octx.restore();

  octx.save();
  octx.strokeStyle = 'rgba(255, 240, 198, 0.65)';
  octx.lineWidth = Math.max(1.5, 2.8 * u);
  octx.beginPath();
  octx.arc(cx, cy, rr - 1, Math.PI * 1.18, Math.PI * 1.82);
  octx.stroke();
  octx.restore();

  if (bolaBatuCache.size > 6) bolaBatuCache.clear();
  bolaBatuCache.set(key, off);
  return off;
}

function drawBolaBatu(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  u: number
): void {
  const sprite = getBolaBatuSprite(r, u);
  if (sprite) {
    ctx.drawImage(sprite, cx - sprite.width / 2, cy - sprite.height / 2);
  }
}

function drawOrangeCat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  u: number,
  startled: boolean
): void {
  const s = u * 0.88;
  ctx.save();
  ctx.translate(x + (startled ? -46 * u : 0), y + (startled ? -72 * u : 0));
  ctx.rotate(startled ? -0.28 : 0);
  ctx.scale(s, s);

  if (startled) {
    ctx.strokeStyle = '#E88B2E';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, -14);
    ctx.bezierCurveTo(-42, -12, -48, -38, -32, -44);
    ctx.stroke();
    ctx.fillStyle = '#F09436';
    ctx.beginPath();
    ctx.ellipse(0, -16, 22, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.lineTo(-24, 8);
    ctx.moveTo(-4, -5); ctx.lineTo(-8, 10);
    ctx.moveTo(12, -6); ctx.lineTo(22, 7);
    ctx.moveTo(18, -10); ctx.lineTo(30, 1);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(20, -26, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(12, -33); ctx.lineTo(14, -44); ctx.lineTo(21, -36);
    ctx.moveTo(22, -36); ctx.lineTo(28, -44); ctx.lineTo(30, -32);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(17, -27, 2.8, 0, Math.PI * 2);
    ctx.arc(24, -27, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1B1F32';
    ctx.beginPath();
    ctx.arc(17, -27, 1.3, 0, Math.PI * 2);
    ctx.arc(24, -27, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFF4C8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(20, -48); ctx.lineTo(20, -56);
    ctx.moveTo(32, -44); ctx.lineTo(39, -50);
    ctx.stroke();
  } else {
    // Peaceful curled orange cat
    ctx.strokeStyle = '#D9741A';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, -6);
    ctx.bezierCurveTo(-34, -6, -36, -20, -22, -20);
    ctx.stroke();
    ctx.fillStyle = '#F09436';
    ctx.beginPath();
    ctx.ellipse(0, -12, 22, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#C76114';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -23); ctx.quadraticCurveTo(-5, -16, -4, -10);
    ctx.moveTo(1, -24); ctx.quadraticCurveTo(4, -17, 5, -11);
    ctx.stroke();
    ctx.fillStyle = '#F09436';
    ctx.beginPath();
    ctx.arc(16, -13, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -20); ctx.lineTo(10, -29); ctx.lineTo(17, -22);
    ctx.moveTo(18, -22); ctx.lineTo(25, -29); ctx.lineTo(25, -19);
    ctx.fill();
    ctx.strokeStyle = '#3D220B';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(11, -13); ctx.quadraticCurveTo(13.5, -11, 16, -13);
    ctx.moveTo(19, -13); ctx.quadraticCurveTo(21.5, -11, 24, -13);
    ctx.stroke();
  }

  ctx.restore();
}

function drawGlassBottle(
  ctx: CanvasRenderingContext2D,
  bx: number,
  topY: number,
  botY: number,
  bw: number,
  u: number
): void {
  const half = bw / 2;
  const neckHalf = 17 * u;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(bx - neckHalf, topY);
  ctx.lineTo(bx + neckHalf, topY);
  ctx.lineTo(bx + neckHalf, topY + 46 * u);
  ctx.bezierCurveTo(bx + neckHalf, topY + 72 * u, bx + half, topY + 82 * u, bx + half, topY + 106 * u);
  ctx.lineTo(bx + half, botY - 12 * u);
  ctx.quadraticCurveTo(bx + half, botY, bx + half - 12 * u, botY);
  ctx.lineTo(bx - half + 12 * u, botY);
  ctx.quadraticCurveTo(bx - half, botY, bx - half, botY - 12 * u);
  ctx.lineTo(bx - half, topY + 106 * u);
  ctx.bezierCurveTo(bx - half, topY + 82 * u, bx - neckHalf, topY + 72 * u, bx - neckHalf, topY + 46 * u);
  ctx.closePath();

  const grad = ctx.createLinearGradient(bx - half, 0, bx + half, 0);
  grad.addColorStop(0, 'rgba(72, 162, 150, 0.72)');
  grad.addColorStop(0.32, 'rgba(130, 218, 204, 0.56)');
  grad.addColorStop(0.7, 'rgba(92, 186, 174, 0.52)');
  grad.addColorStop(1, 'rgba(54, 126, 120, 0.74)');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(220, 250, 245, 0.65)';
  ctx.lineWidth = Math.max(1.2, 2 * u);
  ctx.stroke();

  // Lip rim
  ctx.fillStyle = 'rgba(130, 215, 200, 0.8)';
  ctx.beginPath();
  ctx.roundRect(bx - 21 * u, topY - 4 * u, 42 * u, 9 * u, 3 * u);
  ctx.fill();

  // Crisp vertical glass reflection streak
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.lineWidth = Math.max(2, 4.5 * u);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx - 24 * u, topY + 106 * u);
  ctx.lineTo(bx - 24 * u, botY - 24 * u);
  ctx.stroke();

  ctx.restore();
}

function drawFuse(
  ctx: CanvasRenderingContext2D,
  layout: TuguLayout,
  fuseProgress: number,
  u: number
): void {
  const { fusePoints, fuseCumLengths, fuseTotalLength } = layout;
  const maxLen = Math.max(0, (1 - fuseProgress) * fuseTotalLength);
  if (maxLen <= 1) return;

  ctx.save();
  ctx.strokeStyle = '#E9C766';
  ctx.lineWidth = Math.max(3, 6 * u);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(fusePoints[0].x, fusePoints[0].y);
  for (let i = 1; i < fusePoints.length; i++) {
    if (fuseCumLengths[i] <= maxLen) {
      ctx.lineTo(fusePoints[i].x, fusePoints[i].y);
    } else {
      const tip = sampleFusePoint(layout, 1 - fuseProgress);
      ctx.lineTo(tip.x, tip.y);
      break;
    }
  }
  ctx.stroke();
  ctx.restore();
}

function drawMatchbox(
  ctx: CanvasRenderingContext2D,
  layout: TuguLayout,
  hideThirdStick: boolean,
  u: number
): void {
  const { matchboxX: x, matchboxTopY: y, matchboxWidth: bw, matchboxHeight: bh } = layout;
  ctx.save();
  ctx.translate(x, y);

  // Peeking matchsticks
  const drawPeekStick = (ox: number, oy: number, angDeg: number) => {
    ctx.save();
    ctx.translate(ox * u, oy * u);
    ctx.rotate((angDeg * Math.PI) / 180);
    ctx.fillStyle = '#E9CBA0';
    ctx.beginPath();
    ctx.roundRect(-3 * u, -24 * u, 6 * u, 42 * u, 2 * u);
    ctx.fill();
    ctx.fillStyle = '#C93326';
    ctx.beginPath();
    ctx.ellipse(0, -25 * u, 5.5 * u, 7.5 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawPeekStick(-20, -14, -12);
  drawPeekStick(-1, -18, -2);
  if (!hideThirdStick) drawPeekStick(17, -14, 9);

  // Inner tray
  ctx.fillStyle = '#F4E2C0';
  ctx.beginPath();
  ctx.roundRect(-bw / 2 + 4 * u, 0, bw - 8 * u, 18 * u, 2 * u);
  ctx.fill();

  // Outer red-orange box body with warm outline rim
  ctx.fillStyle = '#D9452B';
  ctx.strokeStyle = 'rgba(255, 224, 150, 0.36)';
  ctx.lineWidth = Math.max(1, 1.4 * u);
  ctx.beginPath();
  ctx.roundRect(-bw / 2, 10 * u, bw, bh - 10 * u, 6 * u);
  ctx.fill();
  ctx.stroke();

  // Gold top trim stripe
  ctx.fillStyle = '#F6B21A';
  ctx.beginPath();
  ctx.roundRect(-bw / 2, 10 * u, bw, 10 * u, 3 * u);
  ctx.fill();

  // Right striker strip
  ctx.fillStyle = '#6D2F28';
  ctx.beginPath();
  ctx.roundRect(bw / 2 - 12 * u, 20 * u, 12 * u, bh - 24 * u, 2 * u);
  ctx.fill();

  // Cream oval medallion featuring miniature Tugu Jogja
  ctx.fillStyle = '#F7E7B5';
  ctx.strokeStyle = '#F6B21A';
  ctx.lineWidth = Math.max(1.2, 2.2 * u);
  ctx.beginPath();
  ctx.ellipse(-4 * u, bh * 0.52, 26 * u, 33 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#D9452B';
  ctx.fillRect(-14 * u, bh * 0.56, 20 * u, 6 * u);
  ctx.fillRect(-10 * u, bh * 0.46, 12 * u, 10 * u);
  ctx.fillRect(-7 * u, bh * 0.34, 6 * u, 12 * u);
  ctx.beginPath();
  ctx.moveTo(-6.5 * u, bh * 0.34);
  ctx.lineTo(-4 * u, bh * 0.25);
  ctx.lineTo(-1.5 * u, bh * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#F6B21A';
  ctx.beginPath();
  ctx.arc(-4 * u, bh * 0.24, 2 * u, 0, Math.PI * 2);
  ctx.fill();

  // Matchbox label ("Korek Api")
  ctx.fillStyle = '#FFF3CF';
  ctx.font = `800 ${Math.max(7.5, Math.round(10.5 * u))}px "Nunito", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Korek Api', -4 * u, bh - 16 * u);

  ctx.restore();
}

function drawMatchstick(
  ctx: CanvasRenderingContext2D,
  state: ForegroundDrawState,
  u: number
): void {
  const { matchHeadX: hx, matchHeadY: hy, matchFlameActive, matchDragging, matchHintVisible, timeSec, reducedMotion } = state;
  const stickLen = 72 * u;
  const angleRad = ((matchDragging || matchFlameActive ? -42 : 12) * Math.PI) / 180;
  const tx = hx + Math.sin(angleRad) * stickLen;
  const ty = hy + Math.cos(angleRad) * stickLen;

  // Subtle pulsing left arrow hint before user grabs the match
  if (matchHintVisible && !matchDragging) {
    const nudge = reducedMotion ? 0 : Math.sin(timeSec * 3.6) * 6 * u;
    ctx.save();
    ctx.strokeStyle = '#FFF3C8';
    ctx.fillStyle = '#FFF3C8';
    ctx.lineWidth = Math.max(2, 3.6 * u);
    ctx.lineCap = 'round';
    const ax1 = hx - 24 * u - nudge;
    const ax2 = hx - 54 * u - nudge;
    const ay = hy + 10 * u;
    ctx.beginPath();
    ctx.moveTo(ax1, ay);
    ctx.lineTo(ax2, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax2 - 8 * u, ay);
    ctx.lineTo(ax2 + 4 * u, ay - 7 * u);
    ctx.lineTo(ax2 + 4 * u, ay + 7 * u);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Wood shaft
  ctx.save();
  ctx.strokeStyle = '#EAD1A6';
  ctx.lineWidth = Math.max(4, 7.2 * u);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(180, 140, 88, 0.5)';
  ctx.lineWidth = Math.max(1, 2 * u);
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(tx, ty);
  ctx.stroke();

  // Match head
  ctx.fillStyle = '#D93829';
  ctx.beginPath();
  ctx.arc(hx, hy, Math.max(5.5, 8.2 * u), 0, Math.PI * 2);
  ctx.fill();

  // Live glowing flame when lifted or ignited
  if (matchFlameActive) {
    const glow = ctx.createRadialGradient(hx, hy - 8 * u, 2 * u, hx, hy - 8 * u, 36 * u);
    glow.addColorStop(0, 'rgba(255, 251, 224, 0.96)');
    glow.addColorStop(0.4, 'rgba(246, 178, 26, 0.56)');
    glow.addColorStop(1, 'rgba(232, 122, 12, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(hx, hy - 8 * u, 36 * u, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#F6B21A';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 28 * u);
    ctx.bezierCurveTo(hx + 12 * u, hy - 12 * u, hx + 10 * u, hy + 2 * u, hx, hy + 3 * u);
    ctx.bezierCurveTo(hx - 10 * u, hy + 2 * u, hx - 12 * u, hy - 12 * u, hx, hy - 28 * u);
    ctx.fill();

    ctx.fillStyle = '#FFF8D6';
    ctx.beginPath();
    ctx.moveTo(hx, hy - 19 * u);
    ctx.bezierCurveTo(hx + 6 * u, hy - 9 * u, hx + 5 * u, hy - 1 * u, hx, hy);
    ctx.bezierCurveTo(hx - 5 * u, hy - 1 * u, hx - 6 * u, hy - 9 * u, hx, hy - 19 * u);
    ctx.fill();
  }
  ctx.restore();
}

const heroRocketBodyCache = new Map<string, { canvas: HTMLCanvasElement; originX: number; originY: number }>();

function getHeroRocketBodySprite(
  rocketWidth: number,
  rocketHeight: number,
  u: number
): { canvas: HTMLCanvasElement; originX: number; originY: number } | null {
  if (typeof document === 'undefined') return null;
  const key = `${Math.round(rocketWidth)}_${Math.round(rocketHeight)}_${Math.round(u * 100)}`;
  const existing = heroRocketBodyCache.get(key);
  if (existing) return existing;

  const padX = Math.ceil(rocketWidth + 32 * u);
  const padTop = Math.ceil(28 * u);
  const stickExt = Math.ceil(172 * u);
  const w = padX * 2;
  const h = Math.ceil(padTop + rocketHeight + stickExt);
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  if (!octx) return null;

  const rx = padX;
  const rTop = padTop;
  const rBot = padTop + rocketHeight;
  const rHalf = rocketWidth / 2;
  const coneH = 74 * u;
  const bodyTop = rTop + coneH;
  const bodyH = rBot - bodyTop;
  const rMidY = (rTop + rBot) / 2;

  // Wooden guiding stick extending down into glass bottle
  octx.fillStyle = '#C49A6C';
  octx.beginPath();
  octx.roundRect(rx - 4.5 * u, rBot - 4 * u, 9 * u, 164 * u, 2 * u);
  octx.fill();

  // Rocket body (red-orange gradient)
  const bGrad = octx.createLinearGradient(rx - rHalf, 0, rx + rHalf, 0);
  bGrad.addColorStop(0, '#F16A36');
  bGrad.addColorStop(0.48, '#D9452B');
  bGrad.addColorStop(1, '#A92C19');
  octx.fillStyle = bGrad;
  octx.beginPath();
  octx.roundRect(rx - rHalf, bodyTop, rocketWidth, bodyH, 3 * u);
  octx.fill();

  // Golden decorative stars on upper body
  octx.fillStyle = '#FFE69A';
  octx.beginPath();
  octx.arc(rx - 18 * u, bodyTop + 26 * u, 2.8 * u, 0, Math.PI * 2);
  octx.arc(rx + 19 * u, bodyTop + 34 * u, 2.4 * u, 0, Math.PI * 2);
  octx.arc(rx - 4 * u, bodyTop + 18 * u, 2.1 * u, 0, Math.PI * 2);
  octx.fill();

  // Diagonal teal & cream stripe band
  const bandY = bodyTop + bodyH * 0.56;
  const bandH = Math.min(34 * u, bodyH * 0.2);
  octx.save();
  octx.beginPath();
  octx.rect(rx - rHalf, bandY, rocketWidth, bandH);
  octx.clip();
  octx.fillStyle = '#F7E7B5';
  octx.fillRect(rx - rHalf, bandY, rocketWidth, bandH);
  octx.strokeStyle = '#2A9D8F';
  octx.lineWidth = 10 * u;
  for (let i = -3; i <= 4; i++) {
    octx.beginPath();
    octx.moveTo(rx - rHalf + i * 18 * u, bandY - 12 * u);
    octx.lineTo(rx - rHalf + i * 18 * u - 26 * u, bandY + bandH + 12 * u);
    octx.stroke();
  }
  octx.restore();

  // Cream label reading "2027"
  const lblY = bodyTop + bodyH * 0.28;
  const lblH = Math.min(44 * u, bodyH * 0.24);
  octx.fillStyle = '#F7E7B5';
  octx.fillRect(rx - rHalf, lblY, rocketWidth, lblH);
  octx.fillStyle = '#B93822';
  octx.font = `900 ${Math.max(10, Math.round(23 * u))}px "Fraunces", Georgia, serif`;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.fillText('2027', rx, lblY + lblH * 0.53);

  // Red base collar ring
  octx.fillStyle = '#C93822';
  octx.beginPath();
  octx.roundRect(rx - rHalf - 4 * u, rBot - 15 * u, rocketWidth + 8 * u, 15 * u, 4 * u);
  octx.fill();

  // Gold nose cone with delicate batik kawung overlay
  const cGrad = octx.createLinearGradient(rx - rHalf, 0, rx + rHalf, 0);
  cGrad.addColorStop(0, '#FFE184');
  cGrad.addColorStop(0.5, '#F6B21A');
  cGrad.addColorStop(1, '#D67A08');
  octx.save();
  octx.beginPath();
  octx.moveTo(rx, rTop);
  octx.lineTo(rx - rHalf - 6 * u, bodyTop);
  octx.lineTo(rx + rHalf + 6 * u, bodyTop);
  octx.closePath();
  octx.fillStyle = cGrad;
  octx.fill();
  octx.clip();
  octx.strokeStyle = 'rgba(156, 87, 5, 0.42)';
  octx.lineWidth = Math.max(0.8, 1.0 * u);
  const step = 14 * u;
  for (let gx = rx - rHalf - 10 * u; gx < rx + rHalf + 10 * u; gx += step) {
    for (let gy = rTop; gy < bodyTop + 10 * u; gy += step) {
      octx.beginPath();
      octx.ellipse(gx, gy, 3.2 * u, 1.8 * u, Math.PI / 4, 0, Math.PI * 2);
      octx.stroke();
      octx.beginPath();
      octx.ellipse(gx + step / 2, gy + step / 2, 3.2 * u, 1.8 * u, -Math.PI / 4, 0, Math.PI * 2);
      octx.stroke();
    }
  }
  octx.restore();

  // Warm edge rim stroke
  octx.strokeStyle = 'rgba(255, 232, 168, 0.46)';
  octx.lineWidth = Math.max(1, 1.5 * u);
  octx.beginPath();
  octx.moveTo(rx, rTop);
  octx.lineTo(rx - rHalf - 6 * u, bodyTop);
  octx.lineTo(rx - rHalf, bodyTop);
  octx.lineTo(rx - rHalf, rBot);
  octx.moveTo(rx, rTop);
  octx.lineTo(rx + rHalf + 6 * u, bodyTop);
  octx.lineTo(rx + rHalf, bodyTop);
  octx.lineTo(rx + rHalf, rBot);
  octx.stroke();

  if (heroRocketBodyCache.size > 6) heroRocketBodyCache.clear();
  const entry = { canvas: off, originX: rx, originY: rMidY };
  heroRocketBodyCache.set(key, entry);
  return entry;
}

function drawHeroRocket(
  ctx: CanvasRenderingContext2D,
  layout: TuguLayout,
  state: ForegroundDrawState
): void {
  const { rocketX: rx, rocketTipY: rTop, rocketBaseY: rBot, rocketWidth, u } = layout;
  const rHalf = rocketWidth / 2;
  const coneH = 74 * u;
  const bodyTop = rTop + coneH;
  const bodyH = rBot - bodyTop;
  const rMidY = (rTop + rBot) / 2;

  const isShaking = (state.ignitionActive || state.emberGlow > 0.15) && !state.reducedMotion;
  const vibAmp = state.emberGlow > 0.15 ? 1.4 + state.emberGlow * 2.2 : 1.8;
  const vibX = isShaking ? Math.sin(state.timeSec * 64) * vibAmp : 0;
  const vibY = isShaking ? Math.cos(state.timeSec * 52) * (vibAmp * 0.6) : 0;

  ctx.save();
  ctx.translate(state.rocketScreenX + vibX, state.rocketScreenY + vibY);
  ctx.rotate(state.rocketAngleRad);
  ctx.scale(state.rocketScale, state.rocketScale);
  ctx.translate(-rx, -rMidY);

  // Fast warm rim halo behind the rocket (shrinks proportionally with distance)
  const rimAlpha = 0.24 + state.emberGlow * 0.42;
  const rimRadius = Math.max(42, 130 * u);
  const rimGrad = ctx.createRadialGradient(rx, rMidY, 6 * u, rx, rMidY, rimRadius);
  rimGrad.addColorStop(0, `rgba(255, 224, 150, ${rimAlpha.toFixed(2)})`);
  rimGrad.addColorStop(0.55, `rgba(246, 178, 26, ${(rimAlpha * 0.35).toFixed(2)})`);
  rimGrad.addColorStop(1, 'rgba(246, 178, 26, 0)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(rx, rMidY, rimRadius, 0, Math.PI * 2);
  ctx.fill();

  // Exhaust flame cone during powered ignition / climb — fades cleanly to zero before apex!
  if (state.thrustAmount > 0.02) {
    const flicker = state.reducedMotion ? 1 : 0.86 + 0.28 * Math.sin(state.timeSec * 58);
    const flameLen = (state.rocketLaunched ? 185 : 108) * u * state.thrustAmount * flicker;
    const widthScale = 0.45 + 0.55 * state.thrustAmount;
    const fGrad = ctx.createLinearGradient(rx, rBot + 4 * u, rx, rBot + flameLen);
    fGrad.addColorStop(0, '#FFFFFF');
    fGrad.addColorStop(0.28, '#FFE17D');
    fGrad.addColorStop(0.68, '#E87A0C');
    fGrad.addColorStop(1, 'rgba(217, 69, 43, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(rx - 20 * u * widthScale, rBot + 4 * u);
    ctx.lineTo(rx + 20 * u * widthScale, rBot + 4 * u);
    ctx.lineTo(rx, rBot + flameLen);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(rx - 9 * u * widthScale, rBot + 4 * u);
    ctx.lineTo(rx + 9 * u * widthScale, rBot + 4 * u);
    ctx.lineTo(rx, rBot + flameLen * 0.62);
    ctx.closePath();
    ctx.fill();
  } else if (state.rocketLaunched && state.emberGlow > 0.05) {
    // Engine is OFF at apex: only a tiny dying orange ember dot glows at the nozzle!
    const emberR = (5 + state.emberGlow * 4) * u;
    const eGrad = ctx.createRadialGradient(rx, rBot + 3 * u, 0.5 * u, rx, rBot + 3 * u, emberR * 2.2);
    eGrad.addColorStop(0, 'rgba(255, 240, 185, 0.95)');
    eGrad.addColorStop(0.45, 'rgba(246, 140, 26, 0.55)');
    eGrad.addColorStop(1, 'rgba(232, 85, 12, 0)');
    ctx.fillStyle = eGrad;
    ctx.beginPath();
    ctx.arc(rx, rBot + 3 * u, emberR * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Blit cached rocket body, batik cone, stick & 2027 label
  const sprite = getHeroRocketBodySprite(rocketWidth, rBot - rTop, u);
  if (sprite) {
    ctx.drawImage(sprite.canvas, rx - sprite.originX, rMidY - sprite.originY);
  }

  // P1: Rolled wish scroll tied along right edge
  if (state.hasWish) {
    const sx = rx + rHalf + 5 * u;
    const sy = bodyTop + bodyH * 0.42;
    ctx.fillStyle = '#FFF7DE';
    ctx.strokeStyle = '#D9B76C';
    ctx.lineWidth = Math.max(1, 1.5 * u);
    ctx.beginPath();
    ctx.roundRect(sx - 2 * u, sy - 15 * u, 11 * u, 36 * u, 4 * u);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#D9452B';
    ctx.fillRect(sx - 3 * u, sy, 13 * u, 5 * u);
    if (state.wishScrollUnrolled) {
      ctx.strokeStyle = 'rgba(255, 242, 184, 0.9)';
      ctx.lineWidth = 5.5 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx + 9 * u, sy + 3 * u);
      ctx.bezierCurveTo(sx + 24 * u, sy + 14 * u, sx + 18 * u, sy + 32 * u, sx + 28 * u, sy + 48 * u);
      ctx.stroke();
    }
  }

  ctx.restore();
}
