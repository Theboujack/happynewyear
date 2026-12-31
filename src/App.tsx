import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { TopControls } from './components/TopControls';
import { GateOverlay } from './components/GateOverlay';
import { audioEngine } from './utils/audioEngine';
import { ParticleEngine } from './utils/particleEngine';
import { downloadGreetingCardPng } from './utils/greetingCard';
import {
  computeTuguLayout,
  sampleFusePoint,
} from './utils/tuguLayout';
import {
  LightTrail,
  createLightTrails,
  drawCahayaCanvas,
  drawForegroundProps,
  drawLangitCanvas,
  drawLatarCanvas,
} from './utils/tuguCanvasRenderer';
import {
  loadMutedPreference,
  loadSavedProfile,
  saveMutedPreference,
  saveProfile,
} from './utils/storage';
import {
  REAL_TARGET_MS,
  ScreenState,
  TimelineSnapshot,
  computeManualElapsedT,
  computeRocketFlightState,
  computeSceneDepthShifts,
  computeServerOffset,
  computeTimelineSnapshot,
  formatCountdown,
  formatWibClock,
  isWithinFuseSnapRadius,
  pad2,
  parseTestSecondsFromSearch,
  shouldExitPracticeForRealTarget,
} from './utils/timeLogic';

interface WakeLockSentinelLike {
  release: () => Promise<void>;
}

export default function App() {
  // Viewport dimensions & responsive Tugu Jogja layout (design.md section 4)
  const [viewport, setViewport] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  const layout = useMemo(() => computeTuguLayout(viewport.w, viewport.h), [viewport.w, viewport.h]);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  // Profile & preferences
  const [profile, setProfile] = useState(() => loadSavedProfile());
  const [draftNama, setDraftNama] = useState(profile.nama);
  const [draftHarapan, setDraftHarapan] = useState(profile.harapan);
  const [editingProfile, setEditingProfile] = useState(false);
  const [muted, setMuted] = useState(() => loadMutedPreference());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Server offset (from HEAD Date header if drift > 2s)
  const serverOffsetRef = useRef(0);

  // Mode flags
  const initialTestSec = useMemo(
    () => (typeof window !== 'undefined' ? parseTestSecondsFromSearch(window.location.search) : null),
    []
  );
  const initialSkipGate = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' || initialTestSec !== null;
  }, [initialTestSec]);

  const [gateDismissed, setGateDismissed] = useState(initialSkipGate);
  const [isTestMode, setIsTestMode] = useState(initialTestSec !== null);
  const [testTargetMs, setTestTargetMs] = useState<number | null>(() =>
    initialTestSec !== null ? Date.now() + initialTestSec * 1000 : null
  );
  const [isPracticeMode, setIsPracticeMode] = useState(false);
  const [manualMode, setManualMode] = useState(false);

  // Manual match & fuse ignition state
  const [manualLitAtMs, setManualLitAtMs] = useState<number | null>(null);
  const [matchLifted, setMatchLifted] = useState(false);
  const [matchDragging, setMatchDragging] = useState(false);
  const [finalePlayed, setFinalePlayed] = useState(false);
  const [matchPosPx, setMatchPosPx] = useState<{ x: number; y: number }>(() => ({
    x: layout.matchRestHeadX,
    y: layout.matchRestHeadY,
  }));
  const matchPosRef = useRef(matchPosPx);
  matchPosRef.current = matchPosPx;

  // Throttled UI state driven by rAF clock
  const [uiSnapshot, setUiSnapshot] = useState<{
    screen: ScreenState;
    phase: TimelineSnapshot['phase'];
    t: number;
    countdownDigit: number | null;
    preAlert: boolean;
    hours: string;
    minutes: string;
    seconds: string;
    wibTime: string;
    showDays: number;
    showEndButtons: boolean;
    catStartled: boolean;
    wishScrollUnrolled: boolean;
    fuseProgress: number;
    ignitionActive: boolean;
    rocketLaunched: boolean;
    rocketExploded: boolean;
    finaleActive: boolean;
    finaleTextVisible: boolean;
  }>(() => ({
    screen: initialSkipGate ? 'MENUNGGU' : 'GERBANG',
    phase: 'NONE',
    t: -100,
    countdownDigit: null,
    preAlert: false,
    hours: '00',
    minutes: '00',
    seconds: '00',
    wibTime: '00:00:00',
    showDays: 0,
    showEndButtons: false,
    catStartled: false,
    wishScrollUnrolled: false,
    fuseProgress: 0,
    ignitionActive: false,
    rocketLaunched: false,
    rocketExploded: false,
    finaleActive: false,
    finaleTextVisible: false,
  }));

  // DOM & Engine refs (4 layered canvases: langit, latar, cahaya, props + pesta ParticleEngine)
  const rootRef = useRef<HTMLDivElement | null>(null);
  const langitCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const latarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cahayaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const trailsRef = useRef<LightTrail[]>(createLightTrails(layout.isPortrait));
  const lastIsPortraitRef = useRef(layout.isPortrait);
  const dimStrengthRef = useRef(0);
  const pointerTargetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pointerNormRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const wakeLockRef = useRef<WakeLockSentinelLike | null>(null);

  // Audio one-shot guards stored in refs so they don't re-trigger inside rAF
  const lastTickDigitRef = useRef<number | null>(null);
  const matchStrikePlayedRef = useRef(false);
  const fuseSizzleActiveRef = useRef(false);
  const whistlePlayedRef = useRef(false);

  // Mutable state refs mirrored for stable rAF loop
  const stateRef = useRef({
    gateDismissed,
    isTestMode,
    testTargetMs,
    isPracticeMode,
    manualMode,
    manualLitAtMs,
    matchLifted,
    matchDragging,
    hasWish: profile.harapan.trim().length > 0,
    reducedMotion,
    forceSkipGate: initialSkipGate,
  });
  stateRef.current = {
    gateDismissed,
    isTestMode,
    testTargetMs,
    isPracticeMode,
    manualMode,
    manualLitAtMs,
    matchLifted,
    matchDragging,
    hasWish: profile.harapan.trim().length > 0,
    reducedMotion,
    forceSkipGate: initialSkipGate,
  };

  // Sync audio mute state
  useEffect(() => {
    audioEngine.setMuted(muted);
    saveMutedPreference(muted);
  }, [muted]);

  // Listen to prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mq.matches);
      engineRef.current?.setReducedMotion(mq.matches);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  // ResizeObserver redraws static latar canvas and recalculates ParticleEngine text cache
  // without ever resetting countdown or animation state.
  useEffect(() => {
    const syncSizes = (w: number, h: number) => {
      const safeW = Math.max(1, Math.round(w));
      const safeH = Math.max(1, Math.round(h));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      setViewport({ w: safeW, h: safeH });

      const nextLayout = computeTuguLayout(safeW, safeH);
      layoutRef.current = nextLayout;

      if (nextLayout.isPortrait !== lastIsPortraitRef.current) {
        lastIsPortraitRef.current = nextLayout.isPortrait;
        trailsRef.current = createLightTrails(nextLayout.isPortrait);
      }

      const prepCanvas = (el: HTMLCanvasElement | null) => {
        if (!el) return null;
        el.width = Math.round(safeW * dpr);
        el.height = Math.round(safeH * dpr);
        el.style.width = `${safeW}px`;
        el.style.height = `${safeH}px`;
        const ctx = el.getContext('2d');
        if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        return ctx;
      };

      const langitCtx = prepCanvas(langitCanvasRef.current);
      if (langitCtx) {
        drawLangitCanvas(langitCtx, nextLayout);
      }
      const latarCtx = prepCanvas(latarCanvasRef.current);
      if (latarCtx) {
        drawLatarCanvas(latarCtx, nextLayout);
      }
      prepCanvas(cahayaCanvasRef.current);
      prepCanvas(propsCanvasRef.current);

      engineRef.current?.resize(safeW, safeH);
    };

    syncSizes(window.innerWidth, window.innerHeight);

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      syncSizes(entry.contentRect.width, entry.contentRect.height);
    });
    if (rootRef.current) {
      observer.observe(rootRef.current);
    }
    const onWinResize = () => syncSizes(window.innerWidth, window.innerHeight);
    window.addEventListener('resize', onWinResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onWinResize);
    };
  }, []);

  // Keep resting matchstick head aligned when viewport changes / rotates
  useEffect(() => {
    if (!matchDragging && manualLitAtMs === null) {
      setMatchPosPx({ x: layout.matchRestHeadX, y: layout.matchRestHeadY });
    }
  }, [layout.matchRestHeadX, layout.matchRestHeadY, matchDragging, manualLitAtMs]);

  // Fullscreen state listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Optional HEAD Date header sync (PRD section 4)
  useEffect(() => {
    const controller = new AbortController();
    fetch(window.location.href, {
      method: 'HEAD',
      cache: 'no-store',
      signal: controller.signal,
    })
      .then((res) => {
        const offset = computeServerOffset(res.headers.get('Date'), Date.now());
        serverOffsetRef.current = offset;
      })
      .catch(() => {
        serverOffsetRef.current = 0;
      });
    return () => controller.abort();
  }, []);

  // Request Wake Lock helper
  const requestWakeLock = useCallback(async () => {
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      };
      if (nav.wakeLock && !wakeLockRef.current) {
        wakeLockRef.current = await nav.wakeLock.request('screen');
      }
    } catch {
      // Ignore if unsupported or blocked
    }
  }, []);

  // Initialize particle engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ParticleEngine(canvas, reducedMotion);
    engine.resize(window.innerWidth, window.innerHeight);
    void engine.preloadFonts();
    engine.onExplosionSound = (intensity) => audioEngine.playExplosion(intensity);
    engine.onMiniBurstSound = () => audioEngine.playMiniBurst();
    engine.onFinaleBurstSound = (intensity) => audioEngine.playGrandFinaleBurst(intensity);
    engine.onGamelanSound = () => audioEngine.playGamelanSlendroPhrase();
    engineRef.current = engine;
    return () => {
      engineRef.current = null;
      audioEngine.stopFuseSizzle();
      audioEngine.stopWhistle();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetAudioRunFlags = useCallback(() => {
    lastTickDigitRef.current = null;
    matchStrikePlayedRef.current = false;
    whistlePlayedRef.current = false;
    if (fuseSizzleActiveRef.current) {
      audioEngine.stopFuseSizzle();
      fuseSizzleActiveRef.current = false;
    }
    audioEngine.stopWhistle();
    audioEngine.stopCelebrationTrack();
  }, []);

  // Main requestAnimationFrame loop driven purely by wall clock relative to target
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let lastUiPush = 0;
    let lastScreen = '';
    let lastPhase = '';
    let lastDigit: number | null = null;
    let lastLangitTransform = '';
    let lastLatarTransform = '';

    const tick = (nowPerf: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (nowPerf - lastTime) / 1000));
      lastTime = nowPerf;

      const s = stateRef.current;
      const nowMs = Date.now() + serverOffsetRef.current;
      const activeTargetMs = s.isTestMode && s.testTargetMs !== null ? s.testTargetMs : REAL_TARGET_MS;

      // Auto-exit practice mode at T-15s of real target (PRD section 8)
      if (s.isPracticeMode && !s.isTestMode && shouldExitPracticeForRealTarget(nowMs)) {
        setIsPracticeMode(false);
        setManualMode(false);
        setManualLitAtMs(null);
        setMatchLifted(false);
        engineRef.current?.resetTimeline();
        resetAudioRunFlags();
      }

      // Determine t (seconds relative to explosion at 0)
      let t: number;
      if ((s.manualMode || s.isPracticeMode) && s.manualLitAtMs !== null) {
        t = computeManualElapsedT(nowMs, s.manualLitAtMs);
      } else if (s.manualMode || s.isPracticeMode) {
        t = -100; // Waiting for user to drag match
      } else {
        t = (nowMs - activeTargetMs) / 1000;
      }

      const isManualUnlit = (s.manualMode || s.isPracticeMode) && s.manualLitAtMs === null;
      const snap = isManualUnlit
        ? computeTimelineSnapshot(-100, {
            gateDismissed: true,
            manualMode: true,
            isTestMode: s.isTestMode,
            isPracticeMode: s.isPracticeMode,
            forceSkipGate: true,
          })
        : computeTimelineSnapshot(t, {
            gateDismissed: s.gateDismissed,
            manualMode: s.manualMode && s.manualLitAtMs === null,
            isTestMode: s.isTestMode,
            isPracticeMode: s.isPracticeMode && s.manualLitAtMs === null,
            forceSkipGate: s.forceSkipGate,
          });

      // Handle automatic audio triggers
      if (!isManualUnlit) {
        // Trigger uploaded sound ("4, 3, 2, 1, Happy New Year!" + song) starting at t = -4.0s
        if (t >= -4.0) {
          audioEngine.syncCelebrationTrack(t);
        }

        // Play synthetic countdown ticks only BEFORE the crowd audio starts at t = -4.0s
        if (
          snap.countdownDigit !== null &&
          snap.countdownDigit > 4 &&
          snap.countdownDigit !== lastTickDigitRef.current
        ) {
          lastTickDigitRef.current = snap.countdownDigit;
          audioEngine.playTick(snap.countdownDigit);
        }

        if (t >= -6.5 && t < -5.8 && !matchStrikePlayedRef.current) {
          matchStrikePlayedRef.current = true;
          audioEngine.playMatchStrike();
        }

        if (t >= -6.0 && t < -2.0 && !fuseSizzleActiveRef.current) {
          fuseSizzleActiveRef.current = true;
          audioEngine.startFuseSizzle();
        } else if ((t < -6.0 || t >= -2.0) && fuseSizzleActiveRef.current) {
          fuseSizzleActiveRef.current = false;
          audioEngine.stopFuseSizzle();
        }

        if (t >= -2.0 && t < 0 && !whistlePlayedRef.current) {
          whistlePlayedRef.current = true;
          audioEngine.playLaunchWhistle(Math.min(1.42, Math.max(0.3, -t - 0.35)));
        }
      }

      // Smooth pointer parallax target for tangible 3D camera depth
      const lerpAmt = Math.min(1, dt * 4.5);
      pointerNormRef.current.x += (pointerTargetRef.current.x - pointerNormRef.current.x) * lerpAmt;
      pointerNormRef.current.y += (pointerTargetRef.current.y - pointerNormRef.current.y) * lerpAmt;

      // Multi-plane 3D camera depth shifts (sky, midground Tugu, foreground props)
      const effectiveLaunchP = isManualUnlit ? 0 : snap.rocketLaunchProgress;
      const depth = computeSceneDepthShifts(
        effectiveLaunchP,
        pointerNormRef.current.x,
        pointerNormRef.current.y,
        s.reducedMotion
      );
      const curLayout = layoutRef.current;
      const curVp = viewportRef.current;
      const skyShiftY = depth.skyShiftYFrac * curVp.h;
      const bgShiftY = depth.midShiftYFrac * curVp.h;
      const fgShiftY = depth.fgShiftYFrac * curVp.h;
      const cloudProgress = Math.max(0, Math.min(1, (effectiveLaunchP - 0.1) / 0.85));

      // Apply GPU CSS transforms to static langit & latar layers (smooth zoom-in + tilt-up while keeping edges covered!)
      if (langitCanvasRef.current) {
        const nextT = `translate3d(${depth.skyOffsetX.toFixed(1)}px, ${(skyShiftY + depth.skyOffsetY).toFixed(1)}px, 0) scale(${depth.skyScale.toFixed(4)})`;
        if (nextT !== lastLangitTransform) {
          lastLangitTransform = nextT;
          langitCanvasRef.current.style.transformOrigin = '50% 100%';
          langitCanvasRef.current.style.transform = nextT;
        }
      }
      if (latarCanvasRef.current) {
        const nextT = `translate3d(${depth.midOffsetX.toFixed(1)}px, ${(bgShiftY + depth.midOffsetY).toFixed(1)}px, 0) scale(${depth.midScale.toFixed(4)})`;
        if (nextT !== lastLatarTransform) {
          lastLatarTransform = nextT;
          latarCanvasRef.current.style.transformOrigin = '50% 82%';
          latarCanvasRef.current.style.transform = nextT;
        }
      }

      // Live burning fuse spark coordinates adjusted for foreground depth scale/offset
      const engine = engineRef.current;
      if (engine && !isManualUnlit && t >= -6.0 && t < -2.0) {
        const sparkPt = sampleFusePoint(curLayout, 1 - snap.fuseProgress);
        const sx = curLayout.cx + depth.fgOffsetX + (sparkPt.x - curLayout.cx) * depth.fgScale;
        const sy = curLayout.fgGroundY + fgShiftY + depth.fgOffsetY + (sparkPt.y - curLayout.fgGroundY) * depth.fgScale;
        engine.emitFuseSparks(sx, sy, dt);
      }

      // Compute realistic curved rocket trajectory + apex engine-cutout hover wobble
      const flight = computeRocketFlightState(isManualUnlit ? -100 : t);
      const restMidY = (curLayout.rocketTipY + curLayout.rocketBaseY) / 2;
      const p0x = curLayout.cx + depth.fgOffsetX + (curLayout.rocketX - curLayout.cx) * depth.fgScale;
      const p0y = curLayout.fgGroundY + fgShiftY + depth.fgOffsetY + (restMidY - curLayout.fgGroundY) * depth.fgScale;
      const apexYFrac = curVp.h < 500 ? 0.26 : 0.22;
      const p3x = curVp.w / 2;
      const p3y = curVp.h * apexYFrac + flight.wobbleYNorm * curVp.h;

      let rocketScreenX = p0x;
      let rocketScreenY = p0y;
      let rocketAngleRad = 0;

      if (flight.launched) {
        // Bowed S-arc flight path: bursts briskly upward, drifts slightly right, then banks inward high above Tugu
        const p1x = p0x + 48 * curLayout.u;
        const p1y = p0y - curVp.h * 0.34;
        const p2x = p3x + (p0x - p3x) * 0.45 + 44 * curLayout.u;
        const p2y = p3y + curVp.h * 0.14;

        const u = flight.pathProgress;
        const mt = 1 - u;
        const mt2 = mt * mt;
        const u2 = u * u;

        rocketScreenX = mt2 * mt * p0x + 3 * mt2 * u * p1x + 3 * mt * u2 * p2x + u2 * u * p3x;
        rocketScreenY = mt2 * mt * p0y + 3 * mt2 * u * p1y + 3 * mt * u2 * p2y + u2 * u * p3y;

        // Tangent derivative B'(u) gives authentic banking angle while climbing
        const dxdU = 3 * mt2 * (p1x - p0x) + 6 * mt * u * (p2x - p1x) + 3 * u2 * (p3x - p2x);
        const dydU = 3 * mt2 * (p1y - p0y) + 6 * mt * u * (p2y - p1y) + 3 * u2 * (p3y - p2y);
        const rawTangent = Math.atan2(dxdU, Math.max(12, -dydU));
        const clampedTangent = Math.max(-0.52, Math.min(0.52, rawTangent));
        const bankWeight = Math.sin(u * Math.PI);
        rocketAngleRad = clampedTangent * bankWeight + flight.wobbleAngleRad;
      }

      // Compute tilted nozzle screen coords for exhaust flame / dying coast smoke
      const halfRocketSpan = ((curLayout.rocketBaseY - curLayout.rocketTipY) / 2 + 8 * curLayout.u) * flight.scale;
      const nozzleScreenX = rocketScreenX - Math.sin(rocketAngleRad) * halfRocketSpan;
      const nozzleScreenY = rocketScreenY + Math.cos(rocketAngleRad) * halfRocketSpan;

      if (engine && !isManualUnlit && !flight.exploded) {
        if (snap.ignitionActive && flight.thrustAmount > 0.02) {
          engine.emitRocketThrust(
            nozzleScreenX,
            nozzleScreenY,
            flight.scale,
            t < -2.0,
            rocketAngleRad,
            flight.thrustAmount
          );
        } else if (flight.apexHover) {
          engine.emitApexCoastSmoke(nozzleScreenX, nozzleScreenY, flight.scale, dt);
        }
      }

      const isCelebrating = !isManualUnlit && t >= 0;

      // Draw animated cahaya canvas (twinkling sky stars + midground light trails & starburst lamps + dimming veil)
      const cahayaCtx = cahayaCanvasRef.current?.getContext('2d');
      const targetDim = engine?.isTextDisplayed() ? 0.45 : 0;
      dimStrengthRef.current += (targetDim - dimStrengthRef.current) * Math.min(1, dt * 4.5);
      const glowTint = engine ? engine.getActiveGlowTint() : { color: null, alpha: 0 };
      if (cahayaCtx) {
        drawCahayaCanvas(cahayaCtx, curLayout, trailsRef.current, {
          dt,
          timeSec: nowPerf / 1000,
          reducedMotion: s.reducedMotion,
          dimStrength: dimStrengthRef.current,
          glowColor: glowTint.color,
          glowAlpha: glowTint.alpha,
          skyShiftY,
          skyScale: depth.skyScale,
          skyOffsetX: depth.skyOffsetX,
          skyOffsetY: depth.skyOffsetY,
          bgShiftY,
          midScale: depth.midScale,
          bgOffsetX: depth.midOffsetX,
          bgOffsetY: depth.midOffsetY,
        });
      }

      // Compute matchstick head position for foreground canvas
      const isManualInteractiveNow = isManualUnlit;
      const isAutoMatchNow = !isManualInteractiveNow && t >= -6.5 && t < -2.0;
      let effMatchX = matchPosRef.current.x;
      let effMatchY = matchPosRef.current.y;
      let showMatch = false;
      let matchFlame = false;
      if (isManualInteractiveNow) {
        showMatch = true;
        matchFlame = s.matchDragging;
      } else if (s.manualLitAtMs !== null && t < -2.0) {
        showMatch = true;
        effMatchX = curLayout.fuseTipX;
        effMatchY = curLayout.fuseTipY;
        matchFlame = true;
      } else if (isAutoMatchNow) {
        showMatch = true;
        const p = Math.min(1, Math.max(0, (t - -6.5) / 0.5));
        const eased = 1 - Math.pow(1 - p, 3);
        effMatchX = curLayout.matchRestHeadX + (curLayout.fuseTipX - curLayout.matchRestHeadX) * eased;
        effMatchY = curLayout.matchRestHeadY + (curLayout.fuseTipY - curLayout.matchRestHeadY) * eased;
        matchFlame = true;
      }

      // Draw foreground interactive props (angkringan, bola batu, cat, bottle, fuse, Korek Api, curved rocket, matchstick)
      const propsCtx = propsCanvasRef.current?.getContext('2d');
      if (propsCtx) {
        drawForegroundProps(
          propsCtx,
          curLayout,
          {
            fuseProgress: isManualUnlit ? 0 : snap.fuseProgress,
            ignitionActive: !isManualUnlit && snap.ignitionActive,
            rocketLaunched: !isManualUnlit && t >= -2.0,
            rocketExploded: isCelebrating,
            rocketScreenX,
            rocketScreenY,
            rocketAngleRad,
            rocketScale: flight.scale,
            thrustAmount: !isManualUnlit ? flight.thrustAmount : 0,
            emberGlow: !isManualUnlit ? flight.emberGlow : 0,
            fgScale: depth.fgScale,
            fgOffsetX: depth.fgOffsetX,
            fgOffsetY: depth.fgOffsetY,
            catStartled: !isManualUnlit && snap.catStartled,
            hasWish: s.hasWish,
            wishScrollUnrolled: !isManualUnlit && snap.wishScrollUnrolled,
            showInteractiveMatch: showMatch,
            matchHeadX: effMatchX,
            matchHeadY: effMatchY,
            matchFlameActive: matchFlame,
            matchDragging: s.matchDragging,
            matchHintVisible: isManualInteractiveNow && !s.matchLifted,
            timeSec: nowPerf / 1000,
            reducedMotion: s.reducedMotion,
          },
          fgShiftY
        );
      }

      if (engine) {
        engine.renderFrame({
          dt,
          t,
          isCelebrating,
          launchProgress: effectiveLaunchP,
          cloudProgress,
          rocketFlashIntensity: snap.flashIntensity,
          shockwaveProgress: snap.shockwaveProgress,
          rocketScreenX: nozzleScreenX,
          rocketScreenY: nozzleScreenY,
          rocketScale: flight.scale,
          ignitionActive: !isManualUnlit && snap.ignitionActive,
          thrustAmount: !isManualUnlit ? flight.thrustAmount : 0,
          speedIntensity: !isManualUnlit ? flight.speedIntensity : 0,
          wallMode: t < -2.0,
        });
      }

      // Push React UI state smoothly (every ~45ms or whenever screen/phase/digit changes)
      const nextScreen = isManualUnlit
        ? 'MANUAL'
        : t >= 0 && (s.manualMode || s.isPracticeMode || s.isTestMode || engine?.isFinaleActive())
        ? 'RAYAKAN'
        : snap.screen;

      if (
        nowPerf - lastUiPush >= 45 ||
        nextScreen !== lastScreen ||
        snap.phase !== lastPhase ||
        snap.countdownDigit !== lastDigit
      ) {
        lastUiPush = nowPerf;
        lastScreen = nextScreen;
        lastPhase = snap.phase;
        lastDigit = snap.countdownDigit;
        const remainingMs = activeTargetMs - nowMs;
        const cd = formatCountdown(remainingMs);
        setUiSnapshot({
          screen: nextScreen,
          phase: snap.phase,
          t,
          countdownDigit: snap.countdownDigit,
          preAlert: snap.preAlert,
          hours: pad2(cd.hours),
          minutes: pad2(cd.minutes),
          seconds: pad2(cd.seconds),
          wibTime: formatWibClock(nowMs),
          showDays: cd.days,
          showEndButtons: isCelebrating && snap.showEndButtons,
          catStartled: !isManualUnlit && snap.catStartled,
          wishScrollUnrolled: !isManualUnlit && snap.wishScrollUnrolled,
          fuseProgress: isManualUnlit ? 0 : snap.fuseProgress,
          ignitionActive: !isManualUnlit && snap.ignitionActive,
          rocketLaunched: !isManualUnlit && t >= -2.0,
          rocketExploded: isCelebrating,
          finaleActive: Boolean(engine?.isFinaleActive()),
          finaleTextVisible: Boolean(engine?.isFinaleTextVisible()),
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [resetAudioRunFlags]);

  // Keep body data attributes synced for automated verification
  useEffect(() => {
    document.body.dataset.state = uiSnapshot.screen;
    document.body.dataset.phase = uiSnapshot.phase;
    document.body.dataset.testMode = isTestMode ? '1' : '0';
  }, [uiSnapshot.screen, uiSnapshot.phase, isTestMode]);

  // Trigger manual fuse ignition
  const igniteManualFuse = useCallback(() => {
    audioEngine.unlock();
    audioEngine.playMatchStrike();
    resetAudioRunFlags();
    matchStrikePlayedRef.current = true;
    engineRef.current?.resetTimeline();
    setMatchDragging(false);
    setMatchLifted(true);
    setMatchPosPx({ x: layoutRef.current.fuseTipX, y: layoutRef.current.fuseTipY });
    setManualLitAtMs(Date.now() + serverOffsetRef.current);
  }, [resetAudioRunFlags]);

  // Bulletproof pointer dragging for real HTML match handle (direct screen px coords)
  const dragPointerIdRef = useRef<number | null>(null);
  const dragOffsetScreenRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });

  const handleMatchButtonPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (manualLitAtMs !== null) return;
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.focus({ preventScroll: true });
      audioEngine.unlock();
      audioEngine.playMatchStrike();

      dragOffsetScreenRef.current = {
        dx: e.clientX - matchPosRef.current.x,
        dy: e.clientY - matchPosRef.current.y,
      };
      dragPointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      setMatchLifted(true);
      setMatchDragging(true);
    },
    [manualLitAtMs]
  );

  const handleMatchButtonPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (dragPointerIdRef.current !== e.pointerId || manualLitAtMs !== null) return;
      e.preventDefault();
      e.stopPropagation();

      const curLayout = layoutRef.current;
      const headX = e.clientX - dragOffsetScreenRef.current.dx;
      const headY = e.clientY - dragOffsetScreenRef.current.dy;
      setMatchPosPx({ x: headX, y: headY });

      if (isWithinFuseSnapRadius(headX, headY, curLayout.fuseTipX, curLayout.fuseTipY, 44)) {
        dragPointerIdRef.current = null;
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
        igniteManualFuse();
      }
    },
    [igniteManualFuse, manualLitAtMs]
  );

  const handleMatchButtonPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (dragPointerIdRef.current !== e.pointerId) return;
      dragPointerIdRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      const curLayout = layoutRef.current;
      const headX = e.clientX - dragOffsetScreenRef.current.dx;
      const headY = e.clientY - dragOffsetScreenRef.current.dy;

      if (
        manualLitAtMs === null &&
        isWithinFuseSnapRadius(headX, headY, curLayout.fuseTipX, curLayout.fuseTipY, 44)
      ) {
        igniteManualFuse();
        return;
      }

      setMatchDragging(false);
      setMatchPosPx({
        x: curLayout.matchRestHeadX,
        y: curLayout.matchRestHeadY,
      });
    },
    [igniteManualFuse, manualLitAtMs]
  );

  // Keyboard alternative for matchstick (Enter or Space)
  const handleMatchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (manualLitAtMs === null) {
          igniteManualFuse();
        }
      }
    },
    [igniteManualFuse, manualLitAtMs]
  );

  // Tap sky to launch interactive mini fireworks once celebration finishes
  const handleSkyClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!uiSnapshot.showEndButtons) return;
      const target = e.target as HTMLElement;
      if (target.closest('button') || target.closest('input') || target.closest('form')) return;
      audioEngine.unlock();
      engineRef.current?.launchTapFirework(e.clientX, e.clientY);
    },
    [uiSnapshot.showEndButtons]
  );

  // Gate confirm
  const handleGateConfirm = () => {
    const cleanNama = draftNama.trim();
    const cleanHarapan = draftHarapan.trim();
    saveProfile(cleanNama, cleanHarapan);
    setProfile({ nama: cleanNama, harapan: cleanHarapan });
    audioEngine.unlock();
    void requestWakeLock();
    setGateDismissed(true);
    setEditingProfile(false);
  };

  const handleStartTestMode = () => {
    audioEngine.unlock();
    resetAudioRunFlags();
    engineRef.current?.resetTimeline();
    setIsPracticeMode(false);
    setManualMode(false);
    setManualLitAtMs(null);
    setMatchLifted(false);
    setFinalePlayed(false);
    setGateDismissed(true);
    setIsTestMode(true);
    setTestTargetMs(Date.now() + serverOffsetRef.current + 15000);
  };

  const handleExitTestMode = () => {
    resetAudioRunFlags();
    engineRef.current?.resetTimeline();
    setIsTestMode(false);
    setTestTargetMs(null);
    setManualMode(false);
    setManualLitAtMs(null);
    setMatchLifted(false);
    if (window.location.search.includes('tes=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  };

  const handleStartPractice = () => {
    audioEngine.unlock();
    resetAudioRunFlags();
    engineRef.current?.resetTimeline();
    setIsPracticeMode(true);
    setManualMode(true);
    setManualLitAtMs(null);
    setMatchLifted(false);
    setFinalePlayed(false);
    setMatchPosPx({ x: layoutRef.current.matchRestHeadX, y: layoutRef.current.matchRestHeadY });
  };

  const handleExitPractice = () => {
    resetAudioRunFlags();
    engineRef.current?.resetTimeline();
    setIsPracticeMode(false);
    setManualMode(false);
    setManualLitAtMs(null);
    setMatchLifted(false);
  };

  const handleLaunchAgain = () => {
    audioEngine.unlock();
    resetAudioRunFlags();
    engineRef.current?.resetTimeline();
    setManualMode(true);
    setManualLitAtMs(null);
    setMatchLifted(false);
    setFinalePlayed(false);
    setMatchPosPx({ x: layoutRef.current.matchRestHeadX, y: layoutRef.current.matchRestHeadY });
  };

  const handleGrandFinale = () => {
    audioEngine.unlock();
    setFinalePlayed(true);
    engineRef.current?.startGrandFinale();
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen API rejection
    }
  };

  const handleDownloadCard = async () => {
    await downloadGreetingCardPng({
      nama: profile.nama,
      harapan: profile.harapan,
    });
  };

  // Determine manual drag handle screen position
  const isManualInteractive = uiSnapshot.screen === 'MANUAL' && manualLitAtMs === null;
  const fgShiftYNow =
    isManualInteractive ? 0 : uiSnapshot.t >= -2.0 && uiSnapshot.t < 0 ? ((uiSnapshot.t + 2.0) / 2.0) * viewport.h * 0.3 : 0;

  const showPersonalGreeting =
    uiSnapshot.screen === 'RAYAKAN' &&
    uiSnapshot.t >= 12.5 &&
    !uiSnapshot.finaleActive;

  // Subtle 3D camera depth sway on mouse movement
  const handleRootPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const w = viewportRef.current.w || 1;
    const h = viewportRef.current.h || 1;
    pointerTargetRef.current = {
      x: (e.clientX / w - 0.5) * 2,
      y: (e.clientY / h - 0.5) * 2,
    };
  }, []);

  const handleRootPointerLeave = useCallback(() => {
    pointerTargetRef.current = { x: 0, y: 0 };
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative h-dvh w-full overflow-hidden bg-[#030305]"
      onClick={handleSkyClick}
      onPointerMove={handleRootPointerMove}
      onPointerLeave={handleRootPointerLeave}
      data-testid="scene-root"
    >
      {/* LAYER 0: Deep `langit` Canvas (pitch-black night sky + static upper stars, slowest parallax) */}
      <canvas
        ref={langitCanvasRef}
        data-layer="langit"
        aria-hidden="true"
        className="fixed inset-0 h-full w-full pointer-events-none will-change-transform"
      />

      {/* LAYER 1: Midground `latar` Canvas (colonial left & low right buildings, Tugu Pal Putih, orange barriers, asphalt) */}
      <canvas
        ref={latarCanvasRef}
        data-layer="latar"
        aria-hidden="true"
        className="fixed inset-0 h-full w-full pointer-events-none will-change-transform"
      />

      {/* LAYER 2: Per-frame `cahaya` Canvas (light trails, starburst street lamps, twinkle, bounce tint, dimming veil) */}
      <canvas
        ref={cahayaCanvasRef}
        data-layer="cahaya"
        aria-hidden="true"
        className="fixed inset-0 h-full w-full pointer-events-none"
      />

      {/* LAYER 3: Foreground props Canvas (angkringan, bola batu, cat, bottle, fuse, Korek Api, hero rocket, matchstick) */}
      <canvas
        ref={propsCanvasRef}
        data-layer="props"
        role="img"
        aria-label="Tugu Yogyakarta malam hari dengan roket tahun baru 2027"
        className="fixed inset-0 h-full w-full pointer-events-none"
      />

      {/* LAYER 4: `pesta` Canvas 2D Particles, Fireworks & Morphing Text */}
      <canvas
        ref={canvasRef}
        data-testid="fireworks-canvas"
        data-layer="pesta"
        className="fixed inset-0 h-full w-full pointer-events-none z-10"
      />

      {/* Reliable HTML draggable match handle overlay (>= 48x48 touch area, touch-action: none) */}
      {isManualInteractive && (
        <button
          type="button"
          data-testid="match-drag-handle"
          aria-label="Geser korek ke sumbu atau tekan Enter untuk menyalakan roket"
          onPointerDown={handleMatchButtonPointerDown}
          onPointerMove={handleMatchButtonPointerMove}
          onPointerUp={handleMatchButtonPointerUp}
          onPointerCancel={handleMatchButtonPointerUp}
          onKeyDown={handleMatchKeyDown}
          className={`fixed z-30 h-20 w-20 min-h-[48px] min-w-[48px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent outline-none focus-visible:ring-2 focus-visible:ring-[#F6B21A] ${
            matchDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            left: `${matchPosPx.x}px`,
            top: `${matchPosPx.y + fgShiftYNow}px`,
            touchAction: 'none',
          }}
        />
      )}

      {/* Top Controls (WIB Clock, Sound, Fullscreen, Settings Menu) */}
      <TopControls
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        isTestMode={isTestMode}
        onStartTestMode={handleStartTestMode}
        onExitTestMode={handleExitTestMode}
        onOpenProfileEdit={() => {
          setDraftNama(profile.nama);
          setDraftHarapan(profile.harapan);
          setEditingProfile(true);
        }}
        isPracticeMode={isPracticeMode}
        onExitPractice={handleExitPractice}
        wibTime={uiSnapshot.wibTime}
      />

      {/* LAYER 6: HTML Headings, Countdowns, Greeting & Action Buttons */}
      <main className="relative z-20 flex h-full w-full flex-col items-center pointer-events-none px-4">
        {/* MENUNGGU: Single compact row on short landscape (H < 500px, e.g. 844x390), stacked otherwise */}
        {uiSnapshot.screen === 'MENUNGGU' &&
          (layout.isShortLandscape ? (
            <div className="mt-[12vh] flex flex-wrap items-center justify-center gap-3 px-3 rounded-2xl bg-[#0C0B10]/70 py-2 border border-[#F7E7B5]/20 backdrop-blur-md">
              <span className="font-display text-lg text-[#F6E6B8] text-shadow-hero whitespace-nowrap">
                {uiSnapshot.preAlert ? 'Siap-siap!' : 'Menuju 2027'}
              </span>
              <span className="font-numeral text-xl text-[#FBF0CC] tabular-nums whitespace-nowrap" aria-live="polite">
                {uiSnapshot.showDays > 0 ? `${pad2(uiSnapshot.showDays)}:` : ''}
                {uiSnapshot.hours}:{uiSnapshot.minutes}:{uiSnapshot.seconds}
              </span>
              <span className="font-ui text-[11px] font-semibold text-[#F6E6B8]/75 whitespace-nowrap">
                WIB Yogyakarta
              </span>
              <button
                type="button"
                onClick={handleStartPractice}
                className="pointer-events-auto min-h-9 rounded-xl bg-[#1F2A44]/90 px-3.5 py-1.5 text-xs font-extrabold text-[#F6E6B8] border border-[#F7E7B5]/25 hover:bg-[#2B3B5F] transition-colors whitespace-nowrap"
              >
                Latihan nyalakan
              </button>
            </div>
          ) : (
            <div className="mt-[8.5vh] sm:mt-[7.5vh] flex flex-col items-center text-center max-w-4xl">
              {uiSnapshot.preAlert && (
                <h1
                  className="font-display text-[#F6E6B8] text-shadow-hero leading-[1.06] mb-3"
                  style={{ fontSize: 'clamp(28px, 4.2vw, 54px)', textWrap: 'balance' }}
                >
                  Siap-siap!
                </h1>
              )}

              <div
                className={`mt-3 sm:mt-4 flex items-center justify-center gap-2 sm:gap-3.5 transition-transform duration-500 ${
                  uiSnapshot.preAlert ? 'scale-110' : 'scale-100'
                }`}
                aria-live="polite"
              >
                {uiSnapshot.showDays > 0 && (
                  <>
                    <div className="glass-countdown flex min-w-[64px] sm:min-w-[84px] flex-col items-center rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
                      <span className="font-numeral text-2xl sm:text-4xl text-[#FBF0CC] leading-none">
                        {pad2(uiSnapshot.showDays)}
                      </span>
                      <span className="mt-1 font-ui text-[11px] sm:text-xs font-bold text-[#F6E6B8]/75">
                        Hari
                      </span>
                    </div>
                    <span className="font-numeral text-xl sm:text-3xl text-[#F6B21A]">:</span>
                  </>
                )}

                <div className="glass-countdown flex min-w-[64px] sm:min-w-[84px] flex-col items-center rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
                  <span className="font-numeral text-2xl sm:text-4xl text-[#FBF0CC] leading-none">
                    {uiSnapshot.hours}
                  </span>
                  <span className="mt-1 font-ui text-[11px] sm:text-xs font-bold text-[#F6E6B8]/75">
                    Jam
                  </span>
                </div>
                <span className="font-numeral text-xl sm:text-3xl text-[#F6B21A]">:</span>
                <div className="glass-countdown flex min-w-[64px] sm:min-w-[84px] flex-col items-center rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
                  <span className="font-numeral text-2xl sm:text-4xl text-[#FBF0CC] leading-none">
                    {uiSnapshot.minutes}
                  </span>
                  <span className="mt-1 font-ui text-[11px] sm:text-xs font-bold text-[#F6E6B8]/75">
                    Menit
                  </span>
                </div>
                <span className="font-numeral text-xl sm:text-3xl text-[#F6B21A]">:</span>
                <div className="glass-countdown flex min-w-[64px] sm:min-w-[84px] flex-col items-center rounded-2xl px-3 py-2 sm:px-4 sm:py-2.5">
                  <span className="font-numeral text-2xl sm:text-4xl text-[#FBF0CC] leading-none">
                    {uiSnapshot.seconds}
                  </span>
                  <span className="mt-1 font-ui text-[11px] sm:text-xs font-bold text-[#F6E6B8]/75">
                    Detik
                  </span>
                </div>
              </div>

              <p className="mt-2 font-ui text-xs sm:text-sm font-semibold text-[#F6E6B8]/85 text-shadow-hero">
                Menuju 2027 · WIB Yogyakarta
              </p>

              <button
                type="button"
                onClick={handleStartPractice}
                className="pointer-events-auto mt-3 min-h-10 rounded-[14px] bg-[#1F2A44]/85 px-5 py-2 text-xs sm:text-sm font-extrabold text-[#F6E6B8] border border-[#F7E7B5]/25 backdrop-blur-md hover:bg-[#2B3B5F] transition-colors"
              >
                Latihan nyalakan
              </button>
            </div>
          ))}

        {/* MANUAL: Title & hint (fade cleanly as soon as match is lifted) */}
        {isManualInteractive && (
          <div
            className={`mt-[10vh] sm:mt-[12vh] flex flex-col items-center text-center transition-opacity duration-500 ${
              matchLifted ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <h1
              className="font-display text-[#F6E6B8] text-shadow-hero leading-[1.08] max-w-[92vw]"
              style={{ fontSize: 'clamp(32px, 5.5vw, 84px)', textWrap: 'balance' }}
            >
              Nyalakan roket pertama 2027
            </h1>
            <p className="mt-3 sm:mt-4 font-ui text-sm sm:text-lg font-semibold text-[#F6E6B8]/90 text-shadow-hero">
              Geser korek ke sumbu
            </p>
          </div>
        )}

        {/* HITUNG_10 & LUNCUR: Giant countdown numeral 10..1 */}
        {(uiSnapshot.screen === 'HITUNG_10' || uiSnapshot.screen === 'LUNCUR') &&
          uiSnapshot.countdownDigit !== null && (
            <div className="mt-[4.5vh] sm:mt-[5.5vh] flex items-center justify-center">
              <span
                key={uiSnapshot.countdownDigit}
                className="font-numeral anim-countdown-pop text-[#FBF0CC] leading-none text-shadow-hero select-none"
                style={{ fontSize: 'min(24vw, 34vh)' }}
                aria-live="assertive"
              >
                {uiSnapshot.countdownDigit}
              </span>
            </div>
          )}

        {/* RAYAKAN t >= 12.5s: Personalized Greeting & User Wish */}
        {showPersonalGreeting && (
          <div className="mt-[22vh] sm:mt-[24vh] flex max-w-xl flex-col items-center text-center px-3">
            <h2
              className="font-display text-[#F6E6B8] text-shadow-hero leading-tight"
              style={{ fontSize: 'clamp(28px, 4.8vw, 62px)', textWrap: 'balance' }}
            >
              {profile.nama
                ? `Selamat Tahun Baru 2027, ${profile.nama}!`
                : 'Selamat Tahun Baru 2027!'}
            </h2>
            {profile.harapan && (
              <p className="mt-4 max-w-md rounded-2xl bg-[#111A3A]/55 px-5 py-3 font-ui text-sm sm:text-lg font-semibold text-[#FBF0CC] backdrop-blur-sm border border-[#F7E7B5]/20 leading-snug break-words">
                “{profile.harapan}”
              </p>
            )}
          </div>
        )}

        {/* Bottom end-of-show controls (t >= 15s) */}
        {uiSnapshot.showEndButtons && (
          <div className="fixed bottom-9 sm:bottom-11 left-0 right-0 z-30 flex flex-col items-center px-4 pointer-events-none">
            {!finalePlayed && (
              <div className="mb-2.5 flex flex-col items-center animate-bounce pointer-events-none">
                <span className="rounded-full bg-[#F6B21A] px-3.5 py-1 font-ui text-xs sm:text-sm font-extrabold text-[#2D1A05] shadow-[0_0_20px_rgba(246,178,26,0.65)] text-center">
                  Klik tombol Grand Finale di bawah!
                </span>
                <span
                  aria-hidden="true"
                  className="-mt-0.5 text-sm leading-none text-[#F6B21A] drop-shadow"
                >
                  ▼
                </span>
              </div>
            )}
            <p className="mb-3 rounded-full bg-[#0F1733]/65 px-3.5 py-1 font-ui text-xs sm:text-sm font-semibold text-[#F6E6B8] backdrop-blur-sm border border-[#F7E7B5]/15 text-center">
              Ketuk langit untuk menyalakan kembang api
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pointer-events-auto">
              <button
                type="button"
                onClick={handleGrandFinale}
                className={`min-h-12 rounded-[14px] bg-[#F6B21A] px-5 sm:px-6 py-3 text-sm sm:text-base font-extrabold text-[#2D1A05] hover:bg-[#FFC238] active:scale-[0.98] transition-all whitespace-nowrap ${
                  !finalePlayed
                    ? 'ring-2 ring-[#FFF2B2] ring-offset-2 ring-offset-[#030305] shadow-[0_0_28px_rgba(246,178,26,0.75)] animate-pulse'
                    : 'shadow-lg'
                }`}
              >
                Grand Finale
              </button>
              <button
                type="button"
                onClick={handleLaunchAgain}
                className="min-h-12 rounded-[14px] bg-[#1F2A44]/90 px-5 sm:px-6 py-3 text-sm sm:text-base font-extrabold text-[#F6E6B8] border border-[#F7E7B5]/25 backdrop-blur-md hover:bg-[#2B3B5F] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                Luncurkan lagi
              </button>
              <button
                type="button"
                onClick={handleDownloadCard}
                className="min-h-12 inline-flex items-center gap-2 rounded-[14px] bg-[#1F2A44]/90 px-4 py-3 text-sm font-extrabold text-[#F6E6B8] border border-[#F7E7B5]/25 backdrop-blur-md hover:bg-[#2B3B5F] active:scale-[0.98] transition-all whitespace-nowrap"
                title="Simpan kartu ucapan PNG"
              >
                <Download className="h-4 w-4" />
                <span>Simpan kartu ucapan</span>
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Quiet Footer Attribution */}
      <footer className="fixed bottom-1.5 left-0 right-0 z-20 flex justify-center pointer-events-none">
        <p className="font-ui text-[11px] font-semibold text-[#FBF0CC]/80 text-shadow-hero">
          created by Sya444
        </p>
      </footer>

      {/* Gate Overlay (GERBANG) or Profile Edit Modal */}
      {(uiSnapshot.screen === 'GERBANG' || editingProfile) && (
        <GateOverlay
          nama={draftNama}
          harapan={draftHarapan}
          onChangeNama={setDraftNama}
          onChangeHarapan={setDraftHarapan}
          onConfirm={handleGateConfirm}
          isEditOnly={editingProfile}
          onCancel={editingProfile ? () => setEditingProfile(false) : undefined}
        />
      )}
    </div>
  );
}
