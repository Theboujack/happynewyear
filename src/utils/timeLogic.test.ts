import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REAL_TARGET_MS,
  computeCameraParallax,
  computeManualElapsedT,
  computeRocketFlightState,
  computeSceneDepthShifts,
  computeServerOffset,
  computeTimelineSnapshot,
  formatCountdown,
  formatWibClock,
  getCelebrationPhase,
  getCountdownNumber,
  isWithinFuseSnapRadius,
  parseTestSecondsFromSearch,
  shouldExitPracticeForRealTarget,
} from './timeLogic';

test('REAL_TARGET_MS is strictly 2027-01-01T00:00:00+07:00 (2026-12-31T17:00:00Z)', () => {
  assert.equal(REAL_TARGET_MS, Date.parse('2026-12-31T17:00:00Z'));
  assert.equal(new Date(REAL_TARGET_MS).toISOString(), '2026-12-31T17:00:00.000Z');
});

test('formatWibClock always formats in Asia/Jakarta regardless of system timezone', () => {
  // 2026-12-31T17:00:00Z must display 00:00:00 WIB
  assert.equal(formatWibClock(Date.parse('2026-12-31T17:00:00Z')), '00:00:00');
  // 2026-12-31T16:59:45Z must display 23:59:45 WIB
  assert.equal(formatWibClock(Date.parse('2026-12-31T16:59:45Z')), '23:59:45');
});

test('formatCountdown calculates exact hours, minutes, seconds and clamps at zero', () => {
  const c1 = formatCountdown(3725000); // 1h 2m 5s
  assert.equal(c1.hours, 1);
  assert.equal(c1.minutes, 2);
  assert.equal(c1.seconds, 5);

  const c2 = formatCountdown(-5000);
  assert.equal(c2.hours, 0);
  assert.equal(c2.minutes, 0);
  assert.equal(c2.seconds, 0);
});

test('computeServerOffset ignores drift <= 2s and accepts drift > 2s', () => {
  const local = Date.parse('2026-12-31T16:00:00Z');
  assert.equal(computeServerOffset('Thu, 31 Dec 2026 16:00:01 GMT', local), 0);
  assert.equal(computeServerOffset('Thu, 31 Dec 2026 16:00:05 GMT', local), 5000);
  assert.equal(computeServerOffset(null, local), 0);
  assert.equal(computeServerOffset('invalid-date', local), 0);
});

test('parseTestSecondsFromSearch parses ?tes=15 safely', () => {
  assert.equal(parseTestSecondsFromSearch('?tes=15'), 15);
  assert.equal(parseTestSecondsFromSearch('?foo=1&tes=20'), 20);
  assert.equal(parseTestSecondsFromSearch('?tes=0'), null);
  assert.equal(parseTestSecondsFromSearch('?tes=abc'), null);
  assert.equal(parseTestSecondsFromSearch(''), null);
  assert.equal(parseTestSecondsFromSearch('?tes=2'), 5);
});

test('computeTimelineSnapshot enforces all screen state transitions accurately', () => {
  // First open well before T-15 -> GERBANG
  const sGate = computeTimelineSnapshot(-120, {
    gateDismissed: false,
    manualMode: false,
    isTestMode: false,
    isPracticeMode: false,
  });
  assert.equal(sGate.screen, 'GERBANG');

  // Auto dismiss gate at T-15 -> MENUNGGU
  const sAutoDismiss = computeTimelineSnapshot(-14.9, {
    gateDismissed: false,
    manualMode: false,
    isTestMode: false,
    isPracticeMode: false,
  });
  assert.equal(sAutoDismiss.screen, 'MENUNGGU');

  // T-10 -> HITUNG_10 with digit 10
  const s10 = computeTimelineSnapshot(-9.9, {
    gateDismissed: true,
    manualMode: false,
    isTestMode: false,
    isPracticeMode: false,
  });
  assert.equal(s10.screen, 'HITUNG_10');
  assert.equal(s10.countdownDigit, 10);

  // Mid-launch opened directly (-4s) -> LUNCUR with fuse burn active
  const sMidLaunch = computeTimelineSnapshot(-4.0, {
    gateDismissed: false,
    manualMode: false,
    isTestMode: false,
    isPracticeMode: false,
  });
  assert.equal(sMidLaunch.screen, 'LUNCUR');
  assert.equal(sMidLaunch.matchAtFuse, true);
  assert.ok(Math.abs(sMidLaunch.fuseProgress - 0.5) < 0.001);
  assert.equal(sMidLaunch.countdownDigit, 4);

  // Exact explosion at t=0 -> RAYAKAN + FLASH
  const sZero = computeTimelineSnapshot(0, {
    gateDismissed: true,
    manualMode: false,
    isTestMode: false,
    isPracticeMode: false,
  });
  assert.equal(sZero.screen, 'RAYAKAN');
  assert.equal(sZero.phase, 'FLASH');
  assert.equal(sZero.flashIntensity, 1);

  // After T+30s opened fresh -> MANUAL
  const sAfter = computeTimelineSnapshot(35, {
    gateDismissed: false,
    manualMode: false,
    isTestMode: false,
    isPracticeMode: false,
  });
  assert.equal(sAfter.screen, 'MANUAL');
});

test('getCelebrationPhase matches PRD section 6 exact schedule', () => {
  assert.equal(getCelebrationPhase(-0.1), 'NONE');
  assert.equal(getCelebrationPhase(0.0), 'FLASH');
  assert.equal(getCelebrationPhase(0.5), 'EXPLOSION');
  assert.equal(getCelebrationPhase(1.2), 'FORM_2026');
  assert.equal(getCelebrationPhase(2.5), 'BREAK_6');
  assert.equal(getCelebrationPhase(3.5), 'FORM_2027');
  assert.equal(getCelebrationPhase(4.8), 'SILVER_SCATTER');
  assert.equal(getCelebrationPhase(6.5), 'HAPPY_NEW_YEAR');
  assert.equal(getCelebrationPhase(10.0), 'SUGENG_WARSA');
  assert.equal(getCelebrationPhase(13.0), 'PERSONAL_GREETING');
  assert.equal(getCelebrationPhase(15.0), 'FINALE_READY');
});

test('getCountdownNumber returns 10..1 cleanly', () => {
  assert.equal(getCountdownNumber(-10.1), null);
  assert.equal(getCountdownNumber(-10.0), 10);
  assert.equal(getCountdownNumber(-6.5), 7);
  assert.equal(getCountdownNumber(-2.0), 2);
  assert.equal(getCountdownNumber(-0.2), 1);
  assert.equal(getCountdownNumber(0), null);
});

test('computeCameraParallax matches design.md shifts and rocket scale', () => {
  const start = computeCameraParallax(0);
  assert.equal(start.wallShiftPct, 0);
  assert.equal(start.bridgeShiftPct, 0);
  assert.equal(start.skyShiftPct, 0);
  assert.equal(start.rocketScale, 1);

  const end = computeCameraParallax(1);
  assert.equal(end.wallShiftPct, 30);
  assert.equal(end.bridgeShiftPct, 13);
  assert.equal(end.skyShiftPct, 4);
  assert.equal(end.rocketScale, 0.6);
});

test('computeManualElapsedT maps manual ignition cleanly onto main timeline', () => {
  assert.equal(computeManualElapsedT(1000, 1000), -6);
  assert.equal(computeManualElapsedT(5000, 1000), -2);
  assert.equal(computeManualElapsedT(7000, 1000), 0);
});

test('shouldExitPracticeForRealTarget returns true between T-15 and T+30', () => {
  assert.equal(shouldExitPracticeForRealTarget(REAL_TARGET_MS - 20000), false);
  assert.equal(shouldExitPracticeForRealTarget(REAL_TARGET_MS - 15000), true);
  assert.equal(shouldExitPracticeForRealTarget(REAL_TARGET_MS + 10000), true);
  assert.equal(shouldExitPracticeForRealTarget(REAL_TARGET_MS + 35000), false);
});

test('isWithinFuseSnapRadius checks 40px proximity accurately', () => {
  assert.equal(isWithinFuseSnapRadius(100, 100, 130, 120, 40), true);
  assert.equal(isWithinFuseSnapRadius(100, 100, 141, 100, 40), false);
});

test('computeRocketFlightState cuts thrust before apex, hovers with wobble, then explodes at t=0', () => {
  const rest = computeRocketFlightState(-3.0);
  assert.equal(rest.launched, false);
  assert.equal(rest.thrustAmount, 0);

  const climb = computeRocketFlightState(-1.2);
  assert.equal(climb.launched, true);
  assert.equal(climb.thrustAmount, 1);
  assert.ok(climb.pathProgress > 0.2 && climb.pathProgress < 0.95);
  assert.equal(climb.apexHover, false);
  assert.ok(climb.scale < rest.scale && climb.scale > 0.28);

  const apex = computeRocketFlightState(-0.35);
  assert.equal(apex.launched, true);
  assert.equal(apex.exploded, false);
  assert.equal(apex.thrustAmount, 0);
  assert.equal(apex.apexHover, true);
  assert.equal(apex.pathProgress, 1);
  assert.ok(apex.scale <= 0.3);
  assert.ok(Math.abs(apex.wobbleAngleRad) > 0.01);

  const boom = computeRocketFlightState(0);
  assert.equal(boom.exploded, true);
  assert.ok(boom.scale <= 0.3);
});

test('computeSceneDepthShifts separates sky, midground, and foreground parallax depth', () => {
  const idle = computeSceneDepthShifts(0, 1, -0.5, false);
  assert.ok(Math.abs(idle.fgOffsetX) > Math.abs(idle.midOffsetX));
  assert.ok(Math.abs(idle.midOffsetX) > Math.abs(idle.skyOffsetX));

  const end = computeSceneDepthShifts(1, 0, 0, false);
  assert.ok(end.fgShiftYFrac > end.midShiftYFrac);
  assert.ok(end.midShiftYFrac > end.skyShiftYFrac);
  assert.ok(end.skyScale > 1 && end.midScale > 1 && end.fgScale > end.midScale);
});
