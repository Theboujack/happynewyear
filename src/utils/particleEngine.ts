import { TIMELINE_EVENTS, clamp01, easeOutCubic } from './timeLogic';

interface Point {
  x: number;
  y: number;
  color: string;
  isDigitSix?: boolean;
}

interface MorphParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  color: string;
  silverColor: string;
  alpha: number;
  twinklePhase: number;
  role: 'static202' | 'digit6' | 'digit7' | 'greeting';
  active: boolean;
  blasted: boolean;
  blastSlow?: boolean;
  isHeart?: boolean;
  heartAngle?: number;
  heartGroup?: number;
  heartBaseColor?: string;
  heartBaseSize?: number;
}

interface FreeParticle {
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  twinkle: boolean;
  crackle?: boolean;
  isSmoke?: boolean;
}

interface MiniRocket {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  elapsed: number;
  duration: number;
  color: string;
  kind: 'tap' | 'finale' | 'hitSix' | 'hitJogja';
  style: BurstStyle;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

interface SkyTintGlow {
  x: number;
  y: number;
  radius: number;
  color: string;
  alpha: number;
}

type BurstStyle = 'round' | 'ring' | 'willow' | 'crackle';

const PALETTES: Record<string, string[]> = {
  gold: ['#FFF6D6', '#F6B21A', '#E87A0C'],
  silver: ['#FFFFFF', '#E6ECF5', '#BFC9DB'],
  cyan: ['#E5FDFF', '#8FE3F0', '#3BB4C1'],
  pink: ['#FFE8F6', '#F29AD0', '#E0579B'],
  green: ['#E9FFE9', '#8EE6A8', '#3BB273'],
};

const PALETTE_KEYS = Object.keys(PALETTES);

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface TextTargetsCache {
  year2026: Point[];
  digit202Points: Point[];
  digit6Points: Point[];
  digit7Points: Point[];
  happyNewYear: Point[];
  sugengWarsa: Point[];
  jogjaIstimewa: Point[];
  yearFontSize: number;
  yearY: number;
  yearX202: number;
  yearX67: number;
  yearCenterX: number;
  happyLines: string[];
  happyFontSize: number;
  happyY: number;
  sugengLines: string[];
  sugengFontSize: number;
  sugengY: number;
  jogjaLines: string[];
  jogjaFontSize: number;
  jogjaY: number;
}

export class ParticleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private maxParticles = 6000;
  private reducedMotion = false;
  private isMobile = false;

  private morphParticles: MorphParticle[] = [];
  private freeParticles: FreeParticle[] = [];
  private miniRockets: MiniRocket[] = [];
  private shockwaves: Shockwave[] = [];
  private skyGlows: SkyTintGlow[] = [];

  private cache: TextTargetsCache | null = null;
  private fontsLoaded = false;
  private currentStage = 'IDLE';

  // One-shot triggers relative to current launch run
  private triggeredMainExplosion = false;
  private triggeredHitSixRocket = false;
  private triggeredHitSixBurst = false;
  private triggeredSilverBurst = false;

  // Finale state
  private finaleActive = false;
  private finaleElapsed = 0;
  private finaleDuration = 5.5;
  private finaleSpawnTimer = 0;
  private finaleTextActive = false;
  private finaleTextElapsed = 0;
  private finaleJogjaRocketLaunched = false;
  private finaleJogjaExploded = false;
  private finaleHeartActive = false;
  private finaleBlastElapsed = 0;
  private finaleHeartElapsed = 0;
  private finaleHeartSparkTimer = 0;
  private finaleHeartPoints: Array<{ x: number; y: number; angle: number; color: string; isOutline: boolean }> = [];

  // Callback for audio hooks
  public onExplosionSound?: (intensity: number) => void;
  public onMiniBurstSound?: () => void;
  public onFinaleBurstSound?: (intensity: number) => void;
  public onGamelanSound?: () => void;

  private speedLines: Array<{ x: number; y: number; len: number; speed: number; alpha: number }> = [];

  constructor(canvas: HTMLCanvasElement, reducedMotion: boolean) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.reducedMotion = reducedMotion;

    for (let i = 0; i < 42; i++) {
      this.speedLines.push({
        x: Math.random(),
        y: Math.random(),
        len: 26 + Math.random() * 58,
        speed: 0.9 + Math.random() * 1.4,
        alpha: 0.14 + Math.random() * 0.25,
      });
    }
  }

  public setReducedMotion(value: boolean): void {
    this.reducedMotion = value;
  }

  public resize(width: number, height: number): void {
    const safeW = Math.max(1, Math.round(width));
    const safeH = Math.max(1, Math.round(height));
    this.width = safeW;
    this.height = safeH;
    this.isMobile = safeW < 640;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.maxParticles = this.reducedMotion ? 900 : this.isMobile ? 2500 : 6000;

    this.canvas.width = Math.round(safeW * this.dpr);
    this.canvas.height = Math.round(safeH * this.dpr);
    this.canvas.style.width = `${safeW}px`;
    this.canvas.style.height = `${safeH}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    if (this.fontsLoaded) {
      this.buildTextCaches();
    }
    if (this.finaleHeartActive) {
      this.buildHeartPoints();
      this.reassignHeartTargets();
    }
  }

  public async preloadFonts(): Promise<void> {
    try {
      await Promise.allSettled([
        document.fonts.load('900 120px "Fraunces"'),
        document.fonts.load('400 72px "Shrikhand"'),
        document.fonts.load('600 18px "Nunito"'),
      ]);
    } catch {
      // Proceed even if font loader API fails
    }
    this.fontsLoaded = true;
    this.buildTextCaches();
  }

  public resetTimeline(): void {
    this.currentStage = 'IDLE';
    this.morphParticles = [];
    this.triggeredMainExplosion = false;
    this.triggeredHitSixRocket = false;
    this.triggeredHitSixBurst = false;
    this.triggeredSilverBurst = false;
    this.finaleActive = false;
    this.finaleTextActive = false;
    this.finaleElapsed = 0;
    this.finaleTextElapsed = 0;
    this.finaleJogjaRocketLaunched = false;
    this.finaleJogjaExploded = false;
    this.finaleHeartActive = false;
    this.finaleBlastElapsed = 0;
    this.finaleHeartElapsed = 0;
    this.finaleHeartSparkTimer = 0;
  }

  public startGrandFinale(): void {
    this.finaleActive = true;
    this.finaleElapsed = 0;
    this.finaleSpawnTimer = 0;
    this.finaleTextActive = false;
    this.finaleTextElapsed = 0;
    this.finaleJogjaRocketLaunched = false;
    this.finaleJogjaExploded = false;
    this.finaleHeartActive = false;
    this.finaleBlastElapsed = 0;
    this.finaleHeartElapsed = 0;
    this.finaleHeartSparkTimer = 0;
    // Gently disperse existing greeting particles so finale sky shines
    for (const p of this.morphParticles) {
      p.isHeart = false;
      p.vx += (Math.random() - 0.5) * 6;
      p.vy += -1 - Math.random() * 4;
      p.blasted = true;
    }
  }

  public stopGrandFinale(): void {
    this.finaleActive = false;
    this.finaleTextActive = false;
    this.finaleJogjaRocketLaunched = false;
    this.finaleJogjaExploded = false;
    this.finaleHeartActive = false;
    this.finaleBlastElapsed = 0;
    this.finaleHeartElapsed = 0;
    this.finaleHeartSparkTimer = 0;
  }

  public isFinaleActive(): boolean {
    return this.finaleActive;
  }

  public isFinaleTextVisible(): boolean {
    return this.finaleTextActive;
  }

  public isTextDisplayed(): boolean {
    return (
      ((this.currentStage === '2026' ||
        this.currentStage === 'BREAK_6' ||
        this.currentStage === '2027' ||
        this.currentStage === 'HAPPY' ||
        this.currentStage === 'SUGENG' ||
        this.currentStage === 'JOGJA') &&
        !this.finaleJogjaExploded) ||
      this.finaleHeartActive
    );
  }

  public getActiveGlowTint(): { color: string | null; alpha: number } {
    if (this.skyGlows.length === 0) return { color: null, alpha: 0 };
    let strongest = this.skyGlows[0];
    for (let i = 1; i < this.skyGlows.length; i++) {
      if (this.skyGlows[i].alpha > strongest.alpha) {
        strongest = this.skyGlows[i];
      }
    }
    return { color: strongest.color, alpha: Math.min(0.25, strongest.alpha) };
  }

  public launchTapFirework(targetX: number, targetY: number): void {
    const startX = targetX + (Math.random() - 0.5) * 140;
    const startY = this.height + 10;
    const paletteKey = pickRandom(PALETTE_KEYS);
    const color = PALETTES[paletteKey][1];
    const styles: BurstStyle[] = ['round', 'ring', 'willow', 'crackle'];
    this.miniRockets.push({
      startX,
      startY,
      targetX,
      targetY,
      elapsed: 0,
      duration: 0.6,
      color,
      kind: 'tap',
      style: pickRandom(styles),
    });
  }

  /** Spawn fuse sparks and subtle grey smoke trail at exact SVG fuse tip screen coords */
  public emitFuseSparks(x: number, y: number, dt: number): void {
    const count = this.reducedMotion ? 3 : Math.min(15, Math.max(8, Math.round(dt * 720)));
    for (let i = 0; i < count; i++) {
      if (this.freeParticles.length >= this.maxParticles) break;
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 135;
      const isWhite = Math.random() < 0.35;
      this.freeParticles.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 65,
        life: 0,
        maxLife: 0.16 + Math.random() * 0.28,
        size: 1.4 + Math.random() * 2.2,
        color: isWhite ? '#FFFFFF' : Math.random() < 0.5 ? '#FFF0A8' : '#F6B21A',
        gravity: 280,
        drag: 0.94,
        twinkle: false,
      });
    }
    // Soft grey ash trail
    if (Math.random() < 0.6 && this.freeParticles.length < this.maxParticles) {
      this.freeParticles.push({
        x: x + (Math.random() - 0.5) * 4,
        y: y + (Math.random() - 0.5) * 4,
        px: x,
        py: y,
        vx: (Math.random() - 0.5) * 18,
        vy: -28 - Math.random() * 28,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.45,
        size: 4 + Math.random() * 6,
        color: 'rgba(185, 195, 210, 0.32)',
        gravity: -18,
        drag: 0.96,
        twinkle: false,
        isSmoke: true,
      });
    }
  }

  /** Spawn rocket ignition plume aligned to curved flight angle and billowing wall smoke */
  public emitRocketThrust(
    x: number,
    y: number,
    scale: number,
    wallMode: boolean,
    rocketAngleRad = 0,
    thrustAmount = 1
  ): void {
    if (thrustAmount <= 0.02) return;
    const flameCount = Math.max(
      1,
      Math.round((this.reducedMotion ? 5 : wallMode ? 12 : 16) * thrustAmount)
    );
    const sinA = Math.sin(rocketAngleRad);
    const cosA = Math.cos(rocketAngleRad);
    // Exhaust direction is opposite the rocket nose direction: (-sinA, +cosA)
    const dirX = -sinA;
    const dirY = cosA;
    const perpX = cosA;
    const perpY = sinA;

    for (let i = 0; i < flameCount; i++) {
      if (this.freeParticles.length >= this.maxParticles) break;
      const spread = (Math.random() - 0.5) * 26 * scale * thrustAmount;
      const speed = (150 + Math.random() * 240) * scale * (0.45 + 0.55 * thrustAmount);
      this.freeParticles.push({
        x: x + perpX * spread * 0.35,
        y: y + perpY * spread * 0.35,
        px: x + perpX * spread * 0.35,
        py: y + perpY * spread * 0.35,
        vx: dirX * speed + perpX * spread * 2.2,
        vy: dirY * speed + perpY * spread * 2.2,
        life: 0,
        maxLife: (0.16 + Math.random() * 0.28) * (0.5 + 0.5 * thrustAmount),
        size: (2.8 + Math.random() * 4.5) * scale * (0.55 + 0.45 * thrustAmount),
        color:
          Math.random() < 0.28
            ? '#FFF9DB'
            : Math.random() < 0.65
            ? '#F6B21A'
            : '#E87A0C',
        gravity: 90,
        drag: 0.92,
        twinkle: true,
      });
    }

    const smokeCount = Math.max(1, Math.round((wallMode ? 3 : 2) * thrustAmount));
    for (let i = 0; i < smokeCount; i++) {
      if (this.freeParticles.length >= this.maxParticles) break;
      const side = wallMode ? (Math.random() < 0.5 ? -1 : 1) * (40 + Math.random() * 95) : (Math.random() - 0.5) * 32;
      this.freeParticles.push({
        x: x + (Math.random() - 0.5) * 14 * scale,
        y: y + 8 * scale,
        px: x,
        py: y,
        vx: dirX * 30 + perpX * side,
        vy: wallMode ? -8 - Math.random() * 28 : dirY * 45 + Math.random() * 40,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.65,
        size: (8 + Math.random() * 14) * scale,
        color: 'rgba(198, 204, 216, 0.16)',
        gravity: wallMode ? -14 : 10,
        drag: 0.95,
        twinkle: false,
        isSmoke: true,
      });
    }
  }

  /** Subtle fading smoke wisp & dying nozzle embers once main thrust cuts out at apex */
  public emitApexCoastSmoke(x: number, y: number, scale: number, dt: number): void {
    if (this.reducedMotion) return;
    if (Math.random() < Math.min(0.65, dt * 28) && this.freeParticles.length < this.maxParticles) {
      this.freeParticles.push({
        x: x + (Math.random() - 0.5) * 6 * scale,
        y,
        px: x,
        py: y,
        vx: (Math.random() - 0.5) * 18,
        vy: -12 - Math.random() * 20,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.3,
        size: (5 + Math.random() * 7) * scale,
        color: 'rgba(198, 204, 216, 0.12)',
        gravity: -16,
        drag: 0.96,
        twinkle: false,
        isSmoke: true,
      });
    }
    if (Math.random() < Math.min(0.55, dt * 22) && this.freeParticles.length < this.maxParticles) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 18 + Math.random() * 42;
      this.freeParticles.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 20,
        life: 0,
        maxLife: 0.24 + Math.random() * 0.2,
        size: (1.5 + Math.random() * 1.4) * scale,
        color: Math.random() < 0.5 ? '#FFDF88' : '#E87A0C',
        gravity: 110,
        drag: 0.94,
        twinkle: true,
      });
    }
  }

  /** Build sampled glyph coordinates offscreen after fonts load */
  private buildTextCaches(): void {
    const w = this.width;
    const h = this.height;
    const isMob = this.isMobile;
    const step = this.reducedMotion ? 8 : isMob ? 5 : 5;

    // 2026 / 2027 geometry (Fraunces 900) — positioned high in the open sky above Tugu
    const yearFontSize = Math.min(w * (isMob ? 0.25 : 0.205), h * 0.28, 220);
    const yearY = h * (h < 500 ? 0.34 : isMob ? 0.29 : 0.30);
    const yearFont = `900 ${Math.round(yearFontSize)}px "Fraunces", Georgia, serif`;

    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');
    if (!mctx) return;
    mctx.font = yearFont;
    const w202 = mctx.measureText('202').width;
    const w6 = mctx.measureText('6').width;
    const w7 = mctx.measureText('7').width;
    const wLast = Math.max(w6, w7);
    const totalW = w202 + wLast;
    const startX = (w - totalW) / 2;
    const yearX202 = startX;
    const yearX67 = startX + w202;

    const digit202Points = this.sampleTextAt('202', yearX202, yearY, yearFont, 'left', step, true);
    const digit6Points = this.sampleTextAt('6', yearX67, yearY, yearFont, 'left', step, true);
    const digit7Points = this.sampleTextAt('7', yearX67, yearY, yearFont, 'left', step, true);

    // "Happy New Year!" (Shrikhand)
    const happyLines = isMob ? ['Happy', 'New Year!'] : ['Happy New Year!'];
    const happyFontSize = isMob
      ? Math.min(w * 0.16, 72)
      : Math.min(w * 0.095, h * 0.145, 118);
    const happyY = h * (h < 500 ? 0.35 : isMob ? 0.29 : 0.30);
    const happyNewYear = this.sampleMultiLine(
      happyLines,
      w / 2,
      happyY,
      `400 ${Math.round(happyFontSize)}px "Shrikhand", Georgia, serif`,
      happyFontSize * 1.12,
      step,
      false
    );

    // "Sugeng Enggal Warsa!" (Shrikhand)
    const sugengLines = isMob ? ['Sugeng', 'Enggal Warsa!'] : ['Sugeng Enggal Warsa!'];
    const sugengFontSize = isMob
      ? Math.min(w * 0.12, 54)
      : Math.min(w * 0.072, h * 0.12, 88);
    const sugengY = h * (h < 500 ? 0.35 : isMob ? 0.29 : 0.30);
    const sugengWarsa = this.sampleMultiLine(
      sugengLines,
      w / 2,
      sugengY,
      `400 ${Math.round(sugengFontSize)}px "Shrikhand", Georgia, serif`,
      sugengFontSize * 1.15,
      step,
      false
    );

    // "Happy New Year" (Shrikhand — closing grand finale text)
    const jogjaLines = isMob ? ['Happy', 'New Year'] : ['Happy New Year'];
    const jogjaFontSize = isMob
      ? Math.min(w * 0.145, 64)
      : Math.min(w * 0.09, h * 0.14, 110);
    const jogjaY = h * (h < 500 ? 0.35 : 0.30);
    const jogjaIstimewa = this.sampleMultiLine(
      jogjaLines,
      w / 2,
      jogjaY,
      `400 ${Math.round(jogjaFontSize)}px "Shrikhand", Georgia, serif`,
      jogjaFontSize * 1.12,
      step,
      true
    );

    this.cache = {
      year2026: [...digit202Points, ...digit6Points],
      digit202Points,
      digit6Points,
      digit7Points,
      happyNewYear,
      sugengWarsa,
      jogjaIstimewa,
      yearFontSize,
      yearY,
      yearX202,
      yearX67,
      yearCenterX: w / 2,
      happyLines,
      happyFontSize,
      happyY,
      sugengLines,
      sugengFontSize,
      sugengY,
      jogjaLines,
      jogjaFontSize,
      jogjaY,
    };
  }

  private sampleTextAt(
    text: string,
    x: number,
    y: number,
    font: string,
    align: CanvasTextAlign,
    step: number,
    goldGradient: boolean
  ): Point[] {
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(this.width));
    off.height = Math.max(1, Math.round(this.height));
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return [];
    octx.font = font;
    octx.textAlign = align;
    octx.textBaseline = 'middle';
    octx.fillStyle = '#FFFFFF';
    octx.fillText(text, x, y);

    return this.extractPoints(off, octx, step, goldGradient);
  }

  private sampleMultiLine(
    lines: string[],
    cx: number,
    cy: number,
    font: string,
    lineHeight: number,
    step: number,
    goldGradient: boolean
  ): Point[] {
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(this.width));
    off.height = Math.max(1, Math.round(this.height));
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return [];
    octx.font = font;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillStyle = '#FFFFFF';
    const startY = cy - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => {
      octx.fillText(line, cx, startY + i * lineHeight);
    });
    return this.extractPoints(off, octx, step, goldGradient);
  }

  private extractPoints(
    off: HTMLCanvasElement,
    octx: CanvasRenderingContext2D,
    step: number,
    goldGradient: boolean
  ): Point[] {
    const data = octx.getImageData(0, 0, off.width, off.height).data;
    const rawPoints: Array<{ x: number; y: number }> = [];
    let minY = off.height;
    let maxY = 0;

    for (let y = 0; y < off.height; y += step) {
      for (let x = 0; x < off.width; x += step) {
        const a = data[(y * off.width + x) * 4 + 3];
        if (a > 128) {
          rawPoints.push({ x, y });
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    const spanY = Math.max(1, maxY - minY);
    const maxForText = Math.min(rawPoints.length, this.isMobile ? 1600 : 3400);
    const stride = rawPoints.length > maxForText ? rawPoints.length / maxForText : 1;

    const result: Point[] = [];
    for (let i = 0; i < rawPoints.length; i += stride) {
      const p = rawPoints[Math.floor(i)];
      const ny = (p.y - minY) / spanY;
      let color: string;
      if (goldGradient) {
        if (ny < 0.42) color = '#FBF0CC';
        else if (ny < 0.72) color = '#F6B21A';
        else color = '#E87A0C';
      } else {
        color = ny < 0.5 ? '#FBF0CC' : '#E7E9F2';
      }
      result.push({
        x: p.x + (Math.random() - 0.5) * 1.4,
        y: p.y + (Math.random() - 0.5) * 1.4,
        color,
      });
    }
    return result;
  }

  /** Trigger the massive t=0 3-ring explosion */
  private triggerMainExplosion(cx: number, cy: number): void {
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 16,
      maxRadius: Math.max(this.width, this.height) * 0.56,
      alpha: 1,
      color: '#FFF4C8',
      lineWidth: 5,
    });

    this.skyGlows.push({
      x: cx,
      y: cy,
      radius: Math.max(this.width, this.height) * 0.65,
      color: '#F6B21A',
      alpha: this.reducedMotion ? 0.12 : 0.28,
    });

    const ringSpecs = this.reducedMotion
      ? [
          { count: 70, speed: 240, colors: ['#DDF2FF', '#FFFFFF'] },
          { count: 100, speed: 360, colors: ['#FBF0CC', '#F6B21A', '#E87A0C'] },
        ]
      : [
          { count: 170, speed: 195, colors: ['#DDF2FF', '#9BE0FF', '#FFFFFF'] }, // Inner blue-white
          { count: 230, speed: 315, colors: ['#FBF0CC', '#F7E7B5', '#FFFFFF'] }, // Middle cream
          { count: 320, speed: 455, colors: ['#F6B21A', '#E87A0C', '#FFE38A'] }, // Outer gold-orange
        ];

    for (const ring of ringSpecs) {
      for (let i = 0; i < ring.count; i++) {
        if (this.freeParticles.length >= this.maxParticles) break;
        const angle = (i / ring.count) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
        const spd = ring.speed * (0.68 + Math.random() * 0.55);
        this.freeParticles.push({
          x: cx,
          y: cy,
          px: cx,
          py: cy,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 0,
          maxLife: 1.15 + Math.random() * 0.9,
          size: 1.8 + Math.random() * 2.5,
          color: pickRandom(ring.colors),
          gravity: 130,
          drag: 0.968,
          twinkle: true,
        });
      }
    }

    // Hot casing burst sparks radiating straight from the hovering rocket silhouette
    const casingCount = this.reducedMotion ? 24 : 90;
    for (let i = 0; i < casingCount; i++) {
      if (this.freeParticles.length >= this.maxParticles) break;
      const oy = (Math.random() - 0.5) * 70;
      const angle = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 290;
      this.freeParticles.push({
        x: cx,
        y: cy + oy,
        px: cx,
        py: cy + oy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0,
        maxLife: 0.95 + Math.random() * 0.75,
        size: 2.2 + Math.random() * 2.4,
        color: Math.random() < 0.35 ? '#FFFFFF' : Math.random() < 0.7 ? '#FFE58A' : '#FF7235',
        gravity: 115,
        drag: 0.96,
        twinkle: true,
        crackle: Math.random() < 0.25,
      });
    }

    this.onExplosionSound?.(1.0);
  }

  /** Build morph particles for "2026" keeping 202 and 6 clearly separated */
  private setupMorph2026(): void {
    if (!this.cache) return;
    this.currentStage = '2026';
    const next: MorphParticle[] = [];
    const cx = this.width / 2;
    const cy = this.height * (this.height < 500 ? 0.26 : 0.22);

    for (const p of this.cache.digit202Points) {
      next.push({
        x: cx + (Math.random() - 0.5) * this.width * 0.55,
        y: cy + (Math.random() - 0.5) * this.height * 0.35,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        tx: p.x,
        ty: p.y,
        size: this.isMobile ? 2.4 : 2.9,
        color: p.color,
        silverColor: '#E9EEF6',
        alpha: 1,
        twinklePhase: Math.random() * Math.PI * 2,
        role: 'static202',
        active: true,
        blasted: false,
      });
    }

    for (const p of this.cache.digit6Points) {
      next.push({
        x: cx + (Math.random() - 0.5) * this.width * 0.55,
        y: cy + (Math.random() - 0.5) * this.height * 0.35,
        vx: (Math.random() - 0.5) * 6,
        vy: (Math.random() - 0.5) * 6,
        tx: p.x,
        ty: p.y,
        size: this.isMobile ? 2.4 : 2.9,
        color: p.color,
        silverColor: '#E9EEF6',
        alpha: 1,
        twinklePhase: Math.random() * Math.PI * 2,
        role: 'digit6',
        active: true,
        blasted: false,
      });
    }

    this.morphParticles = next;
  }

  /** Trigger impact that ONLY blasts digit 6 while 202 remains completely untouched */
  private triggerBlastDigitSix(): void {
    if (!this.cache) return;
    this.currentStage = 'BREAK_6';
    const impactX = this.cache.yearX67 + this.cache.yearFontSize * 0.28;
    const impactY = this.cache.yearY;

    this.shockwaves.push({
      x: impactX,
      y: impactY,
      radius: 10,
      maxRadius: this.cache.yearFontSize * 1.45,
      alpha: 0.95,
      color: '#FFE599',
      lineWidth: 3.5,
    });

    this.spawnFireworkBurst(impactX, impactY, 'gold', 'round', 0.8);
    this.onExplosionSound?.(0.6);

    for (const p of this.morphParticles) {
      if (p.role === 'digit6') {
        const dx = p.x - impactX;
        const dy = p.y - impactY;
        const dist = Math.hypot(dx, dy) || 1;
        const force = 7 + Math.random() * 14;
        p.vx = (dx / dist) * force + (Math.random() - 0.5) * 4;
        p.vy = (dy / dist) * force - 2;
        p.blasted = true;
      }
    }
  }

  /** Reform only the blasted digit into "7" while keeping "202" rock steady */
  private setupMorphDigit7(): void {
    if (!this.cache) return;
    this.currentStage = '2027';
    const static202 = this.morphParticles.filter((p) => p.role === 'static202');
    const oldSix = this.morphParticles.filter((p) => p.role === 'digit6');
    const nextDigit7: MorphParticle[] = this.cache.digit7Points.map((pt, i) => {
      const donor = oldSix[i % Math.max(1, oldSix.length)];
      return {
        x: donor ? donor.x : pt.x + (Math.random() - 0.5) * 140,
        y: donor ? donor.y : pt.y + (Math.random() - 0.5) * 140,
        vx: donor ? donor.vx * 0.25 : 0,
        vy: donor ? donor.vy * 0.25 : 0,
        tx: pt.x,
        ty: pt.y,
        size: this.isMobile ? 2.4 : 2.9,
        color: pt.color,
        silverColor: '#F1F5FA',
        alpha: 1,
        twinklePhase: Math.random() * Math.PI * 2,
        role: 'digit7',
        active: true,
        blasted: false,
      };
    });
    this.morphParticles = [...static202, ...nextDigit7];
  }

  /** Turn 2027 silver and gently drift outward */
  private triggerSilverScatter(): void {
    this.currentStage = 'SILVER';
    for (const p of this.morphParticles) {
      p.color = Math.random() < 0.4 ? '#FFFFFF' : '#DDE4F0';
      p.vx += (Math.random() - 0.5) * 4.5;
      p.vy += (Math.random() - 0.5) * 4.5;
      p.blasted = true;
    }
  }

  /** Morph existing particles cleanly to a new greeting phrase */
  private morphToPoints(points: Point[], stageName: string): void {
    this.currentStage = stageName;
    const prev = this.morphParticles;
    const next: MorphParticle[] = points.map((pt, i) => {
      const donor = prev[i % Math.max(1, prev.length)];
      return {
        x: donor ? donor.x : this.width / 2 + (Math.random() - 0.5) * this.width * 0.6,
        y: donor ? donor.y : this.height * 0.36 + (Math.random() - 0.5) * 180,
        vx: donor ? donor.vx * 0.2 : (Math.random() - 0.5) * 4,
        vy: donor ? donor.vy * 0.2 : (Math.random() - 0.5) * 4,
        tx: pt.x,
        ty: pt.y,
        size: this.isMobile ? 2.3 : 2.7,
        color: pt.color,
        silverColor: '#F7E7B5',
        alpha: 1,
        twinklePhase: Math.random() * Math.PI * 2,
        role: 'greeting',
        active: true,
        blasted: false,
      };
    });
    this.morphParticles = next;
  }

  public spawnFireworkBurst(
    cx: number,
    cy: number,
    paletteKey: string,
    style: BurstStyle,
    scale = 1
  ): void {
    const colors = PALETTES[paletteKey] ?? PALETTES.gold;
    const baseCount = this.reducedMotion ? 36 : this.isMobile ? 75 : 130;
    const count = Math.round(baseCount * scale);

    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 8,
      maxRadius: (this.isMobile ? 115 : 185) * scale,
      alpha: 0.72,
      color: colors[0],
      lineWidth: 2.5,
    });

    // Subtle localized sky tint (max 0.25 opacity)
    this.skyGlows.push({
      x: cx,
      y: cy,
      radius: (this.isMobile ? 190 : 320) * scale,
      color: colors[1],
      alpha: 0.22,
    });

    for (let i = 0; i < count; i++) {
      if (this.freeParticles.length >= this.maxParticles) break;
      const angle =
        style === 'ring'
          ? (i / count) * Math.PI * 2
          : Math.random() * Math.PI * 2;
      const speed =
        style === 'ring'
          ? (180 + Math.random() * 25) * scale
          : style === 'willow'
          ? (95 + Math.random() * 145) * scale
          : (80 + Math.random() * 225) * scale;

      this.freeParticles.push({
        x: cx,
        y: cy,
        px: cx,
        py: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: style === 'willow' ? 1.55 + Math.random() * 0.9 : 0.85 + Math.random() * 0.7,
        size: (style === 'willow' ? 1.6 : 1.9) + Math.random() * 1.9,
        color: pickRandom(colors),
        gravity: style === 'willow' ? 155 : 120,
        drag: style === 'willow' ? 0.975 : 0.962,
        twinkle: true,
        crackle: style === 'crackle' && Math.random() < 0.22,
      });
    }
  }

  /** Step simulation and draw frame */
  public renderFrame(params: {
    dt: number;
    t: number; // timeline seconds relative to explosion (0)
    isCelebrating: boolean;
    launchProgress: number; // 0..1
    cloudProgress: number; // 0..1
    rocketFlashIntensity: number; // 0..1
    shockwaveProgress: number; // 0..1
    rocketScreenX: number;
    rocketScreenY: number;
    rocketScale: number;
    ignitionActive: boolean;
    thrustAmount?: number;
    speedIntensity?: number;
    wallMode: boolean;
  }): void {
    const {
      dt,
      t,
      isCelebrating,
      launchProgress,
      cloudProgress,
      rocketFlashIntensity,
      shockwaveProgress,
      rocketScreenX,
      rocketScreenY,
      rocketScale,
      ignitionActive,
      thrustAmount = ignitionActive ? 1 : 0,
      speedIntensity = launchProgress > 0 && launchProgress < 1 ? 1 : 0,
      wallMode,
    } = params;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // 1. Speed lines & drifting cloud only while actively climbing with velocity
    if (launchProgress > 0 && launchProgress < 1 && speedIntensity > 0.04 && !this.reducedMotion) {
      this.drawSpeedLines(ctx, dt, launchProgress * speedIntensity);
      this.drawPassingCloud(ctx, cloudProgress);
    }

    // 2. Soft ignition radial orange glow (fades cleanly when thruster engine cuts out at apex)
    if (ignitionActive && thrustAmount > 0.02 && !isCelebrating) {
      const r = (this.isMobile ? 130 : 180) * rocketScale * (0.45 + 0.55 * thrustAmount);
      const g = ctx.createRadialGradient(rocketScreenX, rocketScreenY, 8, rocketScreenX, rocketScreenY, r);
      g.addColorStop(0, `rgba(255, 225, 140, ${(0.72 * thrustAmount).toFixed(2)})`);
      g.addColorStop(0.45, `rgba(232, 122, 12, ${(0.36 * thrustAmount).toFixed(2)})`);
      g.addColorStop(1, 'rgba(232, 122, 12, 0)');
      ctx.save();
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(rocketScreenX, rocketScreenY, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Synchronize automatic celebration stages directly from t (handles tab switching accurately!)
    if (isCelebrating && this.cache && !this.finaleActive) {
      this.syncCelebrationStages(t);
    }

    // 4. Grand Finale automatic barrage (strictly no full-screen strobe)
    if (this.finaleActive) {
      this.updateFinale(dt);
    }

    // 5. Sky tint glows (behind fireworks)
    this.updateAndDrawSkyGlows(ctx, dt);

    // 6. Solid crisp text fade-in behind particles so lettering matches referensi-adegan.jpg
    if (this.cache && !this.finaleActive) {
      this.drawSolidTextBacking(ctx, t);
    } else if (this.cache && this.finaleTextActive && !this.finaleJogjaExploded) {
      const alpha = clamp01((this.finaleTextElapsed - 0.30) / 0.52);
      if (alpha > 0) {
        this.drawSolidLines(
          ctx,
          this.cache.jogjaLines,
          this.width / 2,
          this.cache.jogjaY,
          `400 ${Math.round(this.cache.jogjaFontSize)}px "Shrikhand", Georgia, serif`,
          this.cache.jogjaFontSize * 1.12,
          alpha,
          true
        );
      }
    }

    // 7. Update & draw morph particles
    this.updateAndDrawMorphParticles(ctx, dt);

    // 8. Update & draw mini launching rockets (tap fireworks, finale, digit-6 striker)
    this.updateAndDrawMiniRockets(ctx, dt);

    // 9. Update & draw free firework/spark/smoke particles
    this.updateAndDrawFreeParticles(ctx, dt);

    // 10. Shockwave rings
    this.updateAndDrawShockwaves(ctx, dt);

    // 11. Main t=0 flash (0.35s golden wash + white core + shockwave)
    if (isCelebrating && t >= 0 && t < 0.9 && !this.finaleActive) {
      this.drawMainFlashAndWave(ctx, rocketFlashIntensity, shockwaveProgress);
    }

    // Avoid unused warning for wallMode while preserving signature clarity
    void wallMode;
  }

  private syncCelebrationStages(t: number): void {
    const cx = this.width / 2;
    const cy = this.height * (this.height < 500 ? 0.26 : 0.22);

    if (t >= TIMELINE_EVENTS.EXPLOSION && !this.triggeredMainExplosion) {
      this.triggeredMainExplosion = true;
      // Only spawn full explosion if tab arrived near t=0..1.2
      if (t < 1.2) {
        this.triggerMainExplosion(cx, cy);
      }
    }

    if (t >= TIMELINE_EVENTS.TEXT_2026 && t < TIMELINE_EVENTS.HIT_SIX && this.currentStage !== '2026') {
      this.setupMorph2026();
    }

    if (t >= TIMELINE_EVENTS.HIT_SIX - 0.35 && t < TIMELINE_EVENTS.HIT_SIX && !this.triggeredHitSixRocket) {
      this.triggeredHitSixRocket = true;
      if (this.cache) {
        this.miniRockets.push({
          startX: this.width + 20,
          startY: this.height * 0.52,
          targetX: this.cache.yearX67 + this.cache.yearFontSize * 0.28,
          targetY: this.cache.yearY,
          elapsed: 0,
          duration: 0.35,
          color: '#FFF0A8',
          kind: 'hitSix',
          style: 'round',
        });
      }
    }

    if (t >= TIMELINE_EVENTS.HIT_SIX && t < TIMELINE_EVENTS.TEXT_2027 && !this.triggeredHitSixBurst) {
      this.triggeredHitSixBurst = true;
      if (this.currentStage === 'IDLE') this.setupMorph2026();
      this.triggerBlastDigitSix();
    }

    if (t >= TIMELINE_EVENTS.TEXT_2027 && t < TIMELINE_EVENTS.SILVER_SCATTER && this.currentStage !== '2027') {
      if (this.currentStage === 'IDLE') this.setupMorph2026();
      this.setupMorphDigit7();
    }

    if (t >= TIMELINE_EVENTS.SILVER_SCATTER && t < TIMELINE_EVENTS.HAPPY_NEW_YEAR && !this.triggeredSilverBurst) {
      this.triggeredSilverBurst = true;
      if (this.currentStage === 'IDLE') this.setupMorphDigit7();
      this.triggerSilverScatter();
    }

    if (t >= TIMELINE_EVENTS.HAPPY_NEW_YEAR && t < TIMELINE_EVENTS.SUGENG_WARSA && this.currentStage !== 'HAPPY') {
      if (this.cache) {
        this.morphToPoints(this.cache.happyNewYear, 'HAPPY');
      }
    }

    if (t >= TIMELINE_EVENTS.SUGENG_WARSA && t < TIMELINE_EVENTS.PERSONAL_GREETING && this.currentStage !== 'SUGENG') {
      if (this.cache) {
        this.morphToPoints(this.cache.sugengWarsa, 'SUGENG');
        this.onGamelanSound?.();
      }
    }

    if (t >= TIMELINE_EVENTS.PERSONAL_GREETING && this.currentStage !== 'PERSONAL') {
      this.currentStage = 'PERSONAL';
      // Gently scatter old particle text to let crisp HTML personal wish shine
      for (const p of this.morphParticles) {
        p.vx += (Math.random() - 0.5) * 4;
        p.vy += -1 - Math.random() * 3;
        p.blasted = true;
      }
    }
  }

  private updateFinale(dt: number): void {
    this.finaleElapsed += dt;

    if (this.finaleElapsed <= this.finaleDuration) {
      const progress = this.finaleElapsed / this.finaleDuration;
      // Intense rapid-fire barrage so the shorter finale feels thrilling and packed!
      const rate = progress > 0.65 ? 6.5 : 4.5;
      this.finaleSpawnTimer -= dt;
      if (this.finaleSpawnTimer <= 0) {
        this.finaleSpawnTimer = 1 / rate;
        const tx = this.width * (0.12 + Math.random() * 0.76);
        const ty = this.height * (0.12 + Math.random() * 0.40);
        const paletteKey = pickRandom(PALETTE_KEYS);
        const styles: BurstStyle[] = ['round', 'ring', 'willow', 'crackle'];
        this.spawnFireworkBurst(tx, ty, paletteKey, pickRandom(styles), 0.78 + Math.random() * 0.45);
        this.onFinaleBurstSound?.(0.95 + Math.random() * 0.45);
      }
    }

    if (this.finaleElapsed >= this.finaleDuration - 0.9 && !this.finaleTextActive && this.cache) {
      this.finaleTextActive = true;
      this.finaleTextElapsed = 0;
      this.finaleJogjaRocketLaunched = false;
      this.finaleJogjaExploded = false;
      this.morphToPoints(this.cache.jogjaIstimewa, 'JOGJA');
      this.onGamelanSound?.();
    }

    if (this.finaleTextActive) {
      this.finaleTextElapsed += dt;

      // Launch 1 hero rocket straight into "Happy New Year" promptly without dragging
      if (this.finaleTextElapsed >= 1.35 && !this.finaleJogjaRocketLaunched && this.cache) {
        this.finaleJogjaRocketLaunched = true;
        this.miniRockets.push({
          startX: this.width / 2 + (this.isMobile ? 28 : 54),
          startY: this.height * 0.78,
          targetX: this.width / 2,
          targetY: this.cache.jogjaY,
          elapsed: 0,
          duration: 0.58,
          color: '#FFF4C2',
          kind: 'hitJogja',
          style: 'round',
        });
      }

      // Safety fallback in case frame hitch skips miniRocket arrival
      if (this.finaleTextElapsed >= 2.05 && !this.finaleJogjaExploded) {
        this.triggerBlastJogjaIstimewa();
      }
    }

    // After the final explosion scatters sparks outward, gather them briskly into the sparkling heart ("love")
    if (this.finaleJogjaExploded) {
      this.finaleBlastElapsed += dt;
      if (this.finaleBlastElapsed >= 0.68 && !this.finaleHeartActive) {
        this.triggerHeartFormation();
      }
    }

    // Once the heart is formed, keep lively alternating crackling sparks popping off the heart rim
    if (this.finaleHeartActive) {
      this.finaleHeartElapsed += dt;
      if (this.finaleHeartElapsed >= 0.8 && this.finaleHeartPoints.length > 0 && !this.reducedMotion) {
        this.finaleHeartSparkTimer -= dt;
        if (this.finaleHeartSparkTimer <= 0) {
          this.finaleHeartSparkTimer = 0.075;
          const popCount = this.isMobile ? 2 : 3;
          for (let i = 0; i < popCount; i++) {
            if (this.freeParticles.length >= this.maxParticles) break;
            const pt = pickRandom(this.finaleHeartPoints);
            const ang = Math.random() * Math.PI * 2;
            const spd = 18 + Math.random() * 44;
            this.freeParticles.push({
              x: pt.x + (Math.random() - 0.5) * 3,
              y: pt.y + (Math.random() - 0.5) * 3,
              px: pt.x,
              py: pt.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 8,
              life: 0,
              maxLife: 0.30 + Math.random() * 0.34,
              size: (this.isMobile ? 1.15 : 1.45) + Math.random() * 0.9,
              color: Math.random() < 0.38 ? '#FFF7D6' : Math.random() < 0.72 ? '#FFD56B' : '#FF77AD',
              gravity: 48,
              drag: 0.93,
              twinkle: true,
              crackle: true,
            });
          }
        }
      }
    }
  }

  private buildHeartPoints(): void {
    const cx = this.width / 2;
    const cy = this.height * (this.isMobile ? 0.30 : 0.27);
    const scale = this.isMobile
      ? Math.min(this.width * 0.0225, this.height * 0.0132, 10.6)
      : Math.min(this.width * 0.0122, this.height * 0.0128, 13.8);

    const heartPalette = ['#FF4F93', '#FF85BA', '#FFD966', '#FFF6D6', '#FF6C9F'];
    const outlineCount = this.isMobile ? 116 : 164;
    const innerCount = this.isMobile ? 64 : 96;
    const pts: Array<{ x: number; y: number; angle: number; color: string; isOutline: boolean }> = [];

    // Sample finely and resample by cumulative arc length so cleft & tip never bunch up
    const samples = 1024;
    const sampleX = new Float32Array(samples + 1);
    const sampleY = new Float32Array(samples + 1);
    const sampleA = new Float32Array(samples + 1);
    const cumLen = new Float32Array(samples + 1);

    for (let s = 0; s <= samples; s++) {
      const a = (s / samples) * Math.PI * 2;
      const sinA = Math.sin(a);
      sampleA[s] = a;
      sampleX[s] = 16 * sinA * sinA * sinA;
      sampleY[s] = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      if (s > 0) {
        cumLen[s] = cumLen[s - 1] + Math.hypot(sampleX[s] - sampleX[s - 1], sampleY[s] - sampleY[s - 1]);
      }
    }

    const totalLen = cumLen[samples];
    const jitterAmp = this.isMobile ? 1.8 : 2.4;
    let sIdx = 0;
    for (let i = 0; i < outlineCount; i++) {
      const targetLen = (i / outlineCount) * totalLen;
      while (sIdx < samples - 1 && cumLen[sIdx + 1] < targetLen) {
        sIdx++;
      }
      const segLen = Math.max(1e-6, cumLen[sIdx + 1] - cumLen[sIdx]);
      const t = (targetLen - cumLen[sIdx]) / segLen;
      const hx = sampleX[sIdx] + (sampleX[sIdx + 1] - sampleX[sIdx]) * t;
      const hy = sampleY[sIdx] + (sampleY[sIdx + 1] - sampleY[sIdx]) * t;
      const ang = sampleA[sIdx] + (sampleA[sIdx + 1] - sampleA[sIdx]) * t;
      pts.push({
        x: cx + hx * scale + (Math.random() - 0.5) * jitterAmp * 2,
        y: cy + hy * scale + (Math.random() - 0.5) * jitterAmp * 2,
        angle: ang,
        color: heartPalette[i % heartPalette.length],
        isOutline: true,
      });
    }

    // Even phyllotaxis stardust inside the heart so there are no lumpy clusters
    const goldenAngle = 2.399963229728653;
    for (let i = 0; i < innerCount; i++) {
      const a = (i * goldenAngle) % (Math.PI * 2);
      const rFrac = 0.22 + Math.sqrt((i + 0.5) / innerCount) * 0.60;
      const sinA = Math.sin(a);
      const hx = 16 * sinA * sinA * sinA * rFrac;
      const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * rFrac;
      pts.push({
        x: cx + hx * scale + (Math.random() - 0.5) * jitterAmp * 2,
        y: cy + hy * scale + (Math.random() - 0.5) * jitterAmp * 2,
        angle: a,
        color: i % 3 === 0 ? '#FFF6D6' : i % 2 === 0 ? '#FF87BA' : '#FFD966',
        isOutline: false,
      });
    }

    this.finaleHeartPoints = pts;
  }

  private reassignHeartTargets(): void {
    const pts = this.finaleHeartPoints;
    if (pts.length === 0) return;
    let idx = 0;
    for (const p of this.morphParticles) {
      if (!p.active || !p.isHeart) continue;
      const target = pts[idx % pts.length];
      p.tx = target.x;
      p.ty = target.y;
      p.heartAngle = target.angle;
      idx++;
    }
  }

  private triggerHeartFormation(): void {
    if (this.finaleHeartActive) return;
    this.finaleHeartActive = true;
    this.finaleHeartElapsed = 0;
    this.finaleHeartSparkTimer = 0;
    this.currentStage = 'HEART';
    this.buildHeartPoints();

    const pts = this.finaleHeartPoints;
    if (pts.length === 0) return;

    const cx = this.width / 2;
    const cy = this.height * (this.isMobile ? 0.30 : 0.27);

    // Subtle romantic rose-gold halo glow behind the forming heart
    this.skyGlows.push({
      x: cx,
      y: cy,
      radius: this.isMobile ? 250 : 420,
      color: '#FF7EB6',
      alpha: 0.22,
    });

    // Reassign scattered firework sparks to form the glowing heart shape!
    const existing = this.morphParticles.filter((p) => p.active);
    const needed = pts.length;
    const nextMorphs: MorphParticle[] = [];

    for (let i = 0; i < needed; i++) {
      const target = pts[i];
      const src = existing[i % Math.max(1, existing.length)];
      const startX = src ? src.x : cx + (Math.random() - 0.5) * 180;
      const startY = src ? src.y : cy + (Math.random() - 0.5) * 140;
      const baseSize = target.isOutline
        ? (this.isMobile ? 1.45 : 1.8) + Math.random() * 0.6
        : (this.isMobile ? 0.95 : 1.2) + Math.random() * 0.55;
      nextMorphs.push({
        x: startX,
        y: startY,
        vx: src ? src.vx * 0.35 : 0,
        vy: src ? src.vy * 0.35 : 0,
        tx: target.x,
        ty: target.y,
        size: baseSize,
        color: target.color,
        silverColor: '#FFFFFF',
        alpha: 1,
        twinklePhase: Math.random() * Math.PI * 2,
        role: 'greeting',
        active: true,
        blasted: false,
        blastSlow: false,
        isHeart: true,
        heartAngle: target.angle,
        heartGroup: i % 3,
        heartBaseColor: target.color,
        heartBaseSize: baseSize,
      });
    }

    this.morphParticles = nextMorphs;
  }

  /** Explode "Happy New Year" from its exact center so sparks scatter outward before forming the final heart */
  private triggerBlastJogjaIstimewa(): void {
    if (this.finaleJogjaExploded || !this.cache) return;
    this.finaleJogjaExploded = true;
    this.finaleBlastElapsed = 0;
    this.currentStage = 'JOGJA_BLAST';

    const cx = this.width / 2;
    const cy = this.cache.jogjaY;

    // Double golden shockwave rings
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 12,
      maxRadius: Math.min(this.width, this.height) * 0.56,
      alpha: 0.96,
      color: '#FFF2B8',
      lineWidth: 4.5,
    });
    this.shockwaves.push({
      x: cx,
      y: cy,
      radius: 8,
      maxRadius: Math.min(this.width, this.height) * 0.36,
      alpha: 0.88,
      color: '#F6B21A',
      lineWidth: 3,
    });

    // Warm golden flash halo right behind the exploded text
    this.skyGlows.push({
      x: cx,
      y: cy,
      radius: this.isMobile ? 280 : 480,
      color: '#FFE590',
      alpha: 0.34,
    });

    // Layered firework bursts radiating from center of "Happy New Year"
    this.spawnFireworkBurst(cx, cy, 'gold', 'round', 1.35);
    this.spawnFireworkBurst(cx, cy, 'silver', 'crackle', 0.95);
    this.onFinaleBurstSound?.(1.45);

    // Blast every "Jogja Istimewa" particle outward with soaring/swirling drift
    for (const p of this.morphParticles) {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = dx / dist;
      const ny = dy / dist;
      const radialSpeed = (this.isMobile ? 4.8 : 7.2) + Math.random() * (this.isMobile ? 9.5 : 14.5);
      // Slight swirling tangential drift + gentle upward lift so pieces visibly fly apart!
      const swirl = (Math.random() - 0.5) * 4.5;
      p.vx = nx * radialSpeed - ny * swirl;
      p.vy = ny * radialSpeed + nx * swirl - (2.2 + Math.random() * 4.2);
      p.size = (this.isMobile ? 2.6 : 3.2) + Math.random() * 1.4;
      p.alpha = 1;
      p.color = Math.random() < 0.25 ? '#FFFFFF' : Math.random() < 0.65 ? '#FFE58A' : p.color;
      p.blasted = true;
      p.blastSlow = true;
    }
  }

  private drawSolidTextBacking(ctx: CanvasRenderingContext2D, t: number): void {
    const c = this.cache;
    if (!c) return;
    const yearFont = `900 ${Math.round(c.yearFontSize)}px "Fraunces", Georgia, serif`;

    // Solid backing for "202" during 2026 -> 2027
    if (t >= 1.35 && t < 4.5) {
      const a = clamp01((t - 1.35) / 0.45);
      this.drawGoldDigit(ctx, '202', c.yearX202, c.yearY, yearFont, a);
    }

    // Solid backing for "6" before it breaks
    if (t >= 1.35 && t < 2.2) {
      const a = clamp01((t - 1.35) / 0.45);
      this.drawGoldDigit(ctx, '6', c.yearX67, c.yearY, yearFont, a);
    }

    // Solid backing for "7" once reformed
    if (t >= 3.25 && t < 4.5) {
      const a = clamp01((t - 3.25) / 0.4);
      this.drawGoldDigit(ctx, '7', c.yearX67, c.yearY, yearFont, a);
    }

    // Solid backing for "Happy New Year!"
    if (t >= 5.85 && t < 9.0) {
      const fadeIn = clamp01((t - 5.85) / 0.45);
      const fadeOut = clamp01((9.0 - t) / 0.3);
      this.drawSolidLines(
        ctx,
        c.happyLines,
        this.width / 2,
        c.happyY,
        `400 ${Math.round(c.happyFontSize)}px "Shrikhand", Georgia, serif`,
        c.happyFontSize * 1.12,
        Math.min(fadeIn, fadeOut),
        false
      );
    }

    // Solid backing for "Sugeng Enggal Warsa!"
    if (t >= 9.35 && t < 12.5) {
      const fadeIn = clamp01((t - 9.35) / 0.45);
      const fadeOut = clamp01((12.5 - t) / 0.3);
      this.drawSolidLines(
        ctx,
        c.sugengLines,
        this.width / 2,
        c.sugengY,
        `400 ${Math.round(c.sugengFontSize)}px "Shrikhand", Georgia, serif`,
        c.sugengFontSize * 1.15,
        Math.min(fadeIn, fadeOut),
        false
      );
    }
  }

  private drawGoldDigit(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    font: string,
    alpha: number
  ): void {
    const h = this.cache?.yearFontSize ?? 140;
    const grad = ctx.createLinearGradient(0, y - h * 0.45, 0, y + h * 0.42);
    grad.addColorStop(0, '#FBF0CC');
    grad.addColorStop(0.45, '#F6B21A');
    grad.addColorStop(1, '#E87A0C');

    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    // Lightweight soft amber halo pass without heavy Gaussian shadowBlur
    ctx.globalAlpha = alpha * 0.22;
    ctx.fillStyle = '#F6B21A';
    ctx.fillText(text, x, y);
    ctx.globalAlpha = alpha * 0.92;
    ctx.fillStyle = grad;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  private drawSolidLines(
    ctx: CanvasRenderingContext2D,
    lines: string[],
    cx: number,
    cy: number,
    font: string,
    lineHeight: number,
    alpha: number,
    gold: boolean
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha * 0.95;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (gold) {
      const grad = ctx.createLinearGradient(0, cy - lineHeight * 0.6, 0, cy + lineHeight * 0.6);
      grad.addColorStop(0, '#FBF0CC');
      grad.addColorStop(0.55, '#F6B21A');
      grad.addColorStop(1, '#E87A0C');
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = '#F6E6B8';
    }
    const startY = cy - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, i) => {
      ctx.fillText(line, cx, startY + i * lineHeight);
    });
    ctx.restore();
  }

  private updateAndDrawMorphParticles(ctx: CanvasRenderingContext2D, dt: number): void {
    if (this.morphParticles.length === 0) return;
    const frameScale = Math.min(2.2, dt * 60);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    let aliveCount = 0;
    for (let i = 0; i < this.morphParticles.length; i++) {
      const p = this.morphParticles[i];
      if (!p.active) continue;

      if (p.blasted) {
        p.x += p.vx * frameScale;
        p.y += p.vy * frameScale;
        if (p.blastSlow) {
          // Graceful floating/flying scatter after "Jogja Istimewa" bursts
          p.vy += 0.036 * frameScale;
          p.vx *= Math.pow(0.985, frameScale);
          p.vy *= Math.pow(0.988, frameScale);
          p.vx += Math.sin(p.twinklePhase * 0.65) * 0.045 * frameScale;
          p.alpha -= 0.0072 * frameScale;
        } else {
          p.vy += 0.08 * frameScale;
          p.vx *= Math.pow(0.965, frameScale);
          p.alpha -= 0.015 * frameScale;
        }
        if (p.alpha <= 0.02) {
          p.active = false;
          continue;
        }
      } else {
        // Responsive spring convergence for crisp particle glyphs
        p.vx += (p.tx - p.x) * 0.085 * frameScale;
        p.vy += (p.ty - p.y) * 0.085 * frameScale;
        const damping = Math.pow(0.78, frameScale);
        p.vx *= damping;
        p.vy *= damping;
        p.x += p.vx * frameScale;
        p.y += p.vy * frameScale;
      }

      p.twinklePhase += dt * 7;
      if (p.isHeart) {
        // Alternating crackling firework sparks + smooth chasing wave around the arc-length heart
        const ang = p.heartAngle ?? 0;
        const formed = clamp01((this.finaleHeartElapsed - 0.35) / 0.7);
        const chaseWave = Math.pow(0.5 + 0.5 * Math.sin(ang * 2 - this.finaleHeartElapsed * 4.4), 3);
        const turnSlot = Math.floor(this.finaleHeartElapsed * 3.8) % 3;
        const isMyTurn = p.heartGroup === turnSlot;
        const flare = formed * (0.42 * chaseWave + (isMyTurn ? 0.68 : 0));
        const baseSize = p.heartBaseSize ?? p.size;
        const drawSize = baseSize * (0.86 + flare * 0.50);
        const baseCol = p.heartBaseColor ?? p.color;
        const sparkAlpha = formed > 0.1 ? Math.max(0.22, Math.min(1, 0.25 + flare * 0.85)) : 0.92;

        // Soft glowing ember halo on active alternating sparks (kept restrained for crisp additive blend)
        if (flare > 0.45 && formed > 0.2) {
          ctx.globalAlpha = Math.max(0, Math.min(0.24, p.alpha * flare * 0.24));
          ctx.fillStyle = isMyTurn ? '#FFD966' : '#FF6C9F';
          ctx.beginPath();
          ctx.arc(p.x, p.y, drawSize * 2.15, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp spark core
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * sparkAlpha));
        ctx.fillStyle = flare > 0.72 ? '#FFFFFF' : isMyTurn && formed > 0.2 ? '#FFE58A' : baseCol;
        ctx.beginPath();
        ctx.arc(p.x, p.y, drawSize, 0, Math.PI * 2);
        ctx.fill();

        // Delicate 4-point crackle star glint on active peak sparks
        if (i % 3 === 0 && flare > 0.62 && formed > 0.25) {
          const glintLen = drawSize * (2.2 + flare * 1.15);
          ctx.globalAlpha = Math.max(0, Math.min(0.82, p.alpha * flare * 0.8));
          ctx.strokeStyle = isMyTurn ? '#FFF7D6' : '#FFD1E6';
          ctx.lineWidth = 0.85;
          ctx.beginPath();
          ctx.moveTo(p.x - glintLen, p.y);
          ctx.lineTo(p.x + glintLen, p.y);
          ctx.moveTo(p.x, p.y - glintLen);
          ctx.lineTo(p.x, p.y + glintLen);
          ctx.stroke();
        }
      } else {
        const flicker = 0.78 + 0.22 * Math.sin(p.twinklePhase);
        ctx.globalAlpha = Math.max(0, Math.min(1, p.alpha * flicker));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      aliveCount++;
    }
    ctx.restore();

    if (aliveCount === 0) {
      this.morphParticles = [];
    }
  }

  private updateAndDrawMiniRockets(ctx: CanvasRenderingContext2D, dt: number): void {
    const remaining: MiniRocket[] = [];
    for (const r of this.miniRockets) {
      r.elapsed += dt;
      const p = clamp01(r.elapsed / r.duration);
      const eased = easeOutCubic(p);
      const x = r.startX + (r.targetX - r.startX) * eased;
      const y = r.startY + (r.targetY - r.startY) * eased;

      // Tail spark (richer comet tail for the single "hitJogja" firework rocket)
      const isHeroJogja = r.kind === 'hitJogja';
      const trailCount = isHeroJogja ? 3 : 1;
      for (let ti = 0; ti < trailCount; ti++) {
        if (this.freeParticles.length < this.maxParticles) {
          this.freeParticles.push({
            x: x + (Math.random() - 0.5) * (isHeroJogja ? 5 : 0),
            y: y + (Math.random() - 0.5) * (isHeroJogja ? 5 : 0),
            px: x,
            py: y,
            vx: (Math.random() - 0.5) * (isHeroJogja ? 48 : 24),
            vy: (isHeroJogja ? 42 : 15) + Math.random() * (isHeroJogja ? 45 : 25),
            life: 0,
            maxLife: isHeroJogja ? 0.44 : 0.28,
            size: isHeroJogja ? 2.8 : 2.1,
            color: isHeroJogja ? (ti === 0 ? '#FFFFFF' : '#F6B21A') : '#FFF0C2',
            gravity: isHeroJogja ? 95 : 80,
            drag: 0.94,
            twinkle: isHeroJogja,
          });
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (isHeroJogja) {
        const halo = ctx.createRadialGradient(x, y, 2, x, y, 22);
        halo.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
        halo.addColorStop(0.4, 'rgba(246, 178, 26, 0.65)');
        halo.addColorStop(1, 'rgba(246, 178, 26, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(x, y, isHeroJogja ? 5.6 : 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (p < 1) {
        remaining.push(r);
      } else if (r.kind === 'hitJogja') {
        this.triggerBlastJogjaIstimewa();
      } else if (r.kind !== 'hitSix') {
        const palKey = pickRandom(PALETTE_KEYS);
        this.spawnFireworkBurst(r.targetX, r.targetY, palKey, r.style, 0.9);
        this.onMiniBurstSound?.();
      }
    }
    this.miniRockets = remaining;
  }

  private updateAndDrawFreeParticles(ctx: CanvasRenderingContext2D, dt: number): void {
    if (this.freeParticles.length === 0) return;
    const frameScale = Math.min(2.2, dt * 60);
    const next: FreeParticle[] = [];

    // Draw smoke normally first
    for (let i = 0; i < this.freeParticles.length; i++) {
      const p = this.freeParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) continue;

      p.px = p.x;
      p.py = p.y;
      const dragPow = Math.pow(p.drag, frameScale);
      p.vx *= dragPow;
      p.vy *= dragPow;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.isSmoke) {
        const alpha = (1 - p.life / p.maxLife) * 0.34;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#E3E8F2';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 + (p.life / p.maxLife) * 1.1), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        next.push(p);
        continue;
      }

      if (p.crackle && p.life > p.maxLife * 0.65 && Math.random() < 0.14) {
        p.crackle = false;
        for (let k = 0; k < 3; k++) {
          if (next.length + this.freeParticles.length >= this.maxParticles) break;
          const a = Math.random() * Math.PI * 2;
          next.push({
            x: p.x,
            y: p.y,
            px: p.x,
            py: p.y,
            vx: Math.cos(a) * 65,
            vy: Math.sin(a) * 65,
            life: 0,
            maxLife: 0.22,
            size: 1.5,
            color: '#FFFFFF',
            gravity: 90,
            drag: 0.92,
            twinkle: true,
          });
        }
      }

      next.push(p);
    }

    // Additive pass for bright sparks & trails
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < next.length; i++) {
      const p = next[i];
      if (p.isSmoke) continue;
      const ratio = 1 - p.life / p.maxLife;
      const twinkle = p.twinkle ? 0.68 + 0.32 * Math.sin(p.life * 32 + i) : 1;
      ctx.globalAlpha = Math.max(0, ratio * twinkle);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.8, p.size * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    this.freeParticles = next;
  }

  private updateAndDrawShockwaves(ctx: CanvasRenderingContext2D, dt: number): void {
    const next: Shockwave[] = [];
    for (const s of this.shockwaves) {
      s.radius += (s.maxRadius - s.radius) * Math.min(1, dt * 6.5);
      s.alpha -= dt * 1.45;
      if (s.alpha <= 0.02) continue;

      ctx.save();
      ctx.globalAlpha = s.alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      next.push(s);
    }
    this.shockwaves = next;
  }

  private updateAndDrawSkyGlows(ctx: CanvasRenderingContext2D, dt: number): void {
    const next: SkyTintGlow[] = [];
    for (const g of this.skyGlows) {
      g.alpha -= dt * 0.36;
      if (g.alpha <= 0.01) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const grad = ctx.createRadialGradient(g.x, g.y, 10, g.x, g.y, g.radius);
      grad.addColorStop(0, g.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.min(0.25, g.alpha);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      next.push(g);
    }
    this.skyGlows = next;
  }

  private drawMainFlashAndWave(
    ctx: CanvasRenderingContext2D,
    flashIntensity: number,
    shockwaveProgress: number
  ): void {
    const cx = this.width / 2;
    const cy = this.height * (this.height < 500 ? 0.26 : 0.22);

    if (!this.reducedMotion && flashIntensity > 0) {
      // Golden flash screen wash (0.35s)
      ctx.save();
      ctx.fillStyle = `rgba(246, 178, 26, ${flashIntensity * 0.88})`;
      ctx.fillRect(0, 0, this.width, this.height);

      // Blinding white core
      const coreR = Math.min(this.width, this.height) * (0.28 + (1 - flashIntensity) * 0.14);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, coreR);
      grad.addColorStop(0, `rgba(255, 255, 255, ${flashIntensity})`);
      grad.addColorStop(0.5, `rgba(255, 236, 168, ${flashIntensity * 0.85})`);
      grad.addColorStop(1, 'rgba(246, 178, 26, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (shockwaveProgress > 0 && shockwaveProgress < 1) {
      const r = shockwaveProgress * Math.max(this.width, this.height) * 0.65;
      ctx.save();
      ctx.globalAlpha = (1 - shockwaveProgress) * 0.9;
      ctx.strokeStyle = '#FFF7D6';
      ctx.lineWidth = Math.max(1.5, 6 * (1 - shockwaveProgress));
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawSpeedLines(ctx: CanvasRenderingContext2D, dt: number, launchProgress: number): void {
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineCap = 'round';
    const intensity = Math.min(1, launchProgress * 1.4);
    for (const line of this.speedLines) {
      line.y += line.speed * dt * (0.6 + launchProgress * 1.6);
      if (line.y > 1.2) {
        line.y = -0.2;
        line.x = Math.random();
      }
      ctx.globalAlpha = line.alpha * intensity;
      ctx.lineWidth = 1.6;
      const sx = line.x * this.width;
      const sy = line.y * this.height;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + line.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawPassingCloud(ctx: CanvasRenderingContext2D, progress: number): void {
    if (progress <= 0 || progress >= 1) return;
    const x = this.width * (0.28 + progress * 0.48);
    const y = -80 + progress * (this.height * 0.95);
    const alpha = Math.sin(progress * Math.PI) * 0.14;
    const r = (this.isMobile ? 95 : 165);

    ctx.save();
    const grad = ctx.createRadialGradient(x, y, r * 0.12, x, y, r);
    grad.addColorStop(0, `rgba(210, 218, 235, ${alpha.toFixed(3)})`);
    grad.addColorStop(0.55, `rgba(180, 190, 214, ${(alpha * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(180, 190, 214, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.4, r * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
