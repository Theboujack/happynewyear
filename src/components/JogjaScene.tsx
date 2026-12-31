import React, { useMemo } from 'react';
import {
  SceneLayoutConfig,
  generateStars,
} from '../utils/sceneLayout';
import { CameraParallax } from '../utils/timeLogic';

interface JogjaSceneProps {
  layout: SceneLayoutConfig;
  parallax: CameraParallax;
  fusePathRef: React.RefObject<SVGPathElement | null>;
  fuseProgress: number; // 0..1
  ignitionActive: boolean;
  rocketLaunched: boolean;
  rocketExploded: boolean;
  catStartled: boolean;
  hasWish: boolean;
  wishScrollUnrolled: boolean;
  // Interactive match state (in SVG viewBox coordinates)
  showInteractiveMatch: boolean;
  matchHeadX: number;
  matchHeadY: number;
  matchFlameActive: boolean;
  matchDragging: boolean;
  matchHintVisible: boolean;
}

export const JogjaScene: React.FC<JogjaSceneProps> = ({
  layout,
  parallax,
  fusePathRef,
  fuseProgress,
  ignitionActive,
  rocketLaunched,
  rocketExploded,
  catStartled,
  hasWish,
  wishScrollUnrolled,
  showInteractiveMatch,
  matchHeadX,
  matchHeadY,
  matchFlameActive,
  matchDragging,
  matchHintVisible,
}) => {
  const stars = useMemo(
    () => generateStars(layout.width, layout.height, 120),
    [layout.width, layout.height]
  );

  // Camera parallax pixel translations in SVG viewBox units
  const skyY = (parallax.skyShiftPct / 100) * layout.height;
  const tuguY = (parallax.tuguShiftPct / 100) * layout.height;
  const bridgeY = (parallax.bridgeShiftPct / 100) * layout.height;
  const wallYShift = (parallax.wallShiftPct / 100) * layout.height;
  const rocketRiseY = -(parallax.rocketRisePct / 100) * layout.height;

  const deckLights = useMemo(() => {
    const pts: number[] = [];
    const step = layout.isMobile ? 26 : 36;
    for (let x = 20; x < layout.width; x += step) {
      pts.push(x);
    }
    return pts;
  }, [layout.width, layout.isMobile]);

  const buildings = useMemo(() => {
    if (layout.isMobile) {
      return [
        { x: -10, y: 925, w: 68, h: 160 },
        { x: 52, y: 895, w: 58, h: 190 },
        { x: 160, y: 935, w: 64, h: 150 },
        { x: 222, y: 880, w: 68, h: 205 },
        { x: 288, y: 918, w: 62, h: 167 },
        { x: 350, y: 890, w: 68, h: 195 },
        { x: 422, y: 920, w: 72, h: 165 },
        { x: 492, y: 878, w: 80, h: 207 },
        { x: 562, y: 930, w: 55, h: 155 },
      ];
    }
    return [
      { x: -20, y: 745, w: 120, h: 160 },
      { x: 86, y: 705, w: 96, h: 200 },
      { x: 170, y: 760, w: 105, h: 145 },
      { x: 430, y: 735, w: 112, h: 170 },
      { x: 530, y: 690, w: 98, h: 215 },
      { x: 618, y: 748, w: 128, h: 157 },
      { x: 742, y: 715, w: 96, h: 190 },
      { x: 830, y: 752, w: 115, h: 153 },
      { x: 960, y: 702, w: 110, h: 203 },
      { x: 1068, y: 738, w: 126, h: 167 },
      { x: 1188, y: 688, w: 108, h: 217 },
      { x: 1288, y: 732, w: 125, h: 173 },
      { x: 1405, y: 700, w: 118, h: 205 },
      { x: 1510, y: 752, w: 115, h: 153 },
    ];
  }, [layout.isMobile]);

  const fuseDashLength = 1000;
  const fuseOffset = fuseProgress * fuseDashLength;

  // Match angle: tilted nicely when resting, angled toward fuse when dragging/active
  const matchStickLen = layout.isMobile ? 64 : 74;
  const matchAngleDeg = matchDragging || matchFlameActive ? -42 : 12;
  const matchAngleRad = (matchAngleDeg * Math.PI) / 180;
  const matchTailX = matchHeadX + Math.sin(matchAngleRad) * matchStickLen;
  const matchTailY = matchHeadY + Math.cos(matchAngleRad) * matchStickLen;

  const rx = layout.rocketX;
  const rTop = layout.rocketTipY;
  const rBot = layout.rocketBaseY;
  const rHalf = layout.rocketWidth / 2;
  const coneH = 74;
  const bodyTop = rTop + coneH;
  const bodyH = rBot - bodyTop;

  return (
    <svg
      className="fixed inset-0 h-full w-full pointer-events-none"
      viewBox={layout.viewBox}
      preserveAspectRatio="xMidYMax slice"
      role="group"
      aria-label="Pemandangan malam Yogyakarta dengan roket tahun baru 2027"
    >
      <defs>
        {/* Sky gradient matching design.md */}
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0B1234" />
          <stop offset="45%" stopColor="#24376E" />
          <stop offset="80%" stopColor="#6F6FBA" />
          <stop offset="100%" stopColor="#B77BB0" />
        </linearGradient>

        {/* Tugu warm spotlight glow */}
        <radialGradient id="tuguGlow" cx="50%" cy="62%" r="58%">
          <stop offset="0%" stopColor="#FFEFA8" stopOpacity="0.42" />
          <stop offset="48%" stopColor="#F6B21A" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#F7E7B5" stopOpacity="0" />
        </radialGradient>

        {/* Uplight beam cone for Tugu Pal Putih */}
        <linearGradient id="tuguBeam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#FFE9A3" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#FFE9A3" stopOpacity="0" />
        </linearGradient>

        {/* Vintage street lamp globe glow */}
        <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF5C4" stopOpacity="0.92" />
          <stop offset="35%" stopColor="#F6B21A" stopOpacity="0.38" />
          <stop offset="100%" stopColor="#E87A0C" stopOpacity="0" />
        </radialGradient>

        {/* Bottle translucent teal gradient */}
        <linearGradient id="bottleGlass" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(78, 166, 154, 0.72)" />
          <stop offset="30%" stopColor="rgba(128, 214, 198, 0.56)" />
          <stop offset="70%" stopColor="rgba(96, 190, 178, 0.52)" />
          <stop offset="100%" stopColor="rgba(56, 128, 122, 0.7)" />
        </linearGradient>

        {/* Rocket nose cone gold gradient */}
        <linearGradient id="coneGold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FFE184" />
          <stop offset="50%" stopColor="#F6B21A" />
          <stop offset="100%" stopColor="#D67A08" />
        </linearGradient>

        {/* Batik kawung motif clipped inside nose cone */}
        <pattern id="kawungPattern" width="16" height="16" patternUnits="userSpaceOnUse">
          <ellipse cx="4" cy="4" rx="3.4" ry="2" transform="rotate(45 4 4)" fill="none" stroke="#9C5705" strokeWidth="0.9" opacity="0.42" />
          <ellipse cx="12" cy="4" rx="3.4" ry="2" transform="rotate(-45 12 4)" fill="none" stroke="#9C5705" strokeWidth="0.9" opacity="0.42" />
          <ellipse cx="4" cy="12" rx="3.4" ry="2" transform="rotate(-45 4 12)" fill="none" stroke="#9C5705" strokeWidth="0.9" opacity="0.42" />
          <ellipse cx="12" cy="12" rx="3.4" ry="2" transform="rotate(45 12 12)" fill="none" stroke="#9C5705" strokeWidth="0.9" opacity="0.42" />
          <circle cx="8" cy="8" r="1" fill="#9C5705" opacity="0.35" />
        </pattern>

        {/* Rocket body red-orange gradient */}
        <linearGradient id="rocketBodyGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F16A36" />
          <stop offset="48%" stopColor="#D9452B" />
          <stop offset="100%" stopColor="#A92C19" />
        </linearGradient>

        {/* Diagonal teal & cream stripe pattern */}
        <pattern id="rocketStripePattern" width="24" height="24" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <rect width="12" height="24" fill="#2A9D8F" />
          <rect x="12" width="12" height="24" fill="#F7E7B5" />
        </pattern>

        {/* Teplok warm amber glow */}
        <radialGradient id="teplokGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFF0A8" stopOpacity="0.92" />
          <stop offset="35%" stopColor="#F6B21A" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#E87A0C" stopOpacity="0" />
        </radialGradient>

        {/* Match flame halo */}
        <radialGradient id="matchGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFFBE0" stopOpacity="0.95" />
          <stop offset="40%" stopColor="#F6B21A" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#E87A0C" stopOpacity="0" />
        </radialGradient>

        {/* Rocket exhaust cone */}
        <linearGradient id="exhaustGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="28%" stopColor="#FFE17D" />
          <stop offset="68%" stopColor="#E87A0C" />
          <stop offset="100%" stopColor="#D9452B" stopOpacity="0" />
        </linearGradient>

        {/* Roof wall top gradient */}
        <linearGradient id="wallFaceGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4F6680" />
          <stop offset="100%" stopColor="#35485E" />
        </linearGradient>

        <clipPath id="coneClip">
          <polygon points={`${rx},${rTop} ${rx - rHalf - 7},${bodyTop} ${rx + rHalf + 7},${bodyTop}`} />
        </clipPath>
      </defs>

      {/* LAYER 1: Sky & Stars */}
      <g aria-hidden="true">
      <rect x="0" y="0" width={layout.width} height={layout.height} fill="url(#skyGrad)" />
      <g transform={`translate(0, ${skyY})`}>
        {stars.map((s, idx) => (
          <circle
            key={idx}
            cx={s.cx}
            cy={s.cy}
            r={s.r}
            fill="#FFF7DC"
            className="anim-star"
            style={{
              ['--dur' as string]: `${s.dur}s`,
              ['--delay' as string]: `${s.delay}s`,
            }}
          />
        ))}
      </g>

      {/* LAYER 2: Mount Merapi, Tropical Trees, Heritage Jogja Streetscape & String Lights */}
      <g transform={`translate(0, ${tuguY})`}>
        {/* Mount Merapi (far left, soft indigo horizon) */}
        <g opacity="0.56">
          <g fill="#E4ECFC" opacity="0.22">
            <circle cx={layout.merapiPeakX + 10} cy={layout.merapiPeakY - 12} r="10" />
            <circle cx={layout.merapiPeakX + 26} cy={layout.merapiPeakY - 22} r="14" />
            <circle cx={layout.merapiPeakX + 48} cy={layout.merapiPeakY - 28} r="17" />
            <circle cx={layout.merapiPeakX + 74} cy={layout.merapiPeakY - 30} r="19" />
            <circle cx={layout.merapiPeakX + 102} cy={layout.merapiPeakY - 28} r="15" />
          </g>
          <path
            d={`M ${layout.merapiPeakX - 360} ${layout.deckY + 40} L ${layout.merapiPeakX - 35} ${layout.merapiPeakY} L ${layout.merapiPeakX + 26} ${layout.merapiPeakY + 8} L ${layout.merapiPeakX + 380} ${layout.deckY + 40} Z`}
            fill="#1B2A57"
          />
          <path
            d={`M ${layout.merapiPeakX - 35} ${layout.merapiPeakY} L ${layout.merapiPeakX + 26} ${layout.merapiPeakY + 8} L ${layout.merapiPeakX + 240} ${layout.deckY - 15} L ${layout.merapiPeakX - 10} ${layout.deckY - 15} Z`}
            fill="#324B85"
            opacity="0.34"
          />
        </g>

        {/* Soft distant Yogyakarta skyline silhouette behind heritage buildings */}
        {buildings.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={b.y + 18} width={b.w} height={b.h} fill="#213666" opacity={i % 2 === 0 ? 0.72 : 0.56} />
            {Array.from({ length: 3 }).map((_, wi) => {
              const wx = b.x + 12 + (wi % 2) * (b.w * 0.45);
              const wy = b.y + 38 + Math.floor(wi / 2) * 26;
              if (wx + 12 > b.x + b.w - 6) return null;
              if ((i + wi) % 3 === 0) return null;
              return (
                <rect
                  key={wi}
                  x={wx}
                  y={wy}
                  width={layout.isMobile ? 6 : 8}
                  height={layout.isMobile ? 9 : 11}
                  rx="1"
                  fill="#F2C76B"
                  opacity={0.44 + ((i + wi) % 3) * 0.1}
                />
              );
            })}
          </g>
        ))}

        {/* Tropical Yogyakarta Beringin & Ketapang Kencana Trees softly lit from below */}
        {(layout.isMobile
          ? [
              { x: 146, y: 988, r: 34 },
              { x: 454, y: 986, r: 32 },
            ]
          : [
              { x: 472, y: 806, r: 46 },
              { x: 545, y: 822, r: 34 },
              { x: 1110, y: 816, r: 42 },
              { x: 1384, y: 808, r: 36 },
            ]
        ).map((tree, idx) => (
          <g key={`tree${idx}`}>
            <rect x={tree.x - 4} y={tree.y + tree.r * 0.2} width="8" height={layout.deckY - tree.y} fill="#1B2844" />
            <circle cx={tree.x - tree.r * 0.42} cy={tree.y + 8} r={tree.r * 0.68} fill="#173842" />
            <circle cx={tree.x + tree.r * 0.4} cy={tree.y + 10} r={tree.r * 0.64} fill="#1C464F" />
            <circle cx={tree.x} cy={tree.y - tree.r * 0.16} r={tree.r * 0.78} fill="#1E4D54" />
            {/* Soft warm golden uplight touching lower canopy */}
            <ellipse cx={tree.x} cy={tree.y + tree.r * 0.34} rx={tree.r * 0.62} ry={tree.r * 0.18} fill="#E6B24E" opacity="0.14" />
          </g>
        ))}

        {/* Warm Heritage Jogja Limasan / Colonial Arcade / Joglo Streetscape framing Simpang Tugu */}
        {layout.isMobile ? (
          <g>
            {/* Left heritage shophouse with terracotta roof & white colonial trim */}
            <rect x="-10" y="968" width="142" height="100" fill="#2A3E68" />
            <rect x="-10" y="966" width="142" height="5" fill="#D5D2C8" opacity="0.65" />
            <polygon points="-16,966 12,934 124,934 138,966" fill="#4A2E2B" />
            <line x1="12" y1="934" x2="124" y2="934" stroke="#E9C766" strokeWidth="2" opacity="0.5" />
            <rect x="12" y="986" width="24" height="38" rx="12" fill="#F6C86E" opacity="0.82" />
            <rect x="50" y="986" width="24" height="38" rx="12" fill="#E8A94B" opacity="0.62" />
            <rect x="88" y="986" width="24" height="38" rx="12" fill="#F6C86E" opacity="0.86" />
            {/* Warm veranda awning */}
            <polygon points="-6,1028 134,1028 128,1036 -6,1036" fill="#8E3B2B" opacity="0.82" />

            {/* Right heritage shophouse with colonial colonnade arches */}
            <rect x="468" y="960" width="146" height="108" fill="#2A3E68" />
            <rect x="468" y="958" width="146" height="5" fill="#D5D2C8" opacity="0.65" />
            <polygon points="460,958 486,928 598,928 618,958" fill="#4A2E2B" />
            <line x1="486" y1="928" x2="598" y2="928" stroke="#E9C766" strokeWidth="2" opacity="0.5" />
            <rect x="486" y="982" width="24" height="38" rx="12" fill="#F6C86E" opacity="0.78" />
            <rect x="524" y="982" width="24" height="38" rx="12" fill="#F6C86E" opacity="0.9" />
            <rect x="562" y="982" width="24" height="38" rx="12" fill="#E8A94B" opacity="0.64" />
            <polygon points="468,1024 612,1024 612,1033 474,1033" fill="#8E3B2B" opacity="0.82" />

            {/* Warm golden string lights draped near rooftops */}
            <path d="M 122 968 Q 180 990 236 968" fill="none" stroke="#1E283D" strokeWidth="1.2" opacity="0.6" />
            {[138, 158, 178, 198, 218].map((sx, idx) => (
              <circle key={`slm${idx}`} cx={sx} cy={978 + (idx === 2 ? 4 : idx === 1 || idx === 3 ? 2 : 0)} r="2.2" fill="#FFE699" />
            ))}
          </g>
        ) : (
          <g>
            {/* Left outer colonial heritage building (Jl. P. Mangkubumi style) */}
            <rect x="-10" y="766" width="234" height="124" fill="#2A3E68" />
            <rect x="-10" y="763" width="234" height="6" fill="#DDD8CB" opacity="0.7" />
            <polygon points="-24,763 26,718 198,718 232,763" fill="#4A2D2A" />
            <line x1="26" y1="718" x2="198" y2="718" stroke="#F0C76B" strokeWidth="2.5" opacity="0.52" />
            {/* White colonial pilasters */}
            {[6, 58, 108, 158, 208].map((px, idx) => (
              <rect key={`pl${idx}`} x={px} y="769" width="6" height="114" fill="#D9D5C9" opacity="0.28" />
            ))}
            {[18, 68, 118, 168].map((wx, idx) => (
              <g key={`wl${idx}`}>
                <rect x={wx} y="786" width="30" height="46" rx="15" fill="#F6C86E" opacity={idx % 2 === 0 ? 0.82 : 0.65} />
                <line x1={wx + 15} y1="786" x2={wx + 15} y2="832" stroke="#5A4226" strokeWidth="1.5" opacity="0.45" />
                <line x1={wx} y1="812" x2={wx + 30} y2="812" stroke="#5A4226" strokeWidth="1.5" opacity="0.45" />
              </g>
            ))}
            <polygon points="-10,838 228,838 220,848 -10,848" fill="#8C3B2B" opacity="0.86" />

            {/* Left-inner classic Javanese Joglo Pavilion */}
            <rect x="234" y="784" width="214" height="106" fill="#304672" />
            <rect x="234" y="782" width="214" height="5" fill="#DDD8CB" opacity="0.58" />
            <polygon points="214,782 260,744 422,744 464,782" fill="#462B28" />
            <polygon points="278,744 340,694 402,744" fill="#5A3631" />
            <line x1="278" y1="744" x2="402" y2="744" stroke="#EBC367" strokeWidth="2" opacity="0.5" />
            <circle cx="340" cy="690" r="4.5" fill="#F6B21A" opacity="0.9" />
            {[258, 308, 358, 408].map((wx, idx) => (
              <rect key={`wj${idx}`} x={wx} y="800" width="26" height="40" rx="3" fill="#F6C86E" opacity={idx === 1 || idx === 2 ? 0.88 : 0.68} />
            ))}
            {/* Warm wood-tone pendopo overhang */}
            <rect x="242" y="846" width="198" height="6" fill="#8E5431" opacity="0.8" />

            {/* Right-inner colonial corner arcade (Jl. Jend. Sudirman style) */}
            <rect x="1152" y="778" width="218" height="112" fill="#304672" />
            <rect x="1152" y="775" width="218" height="6" fill="#DDD8CB" opacity="0.72" />
            <polygon points="1138,775 1172,734 1348,734 1384,775" fill="#4A2D2A" />
            <line x1="1172" y1="734" x2="1348" y2="734" stroke="#F0C76B" strokeWidth="2.5" opacity="0.52" />
            {[1166, 1216, 1266, 1316, 1358].map((px, idx) => (
              <rect key={`pr${idx}`} x={px} y="781" width="6" height="106" fill="#D9D5C9" opacity="0.3" />
            ))}
            {[1178, 1226, 1274, 1322].map((wx, idx) => (
              <rect key={`wr${idx}`} x={wx} y="796" width="28" height="44" rx="14" fill="#F6C86E" opacity={idx === 2 ? 0.9 : 0.68} />
            ))}
            {/* Warm cafe awning spilling amber light */}
            <polygon points="1156,844 1366,844 1360,854 1162,854" fill="#9E422B" opacity="0.85" />

            {/* Right outer heritage house */}
            <rect x="1378" y="762" width="242" height="128" fill="#2A3E68" />
            <rect x="1378" y="759" width="242" height="6" fill="#DDD8CB" opacity="0.7" />
            <polygon points="1364,759 1412,714 1588,714 1624,759" fill="#4A2D2A" />
            <line x1="1412" y1="714" x2="1588" y2="714" stroke="#F0C76B" strokeWidth="2.5" opacity="0.52" />
            {[1406, 1456, 1506, 1556].map((wx, idx) => (
              <g key={`wro${idx}`}>
                <rect x={wx} y="784" width="30" height="46" rx="15" fill="#F6C86E" opacity={idx % 2 === 1 ? 0.84 : 0.64} />
                <line x1={wx + 15} y1="784" x2={wx + 15} y2="830" stroke="#5A4226" strokeWidth="1.5" opacity="0.45" />
              </g>
            ))}

            {/* Festive warm golden string lights draped between historic eaves */}
            <path d="M 218 766 Q 285 796 346 774 M 446 786 Q 515 808 585 786 M 1154 780 Q 1085 808 1020 784" fill="none" stroke="#18233C" strokeWidth="1.5" opacity="0.6" />
            {[232, 256, 282, 308, 332, 464, 490, 516, 542, 568, 1040, 1068, 1094, 1120, 1144].map((sx, idx) => {
              const sy = sx < 400 ? 781 + (idx % 3) * 4 : sx < 700 ? 795 + ((idx + 1) % 3) * 3 : 792 + (idx % 3) * 3;
              return <circle key={`sld${idx}`} cx={sx} cy={sy} r="2.6" fill="#FFE699" opacity="0.92" />;
            })}
          </g>
        )}
      </g>

      {/* LAYER 3: Authentic Simpang Tugu Jogja (Tugu Pal Putih 1889) & Real Jogja Night Street */}
      <g transform={`translate(0, ${bridgeY})`}>
        {/* Dark blue-slate Simpang Tugu asphalt intersection */}
        <rect x="0" y={layout.deckY - 8} width={layout.width} height="130" fill="#1D263E" />
        {/* Warm stone sidewalk curb */}
        <rect x="0" y={layout.deckY - 12} width={layout.width} height="8" fill="#A5AEBA" opacity="0.72" />

        {/* Subtle glowing traffic headlight / taillight streaks gliding around Simpang Tugu */}
        <line x1={layout.isMobile ? 20 : 120} y1={layout.deckY + 14} x2={layout.isMobile ? 110 : 320} y2={layout.deckY + 14} stroke="#FFE7A6" strokeWidth="2.4" strokeLinecap="round" opacity="0.32" />
        <line x1={layout.isMobile ? 490 : 1260} y1={layout.deckY + 16} x2={layout.isMobile ? 575 : 1490} y2={layout.deckY + 16} stroke="#FF6B5E" strokeWidth="2.6" strokeLinecap="round" opacity="0.36" />

        {/* Iconic white zebra crossings radiating out across Simpang Tugu */}
        {(layout.isMobile ? [124, 470] : [560, 1278]).map((zx, zIdx) => (
          <g key={`zebra${zIdx}`} opacity="0.72">
            {[0, 10, 20, 30].map((dy, sIdx) => (
              <polygon
                key={sIdx}
                points={`${zx},${layout.deckY + dy} ${zx + (layout.isMobile ? 44 : 68)},${layout.deckY + dy} ${zx + (layout.isMobile ? 38 : 58)},${layout.deckY + dy + 5.5} ${zx - 6},${layout.deckY + dy + 5.5}`}
                fill="#EAEFF5"
              />
            ))}
          </g>
        ))}

        {/* Curving Simpang Tugu roundabout road surface markings */}
        <ellipse
          cx={layout.pylonX}
          cy={layout.deckY + 26}
          rx={layout.isMobile ? 215 : 430}
          ry={layout.isMobile ? 18 : 28}
          fill="#273252"
          opacity="0.76"
        />
        <ellipse
          cx={layout.pylonX}
          cy={layout.deckY + 24}
          rx={layout.isMobile ? 160 : 310}
          ry={layout.isMobile ? 11 : 17}
          fill="none"
          stroke="#F4D37E"
          strokeWidth="2.5"
          strokeDasharray="18 22"
          opacity="0.4"
        />

        {/* Classic Parked Becak Jogja Silhouette on left sidewalk (desktop + subtle mobile) */}
        <g transform={`translate(${layout.isMobile ? 96 : 336}, ${layout.deckY - 12}) scale(${layout.isMobile ? 0.62 : 0.85})`} opacity="0.88">
          {/* Rear & front spoked wheels */}
          <circle cx="-18" cy="-8" r="9" fill="none" stroke="#182033" strokeWidth="2.8" />
          <circle cx="14" cy="-8" r="9" fill="none" stroke="#182033" strokeWidth="2.8" />
          {/* Curved passenger hood (classic Jogja green-black becak) */}
          <path d="M -24 -12 L -22 -30 C -22 -38, -2 -38, 2 -28 L 4 -12 Z" fill="#184C3F" />
          <rect x="-24" y="-15" width="28" height="7" rx="2" fill="#2A6B59" />
          {/* Driver saddle & handlebars */}
          <line x1="4" y1="-12" x2="14" y2="-22" stroke="#182033" strokeWidth="3" />
          <line x1="12" y1="-22" x2="20" y2="-26" stroke="#182033" strokeWidth="2.4" />
          {/* Warm tiny front headlight */}
          <circle cx="-25" cy="-14" r="3" fill="#FFF0A8" />
          <circle cx="-25" cy="-14" r="9" fill="url(#lampGlow)" opacity="0.65" />
        </g>

        {/* Heritage Cast-Iron Roundabout Bollards with gold rounded caps */}
        {(layout.isMobile
          ? [18, 174, 428, 574]
          : [95, 290, 480, 690, 1210, 1345, 1510]
        ).map((bx, idx) => (
          <g key={`bol${idx}`}>
            <rect x={bx - 2.5} y={layout.deckY - 26} width="5" height="16" rx="1.5" fill="#1B2638" />
            <circle cx={bx} cy={layout.deckY - 27} r="2.8" fill="#E6B246" />
          </g>
        ))}

        {/* Historic Yogyakarta Green-White Street Sign: "Jl. P. Mangkubumi" */}
        <g transform={`translate(${layout.isMobile ? 142 : 246}, ${layout.deckY - 12})`}>
          <rect x="-2" y={layout.isMobile ? -56 : -92} width="4" height={layout.isMobile ? 58 : 94} fill="#1E2C26" />
          <rect x={layout.isMobile ? -38 : -46} y={layout.isMobile ? -64 : -98} width={layout.isMobile ? 76 : 112} height={layout.isMobile ? 19 : 24} rx="3" fill="#145A40" stroke="#F4F6F0" strokeWidth="1.8" />
          <text
            x={layout.isMobile ? 0 : 10}
            y={layout.isMobile ? -51.5 : -82.5}
            textAnchor="middle"
            fill="#FFFDF5"
            fontSize={layout.isMobile ? 7.4 : 9.6}
            fontWeight="800"
            fontFamily="Nunito, sans-serif"
          >
            Jl. P. Mangkubumi
          </text>
        </g>

        {/* AUTHENTIC TUGU JOGJA (Tugu Pal Putih / Golong-Gilig 1889) */}
        <g
          transform={`translate(${layout.pylonX}, ${layout.deckY + 12}) scale(${layout.isMobile ? 0.94 : 1.26})`}
        >
          {/* Radiant golden uplight halo behind monument */}
          <ellipse cx="0" cy="-165" rx="145" ry="205" fill="url(#tuguGlow)" />
          {/* Dual crisp upward spotlight beams hugging Tugu Pal Putih */}
          <polygon points="-38,-8 -118,-295 -14,-295 -10,-8" fill="url(#tuguBeam)" />
          <polygon points="38,-8 118,-295 14,-295 10,-8" fill="url(#tuguBeam)" />

          {/* Circular planter island with iconic BLACK-AND-WHITE striped kerb (kanstin hitam-putih) */}
          <ellipse cx="0" cy="7" rx="122" ry="21" fill="#323B4B" />
          <ellipse cx="0" cy="2" rx="120" ry="18" fill="#EAECE6" />
          {/* Black kerb stripes around roundabout border */}
          <ellipse
            cx="0"
            cy="2"
            rx="116"
            ry="16.5"
            fill="none"
            stroke="#1F242D"
            strokeWidth="5.5"
            strokeDasharray="16 15"
          />

          {/* Low colonial wrought-iron railing border */}
          <ellipse cx="0" cy="-3" rx="102" ry="13.5" fill="none" stroke="#1E2530" strokeWidth="1.8" opacity="0.88" />
          {[-96, -72, -48, -24, 24, 48, 72, 96].map((rxPos, idx) => (
            <rect key={`rail${idx}`} x={rxPos - 1.2} y="-12" width="2.4" height="10" fill="#1E2530" />
          ))}

          {/* Trimmed emerald garden bed with colorful Jogja soka/bougainvillea accents */}
          <ellipse cx="0" cy="-2" rx="92" ry="12" fill="#1D5248" />
          <circle cx="-68" cy="-4" r="10.5" fill="#25675A" />
          <circle cx="-46" cy="-6" r="11" fill="#1E584D" />
          <circle cx="46" cy="-6" r="11" fill="#1E584D" />
          <circle cx="68" cy="-4" r="10.5" fill="#25675A" />
          {/* Tiny bougainvillea magenta/coral blossom specks */}
          {[-66, -54, -40, 42, 56, 68].map((fx, idx) => (
            <circle key={`fl${idx}`} cx={fx} cy={idx % 2 === 0 ? -7 : -3} r="2.2" fill={idx % 2 === 0 ? '#DE5D83' : '#EB7F46'} opacity="0.85" />
          ))}
          {/* Warm golden garden uplights around planter */}
          {[-76, -46, -18, 18, 46, 76].map((lx, idx) => (
            <circle key={`upl${idx}`} cx={lx} cy="1" r="2.8" fill="#FFE89C" opacity="0.96" />
          ))}

          {/* Extended deep foundation block (hidden under foreground wall) */}
          <rect x="-50" y="-12" width="100" height="120" fill="#E3E1DA" />

          {/* Tier 1: Crisp Pal Putih stepped stone plinth with dark charcoal trim */}
          <rect x="-54" y="-38" width="108" height="32" rx="1.5" fill="#F4F2EC" />
          <rect x="-54" y="-16" width="108" height="5" fill="#323946" opacity="0.72" />
          <rect x="-58" y="-44" width="116" height="7" rx="1" fill="#D5D2C9" />
          <rect x="-56" y="-47" width="112" height="3.5" fill="#323946" opacity="0.48" />

          {/* Tier 2: Main rectangular column with classical recessed panels & dark corner bevels */}
          <rect x="-38" y="-114" width="76" height="68" fill="#FCFBF6" />
          {/* Left & right vertical dark-slate pilaster corner grooves */}
          <rect x="-38" y="-114" width="5" height="68" fill="#414A59" opacity="0.26" />
          <rect x="33" y="-114" width="5" height="68" fill="#414A59" opacity="0.34" />
          {/* Outer stepped side pilasters */}
          <rect x="-41" y="-112" width="5" height="66" fill="#E8E5DC" />
          <rect x="36" y="-112" width="5" height="66" fill="#E8E5DC" />
          {/* Authentic dark-bronze Prasasti / Sengkalan tablet framed in bright gold */}
          <rect x="-17" y="-96" width="34" height="32" rx="1.5" fill="#473322" stroke="#DFA624" strokeWidth="2.4" />
          <line x1="-11" y1="-87" x2="11" y2="-87" stroke="#F4CB63" strokeWidth="1.3" opacity="0.85" />
          <line x1="-12" y1="-81" x2="12" y2="-81" stroke="#F4CB63" strokeWidth="1.3" opacity="0.85" />
          <line x1="-9" y1="-75" x2="9" y2="-75" stroke="#F4CB63" strokeWidth="1.3" opacity="0.85" />
          <circle cx="0" cy="-69" r="2" fill="#F4CB63" />

          {/* Multi-tiered classical cornice ledge with dark shadow underside */}
          <rect x="-48" y="-122" width="96" height="8" rx="1" fill="#E3E0D7" />
          <rect x="-44" y="-115" width="88" height="2.8" fill="#2F3745" opacity="0.58" />
          <rect x="-40" y="-127" width="80" height="5.5" fill="#FDFCF7" />
          <rect x="-34" y="-131" width="68" height="4.5" fill="#D8D4C9" />

          {/* Tier 3: Authentic TALL & SLENDER tapered Pal Putih obelisk shaft */}
          <polygon points="-20,-131 -13,-228 13,-228 20,-131" fill="#FFFDF7" />
          {/* Vertical dark slate corner trims defining the real 4-sided shaft */}
          <line x1="-17" y1="-131" x2="-11" y2="-228" stroke="#363F4E" strokeWidth="1.6" opacity="0.32" />
          <line x1="17" y1="-131" x2="11" y2="-228" stroke="#363F4E" strokeWidth="1.6" opacity="0.32" />
          {/* Golden-yellow relief ornament & frieze band near top of shaft */}
          <rect x="-15.5" y="-202" width="31" height="6.5" fill="#E2A824" />
          <polygon points="-4,-199 0,-206 4,-199 0,-192" fill="#FBF0C0" stroke="#9E6D08" strokeWidth="0.9" />
          {/* Thin dark horizontal accent vents/rings */}
          <rect x="-18" y="-168" width="36" height="3.2" fill="#3C4554" opacity="0.45" />
          <rect x="-14" y="-218" width="28" height="3.2" fill="#3C4554" opacity="0.45" />

          {/* Tier 4: Flared crown neck & STEEP slender pointed conical cap + sharp golden spire needle */}
          <rect x="-20" y="-233" width="40" height="6" rx="1" fill="#DFDCD3" />
          <rect x="-16" y="-237" width="32" height="4.5" fill="#FFFDF7" />
          {/* Steep pointed white cap */}
          <polygon points="-11.5,-237 0,-288 11.5,-237" fill="#FAF7F0" />
          {/* Fine golden bands encircling cap */}
          <rect x="-8" y="-254" width="16" height="3" fill="#E2A824" />
          <rect x="-4.8" y="-269" width="9.6" height="2.6" fill="#E2A824" />
          {/* Small golden orb + iconic razor-sharp tall golden finial needle (kemuncak runcing) */}
          <circle cx="0" cy="-290" r="4.6" fill="#F6B21A" />
          <polygon points="-2.4,-290 0,-312 2.4,-290" fill="#FFD35A" />
          {/* Radiant starburst tip gleam */}
          <circle cx="0" cy="-306" r="14" fill="url(#lampGlow)" opacity="0.78" />
          <line x1="-8" y1="-306" x2="8" y2="-306" stroke="#FFF9D6" strokeWidth="1.2" opacity="0.82" />
          <line x1="0" y1="-314" x2="0" y2="-298" stroke="#FFF9D6" strokeWidth="1.2" opacity="0.82" />

          {/* Gentle architectural right-side shadow for crisp 3D depth */}
          <polygon
            points="0,-288 11.5,-237 13,-228 20,-131 38,-114 38,-44 54,-44 54,-8 0,-8"
            fill="#1D263E"
            opacity="0.14"
          />
        </g>

        {/* Iconic Double-Globe Vintage Jogja Street Lamps (Lampu Tugu / Malioboro green-black iron) */}
        {(layout.isMobile
          ? [68, 224, 530]
          : [176, 428, 650, 1192, 1420]
        ).map((lx, idx) => {
          const postTopY = layout.deckY - (layout.isMobile ? 102 : 128);
          const armSpan = layout.isMobile ? 16 : 22;
          return (
            <g key={idx}>
              {/* Dark-green/charcoal fluted heritage post */}
              <rect x={lx - 3} y={postTopY} width="6" height={layout.deckY - postTopY + 8} fill="#142322" />
              <rect x={lx - 7.5} y={layout.deckY - 18} width="15" height="20" rx="2" fill="#1C302E" />
              <rect x={lx - 5} y={postTopY - 4} width="10" height="5" rx="1" fill="#C99935" opacity="0.7" />
              {/* Twin curved ornate arms */}
              <path
                d={`M ${lx - armSpan} ${postTopY + 4} C ${lx - armSpan} ${postTopY - 14}, ${lx} ${postTopY - 14}, ${lx} ${postTopY + 8}
                   M ${lx + armSpan} ${postTopY + 4} C ${lx + armSpan} ${postTopY - 14}, ${lx} ${postTopY - 14}, ${lx} ${postTopY + 8}`}
                fill="none"
                stroke="#142322"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* Warm amber lantern globes */}
              <circle cx={lx - armSpan} cy={postTopY + 8} r={layout.isMobile ? 20 : 28} fill="url(#lampGlow)" className="anim-teplok" />
              <circle cx={lx - armSpan} cy={postTopY + 8} r={layout.isMobile ? 4.4 : 5.6} fill="#FFF5C4" />
              <circle cx={lx + armSpan} cy={postTopY + 8} r={layout.isMobile ? 20 : 28} fill="url(#lampGlow)" className="anim-teplok" />
              <circle cx={lx + armSpan} cy={postTopY + 8} r={layout.isMobile ? 4.4 : 5.6} fill="#FFF5C4" />
            </g>
          );
        })}

        {/* Quiet row of warm Jogja plaza lights along the horizon */}
        {deckLights.map((lx, i) => (
          <circle
            key={i}
            cx={lx}
            cy={layout.deckY - 5}
            r={layout.isMobile ? 2.1 : 2.5}
            fill={i % 2 === 0 ? '#FFE7A3' : '#F6B21A'}
            opacity={0.78}
          />
        ))}
      </g>
      </g>

      {/* LAYER 4: Roof Wall, Angkringan, Cat, Bottle, Fuse, Matchbox */}
      <g transform={`translate(0, ${wallYShift})`}>
        <g aria-hidden="true">
        {/* Roof wall ledge */}
        <rect x="0" y={layout.wallY} width={layout.width} height="22" fill="#7E97AE" />
        <rect x="0" y={layout.wallY + 22} width={layout.width} height={layout.height - layout.wallY + 120} fill="url(#wallFaceGrad)" />
        {/* Subtle stone bevel line */}
        <line x1="0" y1={layout.wallY + 22} x2={layout.width} y2={layout.wallY + 22} stroke="#9AB0C4" strokeWidth="2" opacity="0.45" />
        <line x1="0" y1={layout.wallY + 46} x2={layout.width} y2={layout.wallY + 46} stroke="#314154" strokeWidth="1.5" opacity="0.4" />

        {/* P1: Gerobak Angkringan with flickering teplok lamp */}
        <g transform={`translate(${layout.angkringanX}, ${layout.angkringanY}) scale(${layout.isMobile ? 0.68 : 0.92})`}>
          {/* Warm teplok glow behind cart */}
          <circle cx="0" cy="-68" r="56" fill="url(#teplokGlow)" className="anim-teplok" />
          {/* Wooden wheels */}
          <circle cx="-38" cy="-8" r="14" fill="none" stroke="#3B2518" strokeWidth="4" />
          <circle cx="-38" cy="-8" r="3" fill="#5D3A24" />
          <line x1="-38" y1="-22" x2="-38" y2="6" stroke="#3B2518" strokeWidth="2" />
          <line x1="-52" y1="-8" x2="-24" y2="-8" stroke="#3B2518" strokeWidth="2" />
          {/* Cart legs */}
          <rect x="38" y="-32" width="7" height="32" fill="#5C3B24" />
          {/* Main wooden body */}
          <rect x="-56" y="-56" width="112" height="36" rx="2" fill="#7D4F30" />
          <rect x="-56" y="-56" width="112" height="8" fill="#9A6540" />
          {/* Food tray & tiny ceret kettle */}
          <rect x="-42" y="-68" width="18" height="12" rx="2" fill="#A0AEC0" />
          <path d="M -24 -64 L -16 -68" stroke="#A0AEC0" strokeWidth="2.5" strokeLinecap="round" />
          <rect x="18" y="-64" width="26" height="8" rx="1" fill="#F2C76B" opacity="0.85" />
          {/* Canopy poles */}
          <rect x="-52" y="-114" width="5" height="60" fill="#4E311E" />
          <rect x="47" y="-114" width="5" height="60" fill="#4E311E" />
          {/* Slanted tarpaulin roof (warm cream/terracotta) */}
          <polygon points="-68,-102 68,-116 62,-130 -60,-116" fill="#32506E" />
          <line x1="-64" y1="-109" x2="64" y2="-123" stroke="#E9C766" strokeWidth="2" opacity="0.65" />
          {/* Hanging teplok oil lamp */}
          <line x1="0" y1="-112" x2="0" y2="-80" stroke="#2D1B10" strokeWidth="1.8" />
          <rect x="-6" y="-80" width="12" height="14" rx="5" fill="#FFF3B8" className="anim-teplok" />
          <rect x="-7" y="-67" width="14" height="5" rx="1" fill="#5A3921" />
          {/* Wooden stool beside cart */}
          <rect x="68" y="-18" width="28" height="5" rx="1" fill="#8B5A36" />
          <rect x="72" y="-13" width="4" height="13" fill="#5C3B24" />
          <rect x="88" y="-13" width="4" height="13" fill="#5C3B24" />
        </g>

        {/* P1: Sleeping Orange Cat — startled and leaping on rocket launch! */}
        <g
          style={{
            transition: 'transform 0.32s cubic-bezier(0.22, 1.35, 0.36, 1)',
            transform: `translate(${layout.catX + (catStartled ? -48 : 0)}px, ${layout.catY + (catStartled ? -78 : 0)}px) scale(${layout.isMobile ? 0.72 : 0.92}) rotate(${catStartled ? -16 : 0}deg)`,
          }}
        >
          {catStartled ? (
            /* Startled leaping orange cat */
            <g>
              {/* Puffed tail */}
              <path d="M -22 -14 C -42 -12, -48 -38, -32 -44" fill="none" stroke="#E88B2E" strokeWidth="8" strokeLinecap="round" />
              {/* Arched body */}
              <ellipse cx="0" cy="-16" rx="22" ry="12" fill="#F09436" />
              {/* Legs splayed */}
              <line x1="-14" y1="-6" x2="-24" y2="8" stroke="#E88B2E" strokeWidth="5" strokeLinecap="round" />
              <line x1="-4" y1="-5" x2="-8" y2="10" stroke="#D9741A" strokeWidth="5" strokeLinecap="round" />
              <line x1="12" y1="-6" x2="22" y2="7" stroke="#E88B2E" strokeWidth="5" strokeLinecap="round" />
              <line x1="18" y1="-10" x2="30" y2="1" stroke="#F09436" strokeWidth="5" strokeLinecap="round" />
              {/* Head with wide eyes */}
              <circle cx="20" cy="-26" r="11" fill="#F09436" />
              <polygon points="12,-33 14,-44 21,-36" fill="#F09436" />
              <polygon points="22,-36 28,-44 30,-32" fill="#F09436" />
              <circle cx="17" cy="-27" r="2.6" fill="#FFFFFF" />
              <circle cx="17" cy="-27" r="1.3" fill="#1B1F32" />
              <circle cx="24" cy="-27" r="2.6" fill="#FFFFFF" />
              <circle cx="24" cy="-27" r="1.3" fill="#1B1F32" />
              {/* Tiny startled lines */}
              <line x1="20" y1="-48" x2="20" y2="-56" stroke="#FFF4C8" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="32" y1="-44" x2="39" y2="-50" stroke="#FFF4C8" strokeWidth="2.4" strokeLinecap="round" />
            </g>
          ) : (
            /* Peaceful curled-up sleeping orange cat */
            <g>
              {/* Curled tail */}
              <path d="M -20 -6 C -34 -6, -36 -20, -22 -20" fill="none" stroke="#D9741A" strokeWidth="7" strokeLinecap="round" />
              {/* Body */}
              <ellipse cx="0" cy="-12" rx="22" ry="13" fill="#F09436" />
              {/* Stripes */}
              <path d="M -8 -23 C -6 -16, -6 -14, -4 -10" stroke="#C76114" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              <path d="M 1 -24 C 3 -17, 3 -15, 5 -11" stroke="#C76114" strokeWidth="2.4" fill="none" strokeLinecap="round" />
              {/* Head resting on paws */}
              <circle cx="16" cy="-13" r="10.5" fill="#F09436" />
              <polygon points="8,-20 10,-29 17,-22" fill="#F09436" />
              <polygon points="18,-22 25,-29 25,-19" fill="#F09436" />
              {/* Closed happy eyes */}
              <path d="M 11 -13 Q 13.5 -11 16 -13" stroke="#3D220B" strokeWidth="1.6" fill="none" strokeLinecap="round" />
              <path d="M 19 -13 Q 21.5 -11 24 -13" stroke="#3D220B" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            </g>
          )}
        </g>

        {/* Glass bottle (translucent teal) */}
        <g>
          <path
            d={`M ${layout.bottleX - 18} ${layout.bottleTopY}
               L ${layout.bottleX + 18} ${layout.bottleTopY}
               L ${layout.bottleX + 17} ${layout.bottleTopY + 58}
               C ${layout.bottleX + 17} ${layout.bottleTopY + 88}, ${layout.bottleX + layout.bottleWidth / 2} ${layout.bottleTopY + 100}, ${layout.bottleX + layout.bottleWidth / 2} ${layout.bottleTopY + 128}
               L ${layout.bottleX + layout.bottleWidth / 2} ${layout.bottleBottomY - 12}
               Q ${layout.bottleX + layout.bottleWidth / 2} ${layout.bottleBottomY} ${layout.bottleX + layout.bottleWidth / 2 - 12} ${layout.bottleBottomY}
               L ${layout.bottleX - layout.bottleWidth / 2 + 12} ${layout.bottleBottomY}
               Q ${layout.bottleX - layout.bottleWidth / 2} ${layout.bottleBottomY} ${layout.bottleX - layout.bottleWidth / 2} ${layout.bottleBottomY - 12}
               L ${layout.bottleX - layout.bottleWidth / 2} ${layout.bottleTopY + 128}
               C ${layout.bottleX - layout.bottleWidth / 2} ${layout.bottleTopY + 100}, ${layout.bottleX - 17} ${layout.bottleTopY + 88}, ${layout.bottleX - 17} ${layout.bottleTopY + 58}
               Z`}
            fill="url(#bottleGlass)"
            stroke="rgba(220, 250, 245, 0.55)"
            strokeWidth="2"
          />
          {/* Bottle rim lip */}
          <rect x={layout.bottleX - 21} y={layout.bottleTopY - 4} width="42" height="9" rx="3" fill="rgba(130, 215, 200, 0.72)" />
          {/* Single crisp white reflection streak */}
          <path
            d={`M ${layout.bottleX - 26} ${layout.bottleTopY + 125} L ${layout.bottleX - 26} ${layout.bottleBottomY - 26}`}
            stroke="#FFFFFF"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.48"
          />
        </g>

        {/* Fuse path (erased progressively from matchbox end toward rocket base) */}
        <path
          ref={fusePathRef}
          d={layout.fusePath}
          fill="none"
          stroke="#E9C766"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={fuseDashLength}
          strokeDasharray={fuseDashLength}
          strokeDashoffset={fuseOffset}
          opacity={rocketLaunched ? 0 : 1}
        />

        {/* Korek Api Matchbox (original design, NO external brand) */}
        <g transform={`translate(${layout.matchboxX}, ${layout.matchboxY})`}>
          {/* 3 peeking matchsticks */}
          <g>
            {/* Matchstick 1 */}
            <rect x="-24" y="-36" width="6" height="44" rx="2" fill="#E9CBA0" transform="rotate(-12 -21 -14)" />
            <ellipse cx="-26" cy="-37" rx="5.5" ry="7.5" fill="#C93326" transform="rotate(-12 -26 -37)" />
            {/* Matchstick 2 */}
            <rect x="-4" y="-42" width="6" height="46" rx="2" fill="#E9CBA0" transform="rotate(-2 -1 -19)" />
            <ellipse cx="-2" cy="-44" rx="5.5" ry="7.5" fill="#C93326" transform="rotate(-2 -2 -44)" />
            {/* Matchstick 3 (visual stub when interactive match is dragged away) */}
            {!showInteractiveMatch && (
              <>
                <rect x="14" y="-34" width="6" height="40" rx="2" fill="#E9CBA0" transform="rotate(9 17 -14)" />
                <ellipse cx="20" cy="-35" rx="5.5" ry="7.5" fill="#C93326" transform="rotate(9 20 -35)" />
              </>
            )}
          </g>

          {/* Inner tray */}
          <rect
            x={-layout.matchboxWidth / 2 + 4}
            y="0"
            width={layout.matchboxWidth - 8}
            height="18"
            rx="2"
            fill="#F4E2C0"
          />
          {/* Outer box body */}
          <rect
            x={-layout.matchboxWidth / 2}
            y="10"
            width={layout.matchboxWidth}
            height={layout.matchboxHeight - 10}
            rx="6"
            fill="#D9452B"
          />
          {/* Top border stripe */}
          <rect
            x={-layout.matchboxWidth / 2}
            y="10"
            width={layout.matchboxWidth}
            height="10"
            rx="3"
            fill="#F6B21A"
          />
          {/* Right striker strip shadow */}
          <rect
            x={layout.matchboxWidth / 2 - 12}
            y="20"
            width="12"
            height={layout.matchboxHeight - 24}
            rx="2"
            fill="#6D2F28"
          />
          {/* Cream oval medallion featuring miniature Tugu Jogja */}
          <ellipse cx="-4" cy={layout.matchboxHeight * 0.52} rx="29" ry="36" fill="#F7E7B5" stroke="#F6B21A" strokeWidth="2.5" />
          {/* Tiny Tugu silhouette inside medallion */}
          <g transform={`translate(-4, ${layout.matchboxHeight * 0.58})`}>
            <rect x="-11" y="-6" width="22" height="6" fill="#D9452B" />
            <rect x="-7" y="-17" width="14" height="11" fill="#D9452B" />
            <rect x="-4" y="-30" width="8" height="13" fill="#D9452B" />
            <polygon points="-3.5,-30 0,-39 3.5,-30" fill="#D9452B" />
            <circle cx="0" cy="-40" r="2" fill="#F6B21A" />
          </g>
          {/* Original label text */}
          <text
            x="-4"
            y={layout.matchboxHeight - 13}
            textAnchor="middle"
            fill="#FFF3CF"
            fontSize="12"
            fontWeight="800"
            fontFamily="Nunito, sans-serif"
          >
            Korek Api
          </text>
        </g>

        {/* Subtle target ring on fuse tip when dragging */}
        {showInteractiveMatch && matchDragging && (
          <circle
            cx={layout.fuseTipX}
            cy={layout.fuseTipY}
            r="28"
            fill="rgba(246, 178, 26, 0.16)"
            stroke="#F6B21A"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        )}
        </g>

        {/* Visual matchstick (interactive handle rendered as real HTML overlay button for reliable mouse/touch drag) */}
        {showInteractiveMatch && (
          <g aria-hidden="true">
            {/* Subtle pulsing arrow pointing left toward fuse before user lifts match */}
            {matchHintVisible && !matchDragging && (
              <g className="anim-match-hint">
                <path
                  d={`M ${matchHeadX - 24} ${matchHeadY + 12} L ${matchHeadX - 58} ${matchHeadY + 12}`}
                  stroke="#FFF3C8"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <polygon
                  points={`${matchHeadX - 66},${matchHeadY + 12} ${matchHeadX - 53},${matchHeadY + 4} ${matchHeadX - 53},${matchHeadY + 20}`}
                  fill="#FFF3C8"
                />
              </g>
            )}

            {/* Matchstick wood shaft */}
            <line
              x1={matchHeadX}
              y1={matchHeadY}
              x2={matchTailX}
              y2={matchTailY}
              stroke="#EAD1A6"
              strokeWidth="7.5"
              strokeLinecap="round"
            />
            <line
              x1={matchHeadX}
              y1={matchHeadY}
              x2={matchTailX}
              y2={matchTailY}
              stroke="#C9A875"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.45"
            />
            {/* Red match head */}
            <circle cx={matchHeadX} cy={matchHeadY} r="8.5" fill="#D93829" />

            {/* Live flame + warm glow when dragged or touching fuse */}
            {matchFlameActive && (
              <g>
                <circle cx={matchHeadX} cy={matchHeadY - 8} r="36" fill="url(#matchGlow)" />
                <path
                  d={`M ${matchHeadX} ${matchHeadY - 30}
                     C ${matchHeadX + 12} ${matchHeadY - 12}, ${matchHeadX + 10} ${matchHeadY + 2}, ${matchHeadX} ${matchHeadY + 3}
                     C ${matchHeadX - 10} ${matchHeadY + 2}, ${matchHeadX - 12} ${matchHeadY - 12}, ${matchHeadX} ${matchHeadY - 30} Z`}
                  fill="#F6B21A"
                />
                <path
                  d={`M ${matchHeadX} ${matchHeadY - 21}
                     C ${matchHeadX + 6} ${matchHeadY - 10}, ${matchHeadX + 5} ${matchHeadY - 1}, ${matchHeadX} ${matchHeadY}
                     C ${matchHeadX - 5} ${matchHeadY - 1}, ${matchHeadX - 6} ${matchHeadY - 10}, ${matchHeadX} ${matchHeadY - 21} Z`}
                  fill="#FFF8D6"
                />
              </g>
            )}
          </g>
        )}
      </g>

      {/* LAYER 4B: The Hero Firework Rocket (moves upward and scales down 1 -> 0.6) */}
      {!rocketExploded && (
        <g
          aria-hidden="true"
          transform={`translate(${rx}, ${rBot + rocketRiseY}) scale(${parallax.rocketScale}) translate(${-rx}, ${-rBot})`}
        >
          <g className={ignitionActive ? 'anim-rocket-vibrate' : undefined}>
            {/* Wooden guiding stick dipping deep into the bottle */}
            <rect x={rx - 4.5} y={rBot - 4} width="9" height="168" rx="2" fill="#C49A6C" />
            <rect x={rx} y={rBot - 4} width="4.5" height="168" rx="1" fill="#A07549" opacity="0.55" />

            {/* Exhaust flame jet when ignited or flying */}
            {(ignitionActive || rocketLaunched) && (
              <g>
                <polygon
                  points={`${rx - 20},${rBot + 4} ${rx + 20},${rBot + 4} ${rx},${rBot + (rocketLaunched ? 175 : 108)}`}
                  fill="url(#exhaustGrad)"
                  opacity="0.95"
                />
                <polygon
                  points={`${rx - 10},${rBot + 4} ${rx + 10},${rBot + 4} ${rx},${rBot + (rocketLaunched ? 115 : 68)}`}
                  fill="#FFFFFF"
                  opacity="0.92"
                />
              </g>
            )}

            {/* Rocket body */}
            <rect x={rx - rHalf} y={bodyTop} width={layout.rocketWidth} height={bodyH} rx="3" fill="url(#rocketBodyGrad)" />

            {/* Tiny golden decorative stars on upper body */}
            <circle cx={rx - 20} cy={bodyTop + 26} r="3" fill="#FFE69A" />
            <circle cx={rx + 21} cy={bodyTop + 34} r="2.6" fill="#FFE69A" />
            <circle cx={rx - 4} cy={bodyTop + 18} r="2.2" fill="#FFE69A" />

            {/* Diagonal teal & cream stripe band */}
            <rect x={rx - rHalf} y={bodyTop + 112} width={layout.rocketWidth} height="34" fill="url(#rocketStripePattern)" />

            {/* Cream label reading "2027" */}
            <rect x={rx - rHalf} y={bodyTop + 56} width={layout.rocketWidth} height="44" fill="#F7E7B5" />
            <text
              x={rx}
              y={bodyTop + 86}
              textAnchor="middle"
              fill="#B93822"
              fontSize="24"
              fontWeight="900"
              fontFamily="Fraunces, Georgia, serif"
            >
              2027
            </text>

            {/* Red base collar ring */}
            <rect x={rx - rHalf - 4} y={rBot - 16} width={layout.rocketWidth + 8} height="16" rx="4" fill="#C93822" />

            {/* Nose cone (gold) with batik kawung overlay */}
            <polygon
              points={`${rx},${rTop} ${rx - rHalf - 7},${bodyTop} ${rx + rHalf + 7},${bodyTop}`}
              fill="url(#coneGold)"
            />
            <g clipPath="url(#coneClip)">
              <rect
                x={rx - rHalf - 10}
                y={rTop}
                width={layout.rocketWidth + 20}
                height={coneH}
                fill="url(#kawungPattern)"
              />
            </g>

            {/* P1: Rolled wish scroll neatly tied along the outer right edge so "2027" stays completely clear */}
            {hasWish && (
              <g transform={`translate(${rx + rHalf + 5}, ${bodyTop + 78})`}>
                <rect x="-2" y="-15" width="11" height="36" rx="4" fill="#FFF7DE" stroke="#D9B76C" strokeWidth="1.5" />
                <rect x="-3" y="0" width="13" height="5" fill="#D9452B" />
                {/* Fluttering ribbon tail during launch */}
                {wishScrollUnrolled && (
                  <path
                    d="M 9 3 C 24 14, 18 32, 28 48"
                    stroke="#FFF2B8"
                    strokeWidth="6"
                    fill="none"
                    strokeLinecap="round"
                    opacity="0.88"
                  />
                )}
              </g>
            )}
          </g>
        </g>
      )}
    </svg>
  );
};
