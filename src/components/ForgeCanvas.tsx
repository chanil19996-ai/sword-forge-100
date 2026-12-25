import React, { useEffect, useRef, useState } from 'react';
import {
  HIDDEN_VARIANTS,
  MAX_LEVEL,
  RUSH_CONFIG,
  SWORD_PREFIXES,
  getSwordTier,
  type HiddenVariant,
  type RushTier,
  type SwordItem,
  type SwordVisualTier,
} from '../data/balance';
import type { DramaState, FloatingText, ForgeFeedback } from '../hooks/useGame';

// Singleton asset probes so images are checked once and fall back cleanly without errors
let spriteState: 'pending' | 'ok' | 'missing' = 'pending';
let bgState: 'pending' | 'ok' | 'missing' = 'pending';
const spriteListeners = new Set<(ok: boolean) => void>();
const bgListeners = new Set<(ok: boolean) => void>();

function probeAsset(url: string, onResult: (ok: boolean) => void) {
  if (typeof window === 'undefined') {
    onResult(false);
    return;
  }
  const img = new Image();
  img.onload = () => onResult(img.naturalWidth > 0 && img.naturalHeight > 0);
  img.onerror = () => onResult(false);
  img.src = url;
}

export function useAssetAvailability() {
  const [hasSprite, setHasSprite] = useState(spriteState === 'ok');
  const [hasBg, setHasBg] = useState(bgState === 'ok');

  useEffect(() => {
    if (spriteState === 'pending') {
      spriteListeners.add(setHasSprite);
      if (spriteListeners.size === 1) {
        probeAsset('/assets/swords_grid.png', (ok) => {
          spriteState = ok ? 'ok' : 'missing';
          spriteListeners.forEach((fn) => fn(ok));
          spriteListeners.clear();
        });
      }
    } else {
      setHasSprite(spriteState === 'ok');
    }

    if (bgState === 'pending') {
      bgListeners.add(setHasBg);
      if (bgListeners.size === 1) {
        probeAsset('/assets/forge_bg.png', (ok) => {
          bgState = ok ? 'ok' : 'missing';
          bgListeners.forEach((fn) => fn(ok));
          bgListeners.clear();
        });
      }
    } else {
      setHasBg(bgState === 'ok');
    }

    return () => {
      spriteListeners.delete(setHasSprite);
      bgListeners.delete(setHasBg);
    };
  }, []);

  return { hasSprite, hasBg };
}

interface SwordGraphicProps {
  tier: SwordVisualTier;
  variant?: HiddenVariant;
  hasSprite: boolean;
  sizeClass?: string;
  idPrefix?: string;
  locked?: boolean;
}

export const SwordGraphic: React.FC<SwordGraphicProps> = ({
  tier,
  variant = 'none',
  hasSprite,
  sizeClass = 'w-48 h-48',
  idPrefix = 'main',
  locked = false,
}) => {
  const accent = variant !== 'none' ? HIDDEN_VARIANTS[variant].aura : tier.color;
  const row = Math.floor(tier.id / 4);
  const col = tier.id % 4;

  if (hasSprite) {
    return (
      <div
        className={`${sizeClass} bg-no-repeat shrink-0 transition-transform duration-200 ${locked ? 'brightness-0 opacity-25' : ''}`}
        style={{
          backgroundImage: 'url(/assets/swords_grid.png)',
          backgroundSize: '400% 400%',
          backgroundPosition: `${(col / 3) * 100}% ${(row / 3) * 100}%`,
        }}
        aria-label={locked ? '미발견 검' : tier.name}
      />
    );
  }

  const uid = `${idPrefix}-t${tier.id}`;
  const isDagger = tier.id <= 1;
  const isBroad = tier.id >= 3 && tier.id <= 5;
  const isElemental = tier.id >= 6 && tier.id <= 9;
  const isMythic = tier.id >= 10 && tier.id <= 13;
  const isDivine = tier.id >= 14;

  const bladeWidth = isDagger ? 12 : isBroad ? 18 : isElemental ? 21 : isMythic ? 22 : 24;
  const bladeTop = isDagger ? 42 : isDivine ? 10 : isMythic ? 14 : 20;
  const guardY = isDagger ? 132 : 138;
  const guardSpan = isDagger ? 26 : isBroad ? 40 : isElemental ? 48 : isMythic ? 54 : 60;

  return (
    <svg
      viewBox="0 0 200 200"
      className={`${sizeClass} shrink-0 overflow-visible ${locked ? 'brightness-0 opacity-25' : ''}`}
      aria-label={locked ? '미발견 검' : tier.name}
    >
      <defs>
        <linearGradient id={`${uid}-bladeL`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
          <stop offset="45%" stopColor={accent} stopOpacity="0.95" />
          <stop offset="100%" stopColor="#1e293b" stopOpacity="0.98" />
        </linearGradient>
        <linearGradient id={`${uid}-bladeR`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.9" />
          <stop offset="55%" stopColor="#475569" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${uid}-guard`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#334155" />
          <stop offset="50%" stopColor={tier.id >= 8 ? accent : '#cbd5e1'} />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
        <radialGradient id={`${uid}-core`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor={accent} />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      {(isMythic || isDivine || variant !== 'none') && !locked && (
        <g opacity={isDivine || variant !== 'none' ? 0.68 : 0.38}>
          <circle
            cx="100"
            cy="92"
            r={isDivine ? 68 : 56}
            fill="none"
            stroke={accent}
            strokeWidth={isDivine ? 2 : 1.3}
            strokeDasharray={isDivine ? '8 5 2 5' : '6 6'}
          />
          {isDivine && (
            <polygon
              points="100,18 118,74 172,92 118,110 100,166 82,110 28,92 82,74"
              fill={accent}
              opacity="0.14"
            />
          )}
        </g>
      )}

      <g transform="rotate(14 100 105)">
        <polygon
          points={`100,${bladeTop} ${100 - bladeWidth / 2},${bladeTop + 22} ${100 - bladeWidth * 0.44},${guardY} 100,${guardY}`}
          fill={`url(#${uid}-bladeL)`}
        />
        <polygon
          points={`100,${bladeTop} ${100 + bladeWidth / 2},${bladeTop + 22} ${100 + bladeWidth * 0.44},${guardY} 100,${guardY}`}
          fill={`url(#${uid}-bladeR)`}
        />

        {(isElemental || isMythic || isDivine) && (
          <>
            <polygon
              points={`${100 - bladeWidth * 0.45},${guardY - 22} ${100 - bladeWidth * 0.95},${guardY - 38} ${100 - bladeWidth * 0.48},${guardY - 46}`}
              fill={accent}
              opacity="0.88"
            />
            <polygon
              points={`${100 + bladeWidth * 0.45},${guardY - 22} ${100 + bladeWidth * 0.95},${guardY - 38} ${100 + bladeWidth * 0.48},${guardY - 46}`}
              fill={accent}
              opacity="0.72"
            />
          </>
        )}

        {tier.id === 0 && (
          <g fill="#0b0d14">
            <polygon points="94,76 99,79 94,82" />
            <polygon points="106,96 101,100 106,104" />
          </g>
        )}

        <line
          x1="100"
          y1={bladeTop + 18}
          x2="100"
          y2={guardY - 8}
          stroke={tier.id >= 4 ? '#ffffff' : '#e2e8f0'}
          strokeWidth={tier.id >= 8 ? 3 : 1.6}
          strokeLinecap="round"
          opacity={tier.id >= 4 ? 0.9 : 0.45}
        />
        {tier.id >= 4 && (
          <line
            x1="100"
            y1={bladeTop + 24}
            x2="100"
            y2={guardY - 12}
            stroke={accent}
            strokeWidth={tier.id >= 10 ? 6 : 4}
            strokeLinecap="round"
            opacity="0.45"
          />
        )}

        {tier.id >= 6 && !locked && (
          <g fill="#ffffff" opacity="0.9">
            <polygon points="100,56 103,61 100,66 97,61" />
            <polygon points="100,82 103,87 100,92 97,87" />
            {tier.id >= 10 && <polygon points="100,108 104,113 100,118 96,113" />}
          </g>
        )}

        <path
          d={`M ${100 - guardSpan} ${guardY - (isMythic || isDivine ? 8 : 2)}
              Q 100 ${guardY + 12} ${100 + guardSpan} ${guardY - (isMythic || isDivine ? 8 : 2)}
              L ${100 + guardSpan * 0.78} ${guardY + 10}
              Q 100 ${guardY + 17} ${100 - guardSpan * 0.78} ${guardY + 10} Z`}
          fill={`url(#${uid}-guard)`}
          stroke="#0f172a"
          strokeWidth="1.2"
        />

        <circle cx="100" cy={guardY + 6} r={tier.id >= 8 ? 7.5 : 5} fill="#0f172a" />
        <circle cx="100" cy={guardY + 6} r={tier.id >= 8 ? 5.5 : 3.5} fill={`url(#${uid}-core)`} />

        <rect x="94.5" y={guardY + 13} width="11" height="30" rx="3" fill="#27272a" stroke="#52525b" strokeWidth="1" />
        <line x1="95" y1={guardY + 20} x2="105" y2={guardY + 23} stroke={accent} strokeWidth="1.2" opacity="0.55" />
        <line x1="95" y1={guardY + 28} x2="105" y2={guardY + 31} stroke={accent} strokeWidth="1.2" opacity="0.55" />
        <line x1="95" y1={guardY + 36} x2="105" y2={guardY + 39} stroke={accent} strokeWidth="1.2" opacity="0.55" />

        <polygon
          points={`100,${guardY + 52} ${92},${guardY + 44} ${100},${guardY + 39} ${108},${guardY + 44}`}
          fill={`url(#${uid}-guard)`}
          stroke={accent}
          strokeWidth="1"
        />
      </g>
    </svg>
  );
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'shard' | 'streak';
  gravity: number;
}

const RAINBOW_COLORS = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#fb923c', '#ffffff'];

interface ForgeCanvasProps {
  inventory: SwordItem[];
  selectedSlot: number;
  tier: SwordVisualTier;
  activeRushTier: RushTier;
  rushRemaining: number;
  drama: DramaState | null;
  feedback: ForgeFeedback;
  floatingTexts: FloatingText[];
  onSelectSlot: (idx: number) => void;
  onToggleLock: (idx: number) => void;
}

export const ForgeCanvas: React.FC<ForgeCanvasProps> = ({
  inventory,
  selectedSlot,
  tier,
  activeRushTier,
  rushRemaining,
  drama,
  feedback,
  floatingTexts,
  onSelectSlot,
  onToggleLock,
}) => {
  const { hasSprite, hasBg } = useAssetAvailability();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);

  const sword = inventory[selectedSlot] ?? inventory[0];
  const { level, variant, prefix, pity, locked, purchasedAtLevel } = sword;
  const auraStage = Math.floor(level / 10);
  const variantInfo = HIDDEN_VARIANTS[variant];
  const prefixInfo = SWORD_PREFIXES[prefix];
  const auraColor = variant !== 'none' ? variantInfo.aura : tier.color;
  const rushInfo = activeRushTier !== 'none' ? RUSH_CONFIG[activeRushTier] : null;
  const isRefundRestricted = purchasedAtLevel > 0 && level <= purchasedAtLevel;

  const spawnBurst = (
    cx: number,
    cy: number,
    count: number,
    colors: string[],
    speed: number,
    shape: Particle['shape'] = 'circle',
    gravity = 0.08,
    downwardOnly = false,
  ) => {
    const arr = particlesRef.current;
    for (let i = 0; i < count; i++) {
      const angle = downwardOnly
        ? Math.PI * 0.25 + Math.random() * Math.PI * 0.5
        : Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.9);
      arr.push({
        x: cx + (Math.random() - 0.5) * 20,
        y: cy + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - (downwardOnly ? 0 : speed * 0.2),
        size: shape === 'shard' ? 3.5 + Math.random() * 4.5 : 2 + Math.random() * 3.5,
        life: 0,
        maxLife: 28 + Math.random() * 28,
        color: colors[i % colors.length],
        shape,
        gravity,
      });
    }
    if (arr.length > 280) {
      arr.splice(0, arr.length - 280);
    }
  };

  // Converging inward energy for Omen drama
  const spawnConverge = (cx: number, cy: number, count: number, colors: string[]) => {
    const arr = particlesRef.current;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 110 + Math.random() * 90;
      const frames = 22 + Math.random() * 10;
      arr.push({
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        vx: (-Math.cos(angle) * dist) / frames,
        vy: (-Math.sin(angle) * dist) / frames,
        size: 2.2 + Math.random() * 2.8,
        life: 0,
        maxLife: frames,
        color: colors[i % colors.length],
        shape: 'streak',
        gravity: 0,
      });
    }
  };

  // Drama phase bursts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !drama) return;
    const cx = canvas.width / 2;
    const cy = canvas.height * 0.48;

    if (drama.phase === 'strike') {
      spawnBurst(cx, cy + 28, 12, ['#fb923c', '#fde047'], 4.2, 'streak', 0.14);
    } else if (drama.phase === 'omen_gold') {
      spawnConverge(cx, cy, 40, ['#fde047', '#fbbf24', '#ffffff']);
    } else if (drama.phase === 'omen_rainbow') {
      spawnConverge(cx, cy, 56, RAINBOW_COLORS);
    } else if (drama.phase === 'crack') {
      spawnBurst(cx, cy, 24, ['#ef4444', '#fca5a5'], 5.0, 'shard', 0.18);
    } else if (drama.phase === 'revive') {
      spawnBurst(cx, cy, 78, RAINBOW_COLORS, 9.2, 'circle', 0.04);
      spawnBurst(cx, cy, 48, ['#ffffff', '#fde047', '#38bdf8'], 8.5, 'streak', 0.02);
    }
  }, [drama]);

  // Outcome bursts
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || feedback.seq === 0) return;
    const cx = canvas.width / 2;
    const cy = canvas.height * 0.48;

    switch (feedback.type) {
      case 'success':
        spawnBurst(cx, cy, 34, ['#fde047', auraColor], 6.6, 'circle', 0.06);
        spawnBurst(cx, cy, 18, [auraColor, '#ffffff'], 5.2, 'streak', 0.04);
        break;
      case 'reforge':
        spawnBurst(cx, cy, 30, [prefixInfo.color, '#ffffff'], 6.2, 'streak', 0.04);
        break;
      case 'great_success':
      case 'hidden':
      case 'rush':
        spawnBurst(cx, cy, 62, RAINBOW_COLORS, 8.4, 'circle', 0.05);
        spawnBurst(cx, cy, 36, ['#fde047', auraColor], 7.2, 'streak', 0.03);
        break;
      case 'resonance':
        spawnBurst(cx, cy, 42, ['#38bdf8', '#a78bfa', '#fde047'], 6.8, 'circle', 0.04);
        break;
      case 'shield_saved':
        spawnBurst(cx, cy, 32, ['#38bdf8', '#fde047'], 5.8, 'circle', 0.02);
        break;
      case 'keep':
        spawnBurst(cx, cy, 14, ['#cbd5e1'], 3.4, 'circle', 0.05);
        break;
      case 'downgrade':
        spawnBurst(cx, cy - 20, 26, ['#38bdf8', '#60a5fa'], 4.6, 'streak', 0.15, true);
        break;
      case 'destroy':
        spawnBurst(cx, cy, 52, ['#ef4444', '#fca5a5'], 7.6, 'shard', 0.22);
        break;
      case 'sell':
        spawnBurst(cx, cy, 30, ['#facc15', '#fde047'], 5.8, 'circle', 0.1);
        break;
      default:
        break;
    }
  }, [feedback.seq, feedback.type, auraColor, prefixInfo.color]);

  // 60fps Particle Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      canvas.width = parent.clientWidth;
      canvas.height = parent.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    let frame = 0;
    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const isRush = activeRushTier !== 'none';
      const ambientRate = isRush ? 2 : Math.max(2, 10 - auraStage);
      if (frame % ambientRate === 0 && particlesRef.current.length < 180) {
        particlesRef.current.push({
          x: canvas.width * (0.12 + Math.random() * 0.76),
          y: canvas.height * (0.86 + Math.random() * 0.14),
          vx: (Math.random() - 0.5) * (isRush ? 1.2 : 0.65),
          vy: -(0.85 + Math.random() * (isRush ? 2.6 : 1.2 + auraStage * 0.16)),
          size: 1.4 + Math.random() * (isRush ? 2.8 : 1.8 + auraStage * 0.12),
          life: 0,
          maxLife: 65 + Math.random() * 55,
          color:
            activeRushTier === 'mythic'
              ? '#fde047'
              : activeRushTier === 'flame'
                ? '#fb923c'
                : auraStage >= 2
                  ? auraColor
                  : '#f97316',
          shape: 'circle',
          gravity: -0.004,
        });
      }

      const arr = particlesRef.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          arr.splice(i, 1);
          continue;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.color;

        if (p.shape === 'shard') {
          ctx.translate(p.x, p.y);
          ctx.rotate(p.life * 0.18);
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.75, p.size * 0.8);
          ctx.lineTo(-p.size * 0.75, p.size * 0.4);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'streak') {
          ctx.lineWidth = Math.max(1.5, p.size * 0.6);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.4, p.y - p.vy * 2.4);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + alpha * 0.5), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [auraStage, auraColor, activeRushTier]);

  const auraBlur1 = 7 + auraStage * 3.8 + (variant !== 'none' ? 10 : 0);
  const auraBlur2 = auraStage >= 2 || variant !== 'none' ? 16 + auraStage * 5 : 0;
  const swordFilter =
    drama?.phase === 'crack' || drama?.phase === 'silence'
      ? 'drop-shadow(0 0 18px #ef4444) saturate(0.45) brightness(0.75)'
      : auraBlur2 > 0
        ? `drop-shadow(0 0 ${auraBlur1}px ${auraColor}) drop-shadow(0 0 ${auraBlur2}px ${auraColor}99)`
        : `drop-shadow(0 0 ${auraBlur1}px ${auraColor}aa)`;

  const swordAnimClass =
    drama?.phase === 'strike'
      ? 'animate-forge-strike'
      : drama?.phase === 'omen_gold' || drama?.phase === 'omen_rainbow'
        ? 'animate-omen-charge'
        : drama?.phase === 'crack'
          ? 'animate-crack-tremble'
          : drama?.phase === 'silence'
            ? ''
            : drama?.phase === 'revive' ||
                feedback.type === 'success' ||
                feedback.type === 'great_success' ||
                feedback.type === 'revive' ||
                feedback.type === 'hidden' ||
                feedback.type === 'reforge'
              ? 'animate-success-pop'
              : feedback.type === 'downgrade'
                ? 'animate-downgrade-drop'
                : 'animate-sword-float';

  const containerShakeClass =
    drama?.phase === 'crack' || feedback.type === 'destroy'
      ? 'animate-destroy-shake'
      : drama?.phase === 'strike'
        ? 'animate-forge-strike'
        : '';

  const rushGlowClass =
    activeRushTier === 'mythic'
      ? 'animate-rush-mythic'
      : activeRushTier === 'flame'
        ? 'animate-rush-flame'
        : '';

  const bannerTone =
    feedback.type === 'destroy'
      ? 'bg-rose-950/90 border-rose-500/75 text-rose-200'
      : feedback.type === 'downgrade'
        ? 'bg-sky-950/90 border-sky-400/75 text-sky-200'
        : feedback.type === 'shield_saved'
          ? 'bg-cyan-950/90 border-cyan-400/80 text-cyan-100'
          : feedback.type === 'revive'
            ? 'bg-gradient-to-r from-amber-950/95 via-indigo-950/95 to-amber-950/95 border-yellow-200 text-yellow-100 shadow-[0_0_32px_rgba(254,240,138,0.75)]'
            : feedback.type === 'rush' || feedback.type === 'hidden' || feedback.type === 'great_success'
              ? 'bg-amber-950/95 border-amber-300 text-amber-100 shadow-[0_0_26px_rgba(251,191,36,0.5)]'
              : feedback.type === 'reforge' || feedback.type === 'resonance'
                ? 'bg-violet-950/90 border-violet-400/80 text-violet-100'
                : feedback.type === 'success' || feedback.type === 'sell'
                  ? 'bg-emerald-950/90 border-emerald-400/75 text-emerald-100'
                  : 'bg-zinc-900/90 border-zinc-600/70 text-zinc-200';

  const flashBg =
    drama?.phase === 'revive'
      ? 'bg-white/60'
      : feedback.type === 'destroy'
        ? 'bg-rose-600/45'
        : feedback.type === 'downgrade'
          ? 'bg-sky-500/25'
          : feedback.type === 'shield_saved'
            ? 'bg-cyan-400/25'
            : feedback.type === 'success' ||
                feedback.type === 'great_success' ||
                feedback.type === 'hidden' ||
                feedback.type === 'rush'
              ? 'bg-amber-300/30'
              : '';

  const isDimmedDrama =
    drama?.phase === 'omen_gold' ||
    drama?.phase === 'omen_rainbow' ||
    drama?.phase === 'crack' ||
    drama?.phase === 'silence';

  return (
    <div
      key={feedback.type === 'destroy' ? `destroy-${feedback.seq}` : 'stage'}
      className={`relative flex-1 min-h-0 flex flex-col items-center justify-between px-3 py-2.5 overflow-hidden select-none ${containerShakeClass} ${rushGlowClass}`}
      style={
        hasBg
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(9,9,13,0.72) 0%, rgba(12,10,16,0.46) 55%, rgba(9,9,13,0.92) 100%), url(/assets/forge_bg.png)`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {
              background:
                activeRushTier === 'mythic'
                  ? 'radial-gradient(ellipse 80% 56% at 50% 78%, rgba(250,204,21,0.3) 0%, rgba(161,98,7,0.12) 48%, rgba(9,9,13,0) 76%), linear-gradient(180deg, #12100a 0%, #171412 55%, #0e0c09 100%)'
                  : activeRushTier === 'flame'
                    ? 'radial-gradient(ellipse 80% 56% at 50% 78%, rgba(249,115,22,0.32) 0%, rgba(180,83,9,0.12) 48%, rgba(9,9,13,0) 76%), linear-gradient(180deg, #130b09 0%, #170f14 55%, #0e090b 100%)'
                    : 'radial-gradient(ellipse 75% 50% at 50% 82%, rgba(234,88,12,0.22) 0%, rgba(124,45,18,0.08) 42%, rgba(9,9,13,0) 72%), linear-gradient(180deg, #0b0c12 0%, #11111a 55%, #0c0a0f 100%)',
            }
      }
    >
      {/* 60fps Particle Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 w-full h-full z-10" />

      {/* Dramatic Backdrop Dimming for Omen / Fake-Revive */}
      {isDimmedDrama && (
        <div
          className={`pointer-events-none absolute inset-0 z-15 transition-opacity duration-200 ${
            drama?.phase === 'silence'
              ? 'bg-black/80'
              : drama?.phase === 'crack'
                ? 'bg-rose-950/55'
                : 'bg-black/60'
          }`}
        />
      )}

      {/* Impact Flash Overlay */}
      {flashBg && (feedback.seq > 0 || drama?.phase === 'revive') && (
        <div
          key={`flash-${feedback.seq}-${drama?.phase ?? 'none'}`}
          className={`pointer-events-none absolute inset-0 z-25 animate-flash-fade ${flashBg}`}
        />
      )}

      {/* Top Strip: 3-Sword Storage Tabs + Rush Banner */}
      <div className="relative z-30 w-full max-w-md flex flex-col gap-1.5">
        <div className="grid grid-cols-3 gap-1.5">
          {inventory.map((item, idx) => {
            const isSel = idx === selectedSlot;
            const itemTier = getSwordTier(item.level);
            const itemPrefix = SWORD_PREFIXES[item.prefix];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSlot(idx)}
                className={`px-2 py-1.5 rounded-lg border text-left transition-all cursor-pointer tabular-nums ${
                  isSel
                    ? 'bg-zinc-900/95 border-amber-400/85 shadow-[0_0_12px_rgba(251,191,36,0.22)]'
                    : 'bg-zinc-950/80 border-zinc-800 hover:border-zinc-700 text-zinc-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold text-zinc-400">보관 {idx + 1}</span>
                  {item.locked && (
                    <span className="text-[10px] text-amber-300" title="잠금 보호됨">
                      🔒
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-0.5 truncate">
                  <span
                    className="text-xs font-black"
                    style={{ color: item.level === MAX_LEVEL ? '#ffffff' : itemTier.color }}
                  >
                    +{item.level}
                  </span>
                  {item.prefix !== 'none' ? (
                    <span className="text-[10px] font-bold truncate" style={{ color: itemPrefix.color }}>
                      {itemPrefix.label}
                    </span>
                  ) : (
                    <span className="text-[10px] text-zinc-400 truncate">{itemTier.name}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Count-Based Rush Mode Banner */}
        {rushInfo && rushRemaining > 0 && (
          <div
            className="w-full py-1 px-2.5 rounded-lg text-zinc-950 text-[11px] font-black flex items-center justify-between shadow-lg tabular-nums"
            style={{
              background:
                activeRushTier === 'mythic'
                  ? 'linear-gradient(90deg, #facc15 0%, #fef08a 50%, #f59e0b 100%)'
                  : 'linear-gradient(90deg, #ea580c 0%, #fb923c 50%, #f59e0b 100%)',
            }}
          >
            <span>
              {activeRushTier === 'mythic' ? '👑' : '🔥'} {rushInfo.name} — 남은 {rushRemaining}회
            </span>
            <span className="text-[10px]">
              파괴 0% · +{rushInfo.successBonus}%p · -{Math.round((1 - rushInfo.costMult) * 100)}%
            </span>
          </div>
        )}
      </div>

      {/* Sword Title + Prefix + Lock Button */}
      <div className="relative z-20 flex flex-col items-center text-center mt-1">
        <div className="flex items-center gap-1.5 flex-wrap justify-center">
          <span
            className="px-2 py-0.5 rounded-md text-xs font-black tracking-tight tabular-nums border"
            style={{
              backgroundColor: `${auraColor}20`,
              borderColor: `${auraColor}66`,
              color: level === MAX_LEVEL ? '#ffffff' : auraColor,
            }}
          >
            +{level}
          </span>
          {variant !== 'none' && (
            <span
              className="px-1.5 py-0.5 rounded-md text-xs font-extrabold border"
              style={{
                backgroundColor: `${variantInfo.aura}28`,
                borderColor: variantInfo.aura,
                color: '#fffbeb',
              }}
            >
              {variantInfo.label}
            </span>
          )}
          {prefix !== 'none' && (
            <span
              className="px-1.5 py-0.5 rounded-md text-xs font-extrabold border"
              style={{
                backgroundColor: `${prefixInfo.color}22`,
                borderColor: `${prefixInfo.color}88`,
                color: prefixInfo.color,
              }}
            >
              {prefixInfo.label}
            </span>
          )}
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-50 drop-shadow">
            {tier.name}
          </h1>
          <button
            type="button"
            onClick={() => onToggleLock(selectedSlot)}
            aria-label={locked ? '검 잠금 해제' : '검 잠금'}
            className={`px-2 py-0.5 rounded-md text-[11px] font-extrabold border transition-colors cursor-pointer active:scale-95 ${
              locked
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-zinc-900/80 border-zinc-700 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {locked ? '🔒 잠김' : '🔓 잠금'}
          </button>
        </div>

        <div className="mt-1 flex items-center gap-1.5 flex-wrap justify-center text-[11px]">
          {prefix !== 'none' && (
            <span
              className="px-2 py-0.5 rounded-full bg-zinc-900/85 border font-semibold"
              style={{ borderColor: `${prefixInfo.color}55`, color: prefixInfo.color }}
            >
              {prefixInfo.desc}
            </span>
          )}
          {auraStage > 0 && (
            <span
              className="px-2 py-0.5 rounded-full bg-zinc-900/80 border font-semibold"
              style={{ borderColor: `${auraColor}50`, color: auraColor }}
            >
              오라 {auraStage}단계
            </span>
          )}
          {isRefundRestricted && (
            <span className="px-2 py-0.5 rounded-full bg-sky-950/75 border border-sky-400/45 text-sky-200 font-semibold">
              상점 구매검 (+{purchasedAtLevel + 1}강 달성 시 제값 판매)
            </span>
          )}
        </div>
      </div>

      {/* Center Large Sword Showcase + Anvil Pedestal (60%+ visual focus) */}
      <div className="relative z-20 flex-1 w-full flex flex-col items-center justify-center min-h-[210px] pointer-events-none">
        {/* Expanding Aura Glow */}
        <div
          className="absolute rounded-full transition-all duration-500 blur-2xl"
          style={{
            width: `${150 + auraStage * 13}px`,
            height: `${150 + auraStage * 13}px`,
            background:
              drama?.phase === 'omen_rainbow'
                ? 'radial-gradient(circle, #fde047 0%, #38bdf8 45%, transparent 72%)'
                : drama?.phase === 'omen_gold'
                  ? 'radial-gradient(circle, #fde047 0%, #f59e0b 45%, transparent 72%)'
                  : `radial-gradient(circle, ${auraColor} 0%, transparent 70%)`,
            opacity:
              drama?.phase === 'omen_gold' || drama?.phase === 'omen_rainbow'
                ? 0.85
                : Math.min(0.65, 0.16 + auraStage * 0.048 + (variant !== 'none' ? 0.16 : 0)),
          }}
        />

        {/* Spinning Rune Ring */}
        {(auraStage >= 3 || variant !== 'none' || drama?.phase === 'omen_gold' || drama?.phase === 'omen_rainbow') && (
          <div
            className="absolute rounded-full border border-dashed animate-aura-spin"
            style={{
              width: `${196 + Math.min(40, auraStage * 4)}px`,
              height: `${196 + Math.min(40, auraStage * 4)}px`,
              borderColor:
                drama?.phase === 'omen_gold' || drama?.phase === 'omen_rainbow'
                  ? '#fde047'
                  : `${auraColor}58`,
            }}
          />
        )}

        {/* Sword Graphic */}
        <div
          key={`sword-${drama?.phase ?? feedback.type}-${drama?.seq ?? feedback.seq}`}
          className={`relative z-10 ${swordAnimClass}`}
          style={{ filter: swordFilter }}
        >
          <SwordGraphic
            tier={tier}
            variant={variant}
            hasSprite={hasSprite}
            sizeClass="w-44 h-44 sm:w-52 sm:h-52"
            idPrefix="stage"
          />

          {/* Fake-Revive Red Fracture Overlay */}
          {(drama?.phase === 'crack' || drama?.phase === 'silence') && (
            <svg
              viewBox="0 0 200 200"
              className="absolute inset-0 w-full h-full z-20 drop-shadow-[0_0_10px_rgba(239,68,68,0.95)]"
            >
              <path
                d="M 118 32 L 96 68 L 112 86 L 86 122 L 104 148"
                fill="none"
                stroke="#ef4444"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 96 68 L 72 78 M 112 86 L 136 96 M 86 122 L 66 134"
                fill="none"
                stroke="#fca5a5"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        {/* Fake-Revive Platinum Lightning Slash */}
        {drama?.phase === 'revive' && (
          <svg
            viewBox="0 0 240 240"
            className="absolute inset-0 m-auto w-64 h-64 z-30 animate-lightning-flash drop-shadow-[0_0_18px_rgba(255,255,255,0.98)]"
          >
            <path
              d="M 155 6 L 98 92 L 136 102 L 72 232 L 146 122 L 108 112 Z"
              fill="#ffffff"
              stroke="#fde047"
              strokeWidth="2.5"
            />
          </svg>
        )}

        {/* Anvil Pedestal */}
        <div className="relative -mt-5 flex flex-col items-center">
          <svg viewBox="0 0 180 42" className="w-44 sm:w-52 h-9 drop-shadow-[0_6px_12px_rgba(0,0,0,0.85)]">
            <defs>
              <linearGradient id="anvilMetal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#52525b" />
                <stop offset="45%" stopColor="#27272a" />
                <stop offset="100%" stopColor="#18181b" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="37" rx="72" ry="5" fill="rgba(234,88,12,0.25)" />
            <path
              d="M 16 12 L 50 8 L 142 8 L 164 14 L 136 22 L 122 22 L 132 34 L 48 34 L 58 22 L 42 22 Z"
              fill="url(#anvilMetal)"
              stroke="#71717a"
              strokeWidth="1.1"
            />
            <line x1="52" y1="11" x2="140" y2="11" stroke="#a1a1aa" strokeWidth="1.2" opacity="0.55" />
          </svg>
        </div>

        {/* Result Toast Banner */}
        {feedback.seq > 0 && feedback.title && !drama && (
          <div
            key={`banner-${feedback.seq}`}
            className={`pointer-events-none absolute top-0 left-1/2 z-30 px-3.5 py-1.5 rounded-xl border backdrop-blur-md text-center whitespace-nowrap animate-banner-pop ${bannerTone}`}
          >
            <div className="text-xs sm:text-sm font-extrabold tracking-tight">{feedback.title}</div>
            {feedback.subtitle && (
              <div className="text-[10px] sm:text-[11px] opacity-90 font-medium">{feedback.subtitle}</div>
            )}
          </div>
        )}
      </div>

      {/* Floating Popups */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {floatingTexts.map((ft) => (
          <span
            key={ft.id}
            style={{ left: `${ft.x}%`, top: `${ft.y}%` }}
            className={`absolute font-black tabular-nums drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] animate-float-up ${
              ft.tone === 'revive'
                ? 'text-lg text-yellow-200'
                : ft.tone === 'shard'
                  ? 'text-sm text-fuchsia-300'
                  : 'text-base text-amber-300'
            }`}
          >
            {ft.text}
          </span>
        ))}
      </div>

      {/* Bottom Stage Bar: Craftsman's Energy (Pity Gauge) */}
      <div className="relative z-20 w-full max-w-md pt-0.5 pointer-events-none">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="font-semibold text-zinc-400">
            🔥 장인의 기운
            {pity >= 100 && <span className="text-amber-300 font-extrabold"> · 100% 확정 성공!</span>}
          </span>
          <span className={`font-bold tabular-nums ${pity >= 100 ? 'text-amber-300' : 'text-zinc-300'}`}>
            {pity.toFixed(0)}%
          </span>
        </div>
        <div className="h-2 w-full rounded-full bg-zinc-900/90 border border-zinc-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              pity >= 100
                ? 'bg-gradient-to-r from-amber-400 via-yellow-200 to-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]'
                : 'bg-gradient-to-r from-orange-600 to-amber-400'
            }`}
            style={{ width: `${Math.min(100, pity)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
