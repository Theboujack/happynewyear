/**
 * Responsive layout geometry for the Tugu Jogja long-exposure night scene.
 * Strictly follows design.md section 4 formulas and proportions.
 */

export interface Point2D {
  x: number;
  y: number;
}

export interface TuguLayout {
  w: number;
  h: number;
  isPortrait: boolean;
  isShortLandscape: boolean;
  u: number;
  cx: number;
  /** Foot of Tugu Jogja and background buildings */
  groundY: number;
  /** Foreground baseline for bottle, matchbox, stone sphere, angkringan */
  fgGroundY: number;
  /** Tugu Jogja geometry (total height = 520u) */
  tuguX: number;
  tuguHeight: number;
  /** Combined bottle + rocket total height = 520u */
  rocketX: number;
  bottleBottomY: number;
  bottleTopY: number;
  bottleWidth: number;
  rocketBaseY: number;
  rocketTipY: number;
  rocketWidth: number;
  /** Matchbox ("Korek Api") */
  matchboxX: number;
  matchboxTopY: number;
  matchboxWidth: number;
  matchboxHeight: number;
  /** Resting draggable matchstick head */
  matchRestHeadX: number;
  matchRestHeadY: number;
  /** Fuse tip (where match touches) and sampled polyline from rocket base (0) to tip (1) */
  fuseTipX: number;
  fuseTipY: number;
  fusePoints: Point2D[];
  fuseCumLengths: number[];
  fuseTotalLength: number;
  /** Foreground speckled stone sphere (bola batu, diameter = 260u) */
  stoneX: number;
  stoneRadius: number;
  stoneCenterY: number;
  /** Sleeping orange cat resting on top of the stone sphere */
  catX: number;
  catY: number;
  /** Gerobak angkringan (landscape only) */
  showAngkringan: boolean;
  angkringanX: number;
  angkringanY: number;
  /** Two starburst street lamps */
  lampLeftX: number;
  lampLeftY: number;
  lampRightX: number;
  lampRightY: number;
}

function cubicBezier(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, t: number): Point2D {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

function buildFusePolyline(
  startX: number,
  startY: number,
  bottleRightX: number,
  fgGroundY: number,
  tipX: number,
  tipY: number,
  u: number
): { points: Point2D[]; cumLengths: number[]; totalLength: number } {
  const corridorW = Math.max(46 * u, tipX - bottleRightX);
  const loopCx = bottleRightX + corridorW * 0.5;
  // Segment 1: exit rocket base rightwards into the open gap and drop gently toward asphalt
  const seg1 = {
    p0: { x: startX, y: startY },
    p1: { x: bottleRightX + corridorW * 0.24, y: startY + 52 * u },
    p2: { x: bottleRightX + corridorW * 0.14, y: fgGroundY - 28 * u },
    p3: { x: bottleRightX + corridorW * 0.34, y: fgGroundY - 12 * u },
  };
  // Segment 2: clean coiled loop fully inside the open corridor between bottle & matchbox
  const seg2 = {
    p0: seg1.p3,
    p1: { x: loopCx + corridorW * 0.42, y: fgGroundY + 2 * u },
    p2: { x: loopCx + corridorW * 0.34, y: fgGroundY - 56 * u },
    p3: { x: loopCx - corridorW * 0.06, y: fgGroundY - 52 * u },
  };
  // Segment 3: emerge from loop out to the visible fuse tip just left of the matchbox
  const seg3 = {
    p0: seg2.p3,
    p1: { x: loopCx - corridorW * 0.28, y: fgGroundY - 48 * u },
    p2: { x: (loopCx + tipX) / 2 - 4 * u, y: fgGroundY - 6 * u },
    p3: { x: tipX, y: tipY },
  };

  const points: Point2D[] = [];
  const stepsPerSeg = 26;
  const segments = [seg1, seg2, seg3];
  for (let s = 0; s < segments.length; s++) {
    const seg = segments[s];
    const startIdx = s === 0 ? 0 : 1;
    for (let i = startIdx; i <= stepsPerSeg; i++) {
      points.push(cubicBezier(seg.p0, seg.p1, seg.p2, seg.p3, i / stepsPerSeg));
    }
  }

  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumLengths.push(total);
  }
  return { points, cumLengths, totalLength: total };
}

/**
 * Sample a point along the fuse polyline.
 * fraction = 0 is the rocket base, fraction = 1 is the matchbox tip.
 */
export function sampleFusePoint(layout: TuguLayout, fraction: number): Point2D {
  const clamped = Math.max(0, Math.min(1, fraction));
  const targetLen = clamped * layout.fuseTotalLength;
  const { fusePoints, fuseCumLengths } = layout;
  for (let i = 1; i < fuseCumLengths.length; i++) {
    if (fuseCumLengths[i] >= targetLen) {
      const segLen = Math.max(0.0001, fuseCumLengths[i] - fuseCumLengths[i - 1]);
      const localT = (targetLen - fuseCumLengths[i - 1]) / segLen;
      const a = fusePoints[i - 1];
      const b = fusePoints[i];
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
      };
    }
  }
  return fusePoints[fusePoints.length - 1] ?? { x: layout.fuseTipX, y: layout.fuseTipY };
}

export function computeTuguLayout(width: number, height: number): TuguLayout {
  const w = Math.max(320, width);
  const h = Math.max(320, height);
  const isPortrait = h > w;
  const isShortLandscape = !isPortrait && h < 500;
  const u = isPortrait ? Math.min(w / 600, h / 1100) : Math.min(h / 1000, w / 900);
  const cx = w / 2;
  const groundY = h * 0.82;
  const fgGroundY = h * 0.95;

  // Tugu center
  const tuguX = cx;
  const tuguHeight = 520 * u;

  // Foreground right: bottle + rocket (combined height 520u standing on Gp)
  // On portrait, keep enough corridor between bottle & matchbox so the coiled fuse shines cleanly!
  const rocketX = isPortrait ? cx + 60 * u : cx + 300 * u;
  const bottleBottomY = fgGroundY;
  const bottleHeight = 200 * u;
  const bottleTopY = bottleBottomY - bottleHeight;
  const bottleWidth = 84 * u;
  const rocketBaseY = bottleTopY + 6 * u;
  const rocketTipY = fgGroundY - 520 * u;
  const rocketWidth = 68 * u;

  // Foreground right: Matchbox ("Korek Api")
  const matchboxWidth = 96 * u;
  const matchboxHeight = 126 * u;
  const rawMatchboxX = isPortrait ? cx + 234 * u : cx + 460 * u;
  // Clamp gracefully inside very narrow viewports so right edge never clips
  const matchboxX = Math.min(rawMatchboxX, w - matchboxWidth / 2 - 8);
  const matchboxTopY = fgGroundY - matchboxHeight;

  // Resting draggable matchstick peeking from the matchbox
  const matchRestHeadX = matchboxX + 16 * u;
  const matchRestHeadY = matchboxTopY - 38 * u;

  // Fuse tip resting clearly visible in the open corridor to the left of the matchbox
  const fuseTipX = matchboxX - matchboxWidth / 2 - 14 * u;
  const fuseTipY = fgGroundY - 24 * u;
  const fuseData = buildFusePolyline(
    rocketX + 14 * u,
    rocketBaseY - 4 * u,
    rocketX + bottleWidth / 2,
    fgGroundY,
    fuseTipX,
    fuseTipY,
    u
  );

  // Foreground speckled stone sphere (bola batu, diameter 260u)
  const stoneX = isPortrait ? cx - 154 * u : cx - 80 * u;
  const stoneRadius = 130 * u;
  // Seat stone sphere nicely in bottom foreground so its rounded dome shines above the bottom edge
  const stoneCenterY = fgGroundY + stoneRadius * 0.42;
  // Cat sleeps comfortably right on top of the stone sphere dome!
  const catX = stoneX;
  const catY = stoneCenterY - stoneRadius + 4 * u;

  // Angkringan cart (landscape only)
  const showAngkringan = !isPortrait;
  const angkringanX = Math.max(92 * u, cx - 480 * u);
  const angkringanY = fgGroundY;

  // Two starburst street lamps (exact design.md §4 & §6)
  const lampLeftX = isPortrait ? 0.08 * w : 0.09 * w;
  const lampLeftY = 0.55 * h;
  const lampRightX = isPortrait ? 0.90 * w : 0.82 * w;
  const lampRightY = 0.40 * h;

  return {
    w,
    h,
    isPortrait,
    isShortLandscape,
    u,
    cx,
    groundY,
    fgGroundY,
    tuguX,
    tuguHeight,
    rocketX,
    bottleBottomY,
    bottleTopY,
    bottleWidth,
    rocketBaseY,
    rocketTipY,
    rocketWidth,
    matchboxX,
    matchboxTopY,
    matchboxWidth,
    matchboxHeight,
    matchRestHeadX,
    matchRestHeadY,
    fuseTipX,
    fuseTipY,
    fusePoints: fuseData.points,
    fuseCumLengths: fuseData.cumLengths,
    fuseTotalLength: fuseData.totalLength,
    stoneX,
    stoneRadius,
    stoneCenterY,
    catX,
    catY,
    showAngkringan,
    angkringanX,
    angkringanY,
    lampLeftX,
    lampLeftY,
    lampRightX,
    lampRightY,
  };
}
