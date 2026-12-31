export interface SceneLayoutConfig {
  isMobile: boolean;
  viewBox: string;
  width: number;
  height: number;
  rocketX: number;
  rocketTipY: number;
  rocketBaseY: number;
  rocketWidth: number;
  bottleX: number;
  bottleTopY: number;
  bottleBottomY: number;
  bottleWidth: number;
  matchboxX: number;
  matchboxY: number;
  matchboxWidth: number;
  matchboxHeight: number;
  matchRestHeadX: number;
  matchRestHeadY: number;
  fuseTipX: number;
  fuseTipY: number;
  fusePath: string;
  pylonX: number;
  pylonTopY: number;
  deckY: number;
  cableLeftStart: number;
  cableRightEnd: number;
  wallY: number;
  tuguX: number;
  tuguBaseY: number;
  tuguHeight: number;
  merapiPeakX: number;
  merapiPeakY: number;
  angkringanX: number;
  angkringanY: number;
  catX: number;
  catY: number;
  skylineScale: number;
}

export const DESKTOP_LAYOUT: SceneLayoutConfig = {
  isMobile: false,
  viewBox: '0 0 1600 1000',
  width: 1600,
  height: 1000,
  rocketX: 800,
  rocketTipY: 440,
  rocketBaseY: 710,
  rocketWidth: 75,
  bottleX: 800,
  bottleTopY: 700,
  bottleBottomY: 950,
  bottleWidth: 85,
  matchboxX: 1090,
  matchboxY: 820,
  matchboxWidth: 95,
  matchboxHeight: 132,
  matchRestHeadX: 1072,
  matchRestHeadY: 770,
  fuseTipX: 985,
  fuseTipY: 925,
  fusePath:
    'M 818 710 C 836 742, 850 775, 852 820 C 855 868, 852 920, 878 936 C 906 953, 944 944, 946 916 C 948 892, 916 888, 912 910 C 908 932, 942 940, 985 925',
  pylonX: 970,
  pylonTopY: 560,
  deckY: 860,
  cableLeftStart: 480,
  cableRightEnd: 1470,
  wallY: 930,
  tuguX: 360,
  tuguBaseY: 862,
  tuguHeight: 260,
  merapiPeakX: 260,
  merapiPeakY: 620,
  angkringanX: 430,
  angkringanY: 932,
  catX: 605,
  catY: 931,
  skylineScale: 1,
};

export const MOBILE_LAYOUT: SceneLayoutConfig = {
  isMobile: true,
  viewBox: '0 0 600 1200',
  width: 600,
  height: 1200,
  rocketX: 300,
  rocketTipY: 630,
  rocketBaseY: 900,
  rocketWidth: 74,
  bottleX: 300,
  bottleTopY: 892,
  bottleBottomY: 1138,
  bottleWidth: 82,
  matchboxX: 450,
  matchboxY: 1005,
  matchboxWidth: 84,
  matchboxHeight: 124,
  matchRestHeadX: 436,
  matchRestHeadY: 958,
  fuseTipX: 405,
  fuseTipY: 1112,
  fusePath:
    'M 316 900 C 332 938, 340 970, 342 1012 C 344 1060, 338 1108, 358 1122 C 378 1135, 396 1124, 392 1102 C 388 1084, 366 1086, 364 1103 C 362 1120, 382 1124, 405 1112',
  pylonX: 390,
  pylonTopY: 750,
  deckY: 1040,
  cableLeftStart: 30,
  cableRightEnd: 590,
  wallY: 1120,
  tuguX: 118,
  tuguBaseY: 1042,
  tuguHeight: 220,
  merapiPeakX: 145,
  merapiPeakY: 790,
  angkringanX: 72,
  angkringanY: 1122,
  catX: 196,
  catY: 1121,
  skylineScale: 0.9,
};

export interface StarSpec {
  cx: number;
  cy: number;
  r: number;
  dur: number;
  delay: number;
}

/**
 * Deterministic PRNG so 120 stars never flicker/relocate across renders.
 */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateStars(width: number, height: number, count = 120): StarSpec[] {
  const rand = mulberry32(20270101);
  const stars: StarSpec[] = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      cx: Math.round(rand() * width * 10) / 10,
      cy: Math.round(rand() * height * 0.72 * 10) / 10,
      r: Math.round((0.9 + rand() * 1.9) * 10) / 10,
      dur: Math.round((2.4 + rand() * 4.2) * 10) / 10,
      delay: Math.round(rand() * 5 * 10) / 10,
    });
  }
  return stars;
}

/**
 * Convert an SVG point (in viewBox coordinates) into screen CSS pixels
 * accounting for preserveAspectRatio="xMidYMax slice".
 */
export function svgPointToScreen(
  svgX: number,
  svgY: number,
  layout: SceneLayoutConfig,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number; scale: number } {
  const scale = Math.max(viewportWidth / layout.width, viewportHeight / layout.height);
  const renderedWidth = layout.width * scale;
  const renderedHeight = layout.height * scale;
  const offsetX = (viewportWidth - renderedWidth) / 2;
  const offsetY = viewportHeight - renderedHeight; // xMidYMax
  return {
    x: offsetX + svgX * scale,
    y: offsetY + svgY * scale,
    scale,
  };
}

/**
 * Convert screen CSS pixels back to SVG viewBox coordinates
 * accounting for preserveAspectRatio="xMidYMax slice".
 */
export function screenPointToSvg(
  screenX: number,
  screenY: number,
  layout: SceneLayoutConfig,
  viewportWidth: number,
  viewportHeight: number
): { x: number; y: number; scale: number } {
  const scale = Math.max(viewportWidth / layout.width, viewportHeight / layout.height);
  const renderedWidth = layout.width * scale;
  const renderedHeight = layout.height * scale;
  const offsetX = (viewportWidth - renderedWidth) / 2;
  const offsetY = viewportHeight - renderedHeight;
  return {
    x: (screenX - offsetX) / scale,
    y: (screenY - offsetY) / scale,
    scale,
  };
}
