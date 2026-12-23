import React, { useEffect, useRef, useState } from 'react';
import {
  HIDDEN_VARIANTS,
  MAX_LEVEL,
  type HiddenVariant,
  type SwordVisualTier,
} from '../data/balance';
import { formatNumber } from '../engine/storage';
import type { BossFightState, FloatingText, ForgeFeedback } from '../hooks/useGame';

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
  sizeClass = 'w-44 h-44',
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

  // Rich evolving SVG sword fallback across all 16 tiers (0..15)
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

      {/* Divine / Mythic Halo behind blade */}
      {(isMythic || isDivine || variant !== 'none') && !locked && (
        <g opacity={isDivine || variant !== 'none' ? 0.65 : 0.35}>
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

      {/* Subtle diagonal tilt for dynamic RPG silhouette */}
      <g transform="rotate(14 100 105)">
        {/* Left & Right Blade Bevels */}
        <polygon
          points={`100,${bladeTop} ${100 - bladeWidth / 2},${bladeTop + 22} ${100 - bladeWidth * 0.44},${guardY} 100,${guardY}`}
          fill={`url(#${uid}-bladeL)`}
        />
        <polygon
          points={`100,${bladeTop} ${100 + bladeWidth / 2},${bladeTop + 22} ${100 + bladeWidth * 0.44},${guardY} 100,${guardY}`}
          fill={`url(#${uid}-bladeR)`}
        />

        {/* Serrated / Elemental Wings on higher blades */}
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

        {/* Rusty chips on Tier 0 */}
        {tier.id === 0 && (
          <g fill="#0b0d14">
            <polygon points="94,76 99,79 94,82" />
            <polygon points="106,96 101,100 106,104" />
          </g>
        )}

        {/* Center Fuller / Energy Core */}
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

        {/* Floating Rune Diamonds for Tier 6+ */}
        {tier.id >= 6 && !locked && (
          <g fill="#ffffff" opacity="0.9">
            <polygon points="100,56 103,61 100,66 97,61" />
            <polygon points="100,82 103,87 100,92 97,87" />
            {tier.id >= 10 && <polygon points="100,108 104,113 100,118 96,113" />}
          </g>
        )}

        {/* Crossguard */}
        <path
          d={`M ${100 - guardSpan} ${guardY - (isMythic || isDivine ? 8 : 2)}
              Q 100 ${guardY + 12} ${100 + guardSpan} ${guardY - (isMythic || isDivine ? 8 : 2)}
              L ${100 + guardSpan * 0.78} ${guardY + 10}
              Q 100 ${guardY + 17} ${100 - guardSpan * 0.78} ${guardY + 10} Z`}
          fill={`url(#${uid}-guard)`}
          stroke="#0f172a"
          strokeWidth="1.2"
        />

        {/* Guard Core Gem */}
        <circle cx="100" cy={guardY + 6} r={tier.id >= 8 ? 7.5 : 5} fill="#0f172a" />
        <circle cx="100" cy={guardY + 6} r={tier.id >= 8 ? 5.5 : 3.5} fill={`url(#${uid}-core)`} />

        {/* Grip / Handle */}
        <rect x="94.5" y={guardY + 13} width="11" height="30" rx="3" fill="#27272a" stroke="#52525b" strokeWidth="1" />
        <line x1="95" y1={guardY + 20} x2="105" y2={guardY + 23} stroke={accent} strokeWidth="1.2" opacity="0.55" />
        <line x1="95" y1={guardY + 28} x2="105" y2={guardY + 31} stroke={accent} strokeWidth="1.2" opacity="0.55" />
        <line x1="95" y1={guardY + 36} x2="105" y2={guardY + 39} stroke={accent} strokeWidth="1.2" opacity="0.55" />

        {/* Pommel */}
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

interface ForgeCanvasProps {
  level: number;
  tier: SwordVisualTier;
  variant: HiddenVariant;
  totalAttack: number;
  pity: number;
  clickGold: number;
  isForging: boolean;
  feedback: ForgeFeedback;
  floatingTexts: FloatingText[];
  bossFight: BossFightState | null;
  onTap: (relX: number, relY: number) => void;
}

export const ForgeCanvas: React.FC<ForgeCanvasProps> = ({
  level,
  tier,
  variant,
  totalAttack,
  pity,
  clickGold,
  isForging,
  feedback,
  floatingTexts,
  bossFight,
  onTap,
}) => {
  const { hasSprite, hasBg } = useAssetAvailability();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const auraStage = Math.floor(level / 10); // 0..10
  const variantInfo = HIDDEN_VARIANTS[variant];
  const auraColor = variant !== 'none' ? variantInfo.aura : tier.color;

  const spawnBurst = (
    cx: number,
    cy: number,
    count: number,
    color: string,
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
        color,
        shape,
        gravity,
      });
    }
    if (arr.length > 260) {
      arr.splice(0, arr.length - 260);
    }
  };

  // Trigger particle bursts on enhance/boss feedback changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || feedback.seq === 0) return;
    const cx = canvas.width / 2;
    const cy = canvas.height * 0.44;

    switch (feedback.type) {
      case 'forging':
        spawnBurst(cx, cy + 28, 14, '#fb923c', 4.5, 'streak', 0.14);
        break;
      case 'success':
        spawnBurst(cx, cy, 34, '#fde047', 6.5, 'circle', 0.06);
        spawnBurst(cx, cy, 20, auraColor, 5.2, 'streak', 0.04);
        break;
      case 'great_success':
      case 'hidden':
      case 'boss_win':
        spawnBurst(cx, cy, 55, '#fde047', 8.2, 'circle', 0.05);
        spawnBurst(cx, cy, 35, auraColor, 7.2, 'streak', 0.03);
        break;
      case 'shield_saved':
        spawnBurst(cx, cy, 30, '#38bdf8', 5.8, 'circle', 0.02);
        spawnBurst(cx, cy, 16, '#fde047', 4.5, 'streak', 0.02);
        break;
      case 'keep':
        spawnBurst(cx, cy, 14, '#cbd5e1', 3.4, 'circle', 0.05);
        break;
      case 'downgrade':
        spawnBurst(cx, cy - 20, 26, '#38bdf8', 4.6, 'streak', 0.15, true);
        break;
      case 'destroy':
        spawnBurst(cx, cy, 48, '#ef4444', 7.5, 'shard', 0.22);
        spawnBurst(cx, cy, 26, '#fca5a5', 5.5, 'shard', 0.18);
        break;
      case 'sell':
        spawnBurst(cx, cy, 28, '#facc15', 5.6, 'circle', 0.1);
        break;
      default:
        break;
    }
  }, [feedback.seq, feedback.type, auraColor]);

  // 60fps Particle Canvas Loop (ambient rising forge embers + bursts)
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

      // Ambient embers scaling with auraStage (10-level tiers)
      const ambientRate = Math.max(2, 10 - auraStage);
      if (frame % ambientRate === 0 && particlesRef.current.length < 180) {
        particlesRef.current.push({
          x: canvas.width * (0.15 + Math.random() * 0.7),
          y: canvas.height * (0.85 + Math.random() * 0.15),
          vx: (Math.random() - 0.5) * 0.65,
          vy: -(0.7 + Math.random() * (1.2 + auraStage * 0.16)),
          size: 1.3 + Math.random() * (1.8 + auraStage * 0.12),
          life: 0,
          maxLife: 70 + Math.random() * 55,
          color: auraStage >= 2 ? auraColor : '#f97316',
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
  }, [auraStage, auraColor]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const xPx = e.clientX - rect.left;
    const yPx = e.clientY - rect.top;
    const relX = Math.max(12, Math.min(88, (xPx / rect.width) * 100));
    const relY = Math.max(15, Math.min(82, (yPx / rect.height) * 100));
    spawnBurst(
      xPx,
      yPx,
      bossFight ? 12 : 8,
      bossFight ? '#fb7185' : '#fbbf24',
      bossFight ? 5.2 : 3.6,
      'streak',
      0.12,
    );
    onTap(relX, relY);
  };

  // Multi-layered CSS drop-shadow aura escalating every 10 levels (+ hidden boost)
  const auraBlur1 = 6 + auraStage * 3.5 + (variant !== 'none' ? 10 : 0);
  const auraBlur2 = auraStage >= 2 || variant !== 'none' ? 14 + auraStage * 5 : 0;
  const swordFilter =
    auraBlur2 > 0
      ? `drop-shadow(0 0 ${auraBlur1}px ${auraColor}) drop-shadow(0 0 ${auraBlur2}px ${auraColor}99)`
      : `drop-shadow(0 0 ${auraBlur1}px ${auraColor}aa)`;

  const swordAnimClass = isForging
    ? 'animate-forge-strike'
    : feedback.type === 'success' || feedback.type === 'great_success' || feedback.type === 'hidden'
      ? 'animate-success-pop'
      : feedback.type === 'downgrade'
        ? 'animate-downgrade-drop'
        : 'animate-sword-float';

  const containerShakeClass =
    feedback.type === 'destroy' ? 'animate-destroy-shake' : isForging ? 'animate-forge-strike' : '';

  const bannerTone =
    feedback.type === 'destroy' || feedback.type === 'boss_fail'
      ? 'bg-rose-950/90 border-rose-500/70 text-rose-200'
      : feedback.type === 'downgrade'
        ? 'bg-sky-950/90 border-sky-400/70 text-sky-200'
        : feedback.type === 'shield_saved'
          ? 'bg-cyan-950/90 border-cyan-400/80 text-cyan-100'
          : feedback.type === 'hidden' || feedback.type === 'great_success' || feedback.type === 'boss_win'
            ? 'bg-amber-950/90 border-amber-300 text-amber-200 shadow-[0_0_24px_rgba(251,191,36,0.45)]'
            : feedback.type === 'success' || feedback.type === 'sell'
              ? 'bg-emerald-950/90 border-emerald-400/70 text-emerald-100'
              : 'bg-zinc-900/90 border-zinc-600/70 text-zinc-200';

  const flashBg =
    feedback.type === 'destroy'
      ? 'bg-rose-600/45'
      : feedback.type === 'downgrade'
        ? 'bg-sky-500/25'
        : feedback.type === 'shield_saved'
          ? 'bg-cyan-400/25'
          : feedback.type === 'success' || feedback.type === 'great_success' || feedback.type === 'hidden'
            ? 'bg-amber-300/30'
            : '';

  return (
    <div
      ref={containerRef}
      key={feedback.type === 'destroy' ? `destroy-${feedback.seq}` : 'stage'}
      onClick={handleStageClick}
      className={`relative flex-1 min-h-0 flex flex-col items-center justify-between px-4 py-3 overflow-hidden cursor-pointer select-none ${containerShakeClass}`}
      style={
        hasBg
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(9,9,13,0.72) 0%, rgba(12,10,16,0.48) 55%, rgba(9,9,13,0.92) 100%), url(/assets/forge_bg.png)`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }
          : {
              background:
                'radial-gradient(ellipse 75% 50% at 50% 82%, rgba(234,88,12,0.22) 0%, rgba(124,45,18,0.08) 42%, rgba(9,9,13,0) 72%), linear-gradient(180deg, #0b0c12 0%, #11111a 55%, #0c0a0f 100%)',
            }
      }
    >
      {/* 60fps Particle Canvas */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 w-full h-full z-10" />

      {/* Impact Screen Flash Overlay */}
      {flashBg && feedback.seq > 0 && (
        <div
          key={`flash-${feedback.seq}`}
          className={`pointer-events-none absolute inset-0 z-20 animate-flash-fade ${flashBg}`}
        />
      )}

      {/* Top Info inside Stage: Sword Level + Name + ATK */}
      <div className="relative z-20 flex flex-col items-center text-center pointer-events-none">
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
              className="px-1.5 py-0.5 rounded-md text-xs font-extrabold tracking-tight border"
              style={{
                backgroundColor: `${variantInfo.aura}28`,
                borderColor: variantInfo.aura,
                color: '#fffbeb',
              }}
            >
              {variantInfo.label}
            </span>
          )}
          <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-zinc-50 drop-shadow">
            {tier.name}
          </h1>
        </div>

        <div className="mt-1 flex items-center gap-2 text-xs text-zinc-300">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-900/80 border border-zinc-700/60 tabular-nums">
            <span className="text-amber-400 font-bold">ATK</span>
            <span className="font-bold text-zinc-100">{formatNumber(totalAttack)}</span>
          </span>
          {auraStage > 0 && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-900/75 border"
              style={{ borderColor: `${auraColor}55`, color: auraColor }}
            >
              오라 {auraStage}단계
            </span>
          )}
        </div>
      </div>

      {/* Center Sword Showcase + Anvil Pedestal */}
      <div className="relative z-20 flex-1 w-full flex flex-col items-center justify-center min-h-[170px] pointer-events-none">
        {/* Expanding Aura Glow Circle */}
        <div
          className="absolute rounded-full transition-all duration-500 blur-2xl"
          style={{
            width: `${130 + auraStage * 12}px`,
            height: `${130 + auraStage * 12}px`,
            background: `radial-gradient(circle, ${auraColor} 0%, transparent 70%)`,
            opacity: Math.min(0.6, 0.14 + auraStage * 0.045 + (variant !== 'none' ? 0.15 : 0)),
          }}
        />

        {/* Spinning Rune Ring at +30 and above (or hidden variant) */}
        {(auraStage >= 3 || variant !== 'none') && (
          <div
            className="absolute rounded-full border border-dashed animate-aura-spin"
            style={{
              width: `${176 + Math.min(40, auraStage * 4)}px`,
              height: `${176 + Math.min(40, auraStage * 4)}px`,
              borderColor: `${auraColor}55`,
            }}
          />
        )}

        {/* Sword Graphic with Dynamic Aura Drop-Shadow */}
        <div
          key={`sword-${feedback.type}-${feedback.seq}`}
          className={`relative z-10 ${swordAnimClass}`}
          style={{ filter: swordFilter }}
        >
          <SwordGraphic
            tier={tier}
            variant={variant}
            hasSprite={hasSprite}
            sizeClass="w-36 h-36 sm:w-44 sm:h-44"
            idPrefix="stage"
          />
        </div>

        {/* Stylized Forging Anvil Pedestal */}
        <div className="relative -mt-4 flex flex-col items-center">
          <svg viewBox="0 0 180 42" className="w-40 sm:w-48 h-9 drop-shadow-[0_6px_12px_rgba(0,0,0,0.8)]">
            <defs>
              <linearGradient id="anvilMetal" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#52525b" />
                <stop offset="45%" stopColor="#27272a" />
                <stop offset="100%" stopColor="#18181b" />
              </linearGradient>
            </defs>
            <ellipse cx="90" cy="37" rx="70" ry="5" fill="rgba(234,88,12,0.22)" />
            <path
              d="M 16 12 L 50 8 L 142 8 L 164 14 L 136 22 L 122 22 L 132 34 L 48 34 L 58 22 L 42 22 Z"
              fill="url(#anvilMetal)"
              stroke="#71717a"
              strokeWidth="1.1"
            />
            <line x1="52" y1="11" x2="140" y2="11" stroke="#a1a1aa" strokeWidth="1.2" opacity="0.55" />
          </svg>
          <span
            className={`mt-0.5 text-[11px] font-semibold tracking-wide px-2.5 py-0.5 rounded-full border ${
              bossFight
                ? 'bg-rose-950/85 border-rose-500/70 text-rose-200 animate-pulse'
                : 'bg-zinc-900/70 border-zinc-700/50 text-zinc-400'
            }`}
          >
            {bossFight
              ? `⚡ 화면 연타! 보스 타격 (-${formatNumber(Math.max(1, Math.floor(totalAttack * 0.5)))})`
              : `모루 클릭 채굴 +${formatNumber(clickGold)} G`}
          </span>
        </div>

        {/* Result Toast Banner */}
        {feedback.seq > 0 && feedback.title && feedback.type !== 'forging' && (
          <div
            key={`banner-${feedback.seq}`}
            className={`pointer-events-none absolute top-1 left-1/2 z-30 px-3.5 py-1.5 rounded-xl border backdrop-blur-md text-center whitespace-nowrap animate-banner-pop ${bannerTone}`}
          >
            <div className="text-xs sm:text-sm font-extrabold tracking-tight">{feedback.title}</div>
            {feedback.subtitle && (
              <div className="text-[11px] opacity-90 font-medium">{feedback.subtitle}</div>
            )}
          </div>
        )}
      </div>

      {/* Floating Tap Gold / Boss Damage Popups */}
      <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden">
        {floatingTexts.map((ft) => (
          <span
            key={ft.id}
            style={{ left: `${ft.x}%`, top: `${ft.y}%` }}
            className={`absolute font-black tabular-nums drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] animate-float-up ${
              ft.tone === 'crit'
                ? 'text-base text-rose-400'
                : ft.tone === 'damage'
                  ? 'text-sm text-orange-300'
                  : ft.tone === 'shard'
                    ? 'text-sm text-fuchsia-300'
                    : 'text-sm text-amber-300'
            }`}
          >
            {ft.text}
          </span>
        ))}
      </div>

      {/* Bottom inside Stage: Craftsman's Energy (Pity Gauge) */}
      <div className="relative z-20 w-full max-w-md pt-1 pointer-events-none">
        <div className="flex items-center justify-between text-[11px] mb-1">
          <span className="font-semibold text-zinc-400 flex items-center gap-1">
            <span>🔥 장인의 기운</span>
            {pity >= 100 && (
              <span className="text-amber-300 font-extrabold animate-pulse">· 100% 확정 성공!</span>
            )}
          </span>
          <span
            className={`font-bold tabular-nums ${pity >= 100 ? 'text-amber-300' : 'text-zinc-300'}`}
          >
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
