export const REAL_TARGET_MS = Date.parse('2027-01-01T00:00:00+07:00'); // 2026-12-31T17:00:00Z
export const AUTO_DISMISS_GATE_S = -15;
export const COUNTDOWN_START_S = -10;
export const LAUNCH_SEQUENCE_START_S = -6.5;
export const FUSE_START_S = -6.0;
export const IGNITION_START_S = -2.5;
export const ROCKET_LIFTOFF_S = -2.0;
export const MANUAL_AFTER_TARGET_S = 30;

export const TIMELINE_EVENTS = {
  PRE_ALERT: -60,
  GIANT_COUNTDOWN: -10,
  MATCH_APPROACH: -6.5,
  FUSE_BURN: -6.0,
  IGNITION: -2.5,
  LIFTOFF: -2.0,
  EXPLOSION: 0,
  TEXT_2026: 1.0,
  HIT_SIX: 2.2,
  TEXT_2027: 3.0,
  SILVER_SCATTER: 4.5,
  HAPPY_NEW_YEAR: 5.5,
  SUGENG_WARSA: 9.0,
  PERSONAL_GREETING: 12.5,
  END_BUTTONS: 15.0,
} as const;

export type ScreenState =
  | 'GERBANG'
  | 'MENUNGGU'
  | 'HITUNG_10'
  | 'LUNCUR'
  | 'RAYAKAN'
  | 'MANUAL';

export type CelebrationPhase =
  | 'NONE'
  | 'FLASH'
  | 'EXPLOSION'
  | 'FORM_2026'
  | 'BREAK_6'
  | 'FORM_2027'
  | 'SILVER_SCATTER'
  | 'HAPPY_NEW_YEAR'
  | 'SUGENG_WARSA'
  | 'PERSONAL_GREETING'
  | 'FINALE_READY';

export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalHours: number;
  remainingMs: number;
}

export interface TimelineSnapshot {
  t: number; // seconds relative to target (now - target)
  screen: ScreenState;
  phase: CelebrationPhase;
  preAlert: boolean;
  countdownDigit: number | null; // 10..1
  matchAutoProgress: number; // 0..1 (-6.5 to -6.0)
  matchAtFuse: boolean;
  fuseProgress: number; // 0..1 (-6.0 to -2.0)
  ignitionActive: boolean; // -2.5 to 0
  rocketLaunchProgress: number; // 0..1 (-2.0 to 0)
  rocketEasedProgress: number; // ease-in
  rocketScale: number; // 1 -> 0.6
  flashIntensity: number; // 0..1 (0 to 0.35s)
  shockwaveProgress: number; // 0..1 (0 to 0.85s)
  showEndButtons: boolean;
  catStartled: boolean;
  wishScrollUnrolled: boolean;
}

export interface CameraParallax {
  wallShiftPct: number; // 0..30%
  bridgeShiftPct: number; // 0..13%
  skyShiftPct: number; // 0..4%
  tuguShiftPct: number; // 0..8%
  rocketRisePct: number; // 0..56%
  rocketScale: number; // 1..0.6
  cloudProgress: number; // 0..1
}

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

export function easeInQuad(t: number): number {
  const c = clamp01(t);
  return c * c;
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Compute server offset from HTTP Date header.
 * Only apply if absolute difference exceeds 2000ms (header has 1s resolution).
 */
export function computeServerOffset(
  serverDateHeader: string | null,
  localNowMs: number
): number {
  if (!serverDateHeader) return 0;
  const parsed = Date.parse(serverDateHeader);
  if (!Number.isFinite(parsed)) return 0;
  const diff = parsed - localNowMs;
  return Math.abs(diff) > 2000 ? diff : 0;
}

/**
 * Parse ?tes=15 query parameter (bounded safely between 5 and 120 seconds).
 */
export function parseTestSecondsFromSearch(search: string): number | null {
  try {
    const params = new URLSearchParams(search);
    const raw = params.get('tes');
    if (raw === null || raw.trim() === '') return null;
    const num = Number(raw);
    if (!Number.isFinite(num) || num <= 0) return null;
    return Math.max(5, Math.min(120, Math.round(num)));
  } catch {
    return null;
  }
}

export function formatCountdown(remainingMs: number): CountdownParts {
  const clamped = Math.max(0, Math.floor(remainingMs));
  const totalSeconds = Math.ceil(clamped / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const totalHours = Math.floor(totalSeconds / 3600);
  const hours = totalHours % 24;
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return { days, hours, minutes, seconds, totalHours, remainingMs: clamped };
}

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function formatWibClock(nowMs: number): string {
  try {
    const formatter = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    return formatter.format(new Date(nowMs)).replace(/\./g, ':');
  } catch {
    const d = new Date(nowMs + 7 * 3600 * 1000);
    return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}:${pad2(d.getUTCSeconds())}`;
  }
}

export function getCountdownNumber(t: number): number | null {
  if (t < COUNTDOWN_START_S || t >= 0) return null;
  const num = Math.ceil(-t);
  if (num >= 1 && num <= 10) return num;
  return null;
}

export function getCelebrationPhase(t: number): CelebrationPhase {
  if (t < 0) return 'NONE';
  if (t < 0.35) return 'FLASH';
  if (t < 1.0) return 'EXPLOSION';
  if (t < 2.2) return 'FORM_2026';
  if (t < 3.0) return 'BREAK_6';
  if (t < 4.5) return 'FORM_2027';
  if (t < 5.5) return 'SILVER_SCATTER';
  if (t < 9.0) return 'HAPPY_NEW_YEAR';
  if (t < 12.5) return 'SUGENG_WARSA';
  if (t < 15.0) return 'PERSONAL_GREETING';
  return 'FINALE_READY';
}

export function computeTimelineSnapshot(
  t: number,
  options: {
    gateDismissed: boolean;
    manualMode: boolean;
    isTestMode: boolean;
    isPracticeMode: boolean;
    forceSkipGate?: boolean;
  }
): TimelineSnapshot {
  const { gateDismissed, manualMode, isTestMode, isPracticeMode, forceSkipGate } = options;

  let screen: ScreenState;

  // Mid-launch or active celebration always jumps directly into the timeline
  if (!isPracticeMode && t >= LAUNCH_SEQUENCE_START_S && t < MANUAL_AFTER_TARGET_S) {
    screen = t < 0 ? 'LUNCUR' : 'RAYAKAN';
  } else if (manualMode || isPracticeMode) {
    screen = 'MANUAL';
  } else if (!isPracticeMode && t >= MANUAL_AFTER_TARGET_S) {
    // Opened more than 30 seconds after 1 Jan 2027 00:00 WIB
    screen = 'MANUAL';
  } else if (!gateDismissed && !forceSkipGate && !isTestMode && t < AUTO_DISMISS_GATE_S) {
    screen = 'GERBANG';
  } else if (t < COUNTDOWN_START_S) {
    screen = 'MENUNGGU';
  } else if (t < LAUNCH_SEQUENCE_START_S) {
    screen = 'HITUNG_10';
  } else if (t < 0) {
    screen = 'LUNCUR';
  } else {
    screen = 'RAYAKAN';
  }

  const preAlert = t >= TIMELINE_EVENTS.PRE_ALERT && t < COUNTDOWN_START_S;
  const countdownDigit = screen === 'HITUNG_10' || screen === 'LUNCUR' ? getCountdownNumber(t) : null;
  const matchAutoProgress = clamp01((t - LAUNCH_SEQUENCE_START_S) / 0.5);
  const matchAtFuse = t >= FUSE_START_S && t < ROCKET_LIFTOFF_S;
  const fuseProgress = clamp01((t - FUSE_START_S) / (ROCKET_LIFTOFF_S - FUSE_START_S));
  const ignitionActive = t >= IGNITION_START_S && t < 0;
  const rocketLaunchProgress = clamp01((t - ROCKET_LIFTOFF_S) / (0 - ROCKET_LIFTOFF_S));
  const rocketEasedProgress = easeInCubic(rocketLaunchProgress);
  const rocketScale = 1 - 0.4 * rocketEasedProgress;

  // Flash fades smoothly over 0.35s
  const flashIntensity = t >= 0 && t < 0.35 ? Math.pow(1 - t / 0.35, 1.4) : 0;
  const shockwaveProgress = t >= 0 && t < 0.9 ? clamp01(t / 0.9) : 0;

  const phase = getCelebrationPhase(t);
  const showEndButtons = t >= TIMELINE_EVENTS.END_BUTTONS;
  const catStartled = t >= IGNITION_START_S && t < 1.2;
  const wishScrollUnrolled = t >= ROCKET_LIFTOFF_S && t < 0.5;

  return {
    t,
    screen,
    phase,
    preAlert,
    countdownDigit,
    matchAutoProgress,
    matchAtFuse,
    fuseProgress,
    ignitionActive,
    rocketLaunchProgress,
    rocketEasedProgress,
    rocketScale,
    flashIntensity,
    shockwaveProgress,
    showEndButtons,
    catStartled,
    wishScrollUnrolled,
  };
}

export function computeCameraParallax(launchProgress: number): CameraParallax {
  const eased = easeInCubic(launchProgress);
  return {
    wallShiftPct: eased * 30,
    bridgeShiftPct: eased * 13,
    skyShiftPct: eased * 4,
    tuguShiftPct: eased * 8,
    rocketRisePct: eased * 54,
    rocketScale: 1 - 0.4 * eased,
    cloudProgress: clamp01((launchProgress - 0.1) / 0.85),
  };
}

/**
 * Determine whether practice mode must yield immediately to the real countdown.
 * PRD section 8: "Otomatis berhenti dan kembali ke countdown pada T-15 detik."
 */
export function shouldExitPracticeForRealTarget(realNowMs: number): boolean {
  const tReal = (realNowMs - REAL_TARGET_MS) / 1000;
  return tReal >= AUTO_DISMISS_GATE_S && tReal < MANUAL_AFTER_TARGET_S;
}

/**
 * Manual launch elapsed seconds mapped to the same timeline anchored at explosion (t=0).
 * When a user lights the fuse manually at manualLitAtMs, fuse burns 4s, rocket lifts at +4s (0.5s after ignition), explodes at +6s.
 */
export function computeManualElapsedT(nowMs: number, manualLitAtMs: number): number {
  const elapsedSinceLit = (nowMs - manualLitAtMs) / 1000;
  // Map lit=0 -> t=-6.0 so the entire celebration matches the automatic schedule
  return FUSE_START_S + elapsedSinceLit;
}

/**
 * Compute SVG/pixel distance for match head snapping to fuse tip.
 */
export function isWithinFuseSnapRadius(
  headX: number,
  headY: number,
  tipX: number,
  tipY: number,
  radiusPx = 40
): boolean {
  const dx = headX - tipX;
  const dy = headY - tipY;
  return dx * dx + dy * dy <= radiusPx * radiusPx;
}

export interface RocketFlightState {
  launched: boolean;
  exploded: boolean;
  /** 0..1 progress along curved flight Bezier to the sky apex */
  pathProgress: number;
  /** 0..1 thruster flame intensity beneath rocket (cuts out before apex!) */
  thrustAmount: number;
  /** True during final ~0.58s before t=0 when engine stops and rocket hovers/wobbles */
  apexHover: boolean;
  /** Gentle rocking angle (rad) while stalled at apex */
  wobbleAngleRad: number;
  /** Subtle normalized vertical float/shudder at apex */
  wobbleYNorm: number;
  /** Normalized 0..1 velocity intensity for speed lines */
  speedIntensity: number;
  /** 0..1 subtle golden ember glow inside nose/body right before burst */
  emberGlow: number;
  /** Visual perspective scale (1.0 -> 0.28) */
  scale: number;
}

/**
 * Pure physics-inspired rocket flight schedule mapped cleanly onto [-2.0, 0.0]:
 * - [-2.5, -2.0): pre-ignition glow inside bottle
 * - [-2.0, -0.58): curved powered ascent up to sky apex, flame cuts out at -0.50
 * - [-0.58, 0.0): engine off, rocket hangs & wobbles gently at apex before detonating at t=0
 */
export function computeRocketFlightState(t: number): RocketFlightState {
  if (t >= 0) {
    return {
      launched: true,
      exploded: true,
      pathProgress: 1,
      thrustAmount: 0,
      apexHover: false,
      wobbleAngleRad: 0,
      wobbleYNorm: 0,
      speedIntensity: 0,
      emberGlow: 1,
      scale: 0.28,
    };
  }

  if (t < ROCKET_LIFTOFF_S) {
    const preIgn = t >= IGNITION_START_S;
    return {
      launched: false,
      exploded: false,
      pathProgress: 0,
      thrustAmount: preIgn ? clamp01((t - IGNITION_START_S) / 0.3) : 0,
      apexHover: false,
      wobbleAngleRad: 0,
      wobbleYNorm: 0,
      speedIntensity: 0,
      emberGlow: 0,
      scale: 1,
    };
  }

  // Powered ascent: -2.0s .. -0.58s (1.42s)
  const ascentDuration = 1.42;
  const flightU = clamp01((t - ROCKET_LIFTOFF_S) / ascentDuration);
  // Smooth start out of bottle, rapid climb, then natural deceleration to stall at apex
  const pathProgress = Math.pow(Math.sin((flightU * Math.PI) / 2), 1.32);

  // Flame cuts out smoothly between t = -0.72 and t = -0.50 ("api dibawah mati")
  const thrustAmount =
    t < -0.72 ? 1 : t < -0.5 ? clamp01((-0.5 - t) / 0.22) : 0;

  const speedIntensity = flightU < 1 ? Math.sin(flightU * Math.PI) : 0;

  // Apex hover & wobble: -0.58s .. 0.0s
  const apexHover = t >= -0.58;
  const apexU = apexHover ? clamp01((t + 0.58) / 0.58) : 0;
  const wobbleAngleRad = apexHover
    ? Math.sin(apexU * Math.PI * 3.4) * (0.14 - apexU * 0.035)
    : 0;
  const wobbleYNorm = apexHover
    ? -0.014 * Math.sin(apexU * Math.PI) + 0.0028 * Math.sin(apexU * 19)
    : 0;
  const emberGlow = apexHover ? clamp01((t + 0.38) / 0.38) : 0;
  // Strong perspective shrink so the rocket visibly recedes far up into the night sky
  const scale = 1 - 0.72 * Math.pow(pathProgress, 0.92);

  return {
    launched: true,
    exploded: false,
    pathProgress,
    thrustAmount,
    apexHover,
    wobbleAngleRad,
    wobbleYNorm,
    speedIntensity,
    emberGlow,
    scale,
  };
}

export interface SceneDepthShifts {
  skyShiftYFrac: number;
  skyScale: number;
  skyOffsetX: number;
  skyOffsetY: number;
  midShiftYFrac: number;
  midScale: number;
  midOffsetX: number;
  midOffsetY: number;
  fgShiftYFrac: number;
  fgScale: number;
  fgOffsetX: number;
  fgOffsetY: number;
}

/**
 * Multi-plane 3D depth parallax shifts across sky, midground Tugu, and foreground props.
 */
export function computeSceneDepthShifts(
  launchProgress: number,
  pointerNormX = 0,
  pointerNormY = 0,
  reducedMotion = false
): SceneDepthShifts {
  const p = clamp01(launchProgress);
  const eased = Math.pow(Math.sin((p * Math.PI) / 2), 1.35);
  const px = reducedMotion ? 0 : Math.max(-1, Math.min(1, pointerNormX));
  const py = reducedMotion ? 0 : Math.max(-1, Math.min(1, pointerNormY));

  return {
    skyShiftYFrac: eased * 0.085,
    skyScale: 1 + eased * 0.14,
    skyOffsetX: px * 1.5,
    skyOffsetY: py * 1.0,
    midShiftYFrac: eased * 0.28,
    midScale: 1 + eased * 0.16,
    midOffsetX: px * 4.5,
    midOffsetY: py * 2.5,
    fgShiftYFrac: eased * 0.48,
    fgScale: 1 + eased * 0.26,
    fgOffsetX: px * 12,
    fgOffsetY: py * 6,
  };
}

