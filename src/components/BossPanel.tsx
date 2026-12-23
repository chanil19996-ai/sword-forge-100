import React from 'react';
import { BOSSES } from '../data/balance';
import { formatNumber } from '../engine/storage';
import type { BossFightState } from '../hooks/useGame';

interface BossPanelProps {
  currentLevel: number;
  selectedBossId: number;
  maxUnlockedBossId: number;
  clearedBossIds: number[];
  bossCooldowns: Record<number, number>;
  bossFight: BossFightState | null;
  nowMs: number;
  disabled: boolean;
  onSelectBoss: (id: number) => void;
  onStartBoss: (id: number) => void;
  onCancelBoss: () => void;
}

export const BossPanel: React.FC<BossPanelProps> = ({
  currentLevel,
  selectedBossId,
  maxUnlockedBossId,
  clearedBossIds,
  bossCooldowns,
  bossFight,
  nowMs,
  disabled,
  onSelectBoss,
  onStartBoss,
  onCancelBoss,
}) => {
  const activeBoss = BOSSES[bossFight ? bossFight.bossId : selectedBossId] ?? BOSSES[0];
  const isCleared = clearedBossIds.includes(activeBoss.id);
  const cooldownUntil = bossCooldowns[activeBoss.id] ?? 0;
  const cooldownSec = Math.max(0, Math.ceil((cooldownUntil - nowMs) / 1000));
  const isReadyLevel = currentLevel >= activeBoss.targetLevel;

  // Active 15s Time-Attack HUD
  if (bossFight) {
    const hpPct = Math.max(0, Math.min(100, (bossFight.hp / bossFight.maxHp) * 100));
    const urgent = bossFight.timeLeft <= 5;
    return (
      <div className="px-3 py-2 bg-gradient-to-r from-rose-950/90 via-zinc-950 to-rose-950/90 border-b border-rose-500/45 shrink-0">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-rose-600 text-[10px] font-black text-white">
              BOSS {activeBoss.id + 1}
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-rose-100 truncate">
              {activeBoss.name}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-xs sm:text-sm font-black tabular-nums px-2 py-0.5 rounded-md border ${
                urgent
                  ? 'bg-rose-600/30 border-rose-400 text-rose-200 animate-pulse'
                  : 'bg-zinc-900/90 border-amber-500/50 text-amber-300'
              }`}
            >
              ⏱ {bossFight.timeLeft.toFixed(1)}s
            </span>
            <button
              type="button"
              onClick={onCancelBoss}
              className="px-2 py-0.5 rounded text-[11px] font-semibold bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 cursor-pointer"
            >
              후퇴
            </button>
          </div>
        </div>

        <div className="relative h-4 w-full rounded-full bg-zinc-900 border border-rose-500/40 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-orange-400 transition-[width] duration-75"
            style={{ width: `${hpPct}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold text-white drop-shadow tabular-nums">
            HP {formatNumber(Math.max(0, bossFight.hp))} / {formatNumber(bossFight.maxHp)} ({hpPct.toFixed(0)}%)
          </div>
        </div>
      </div>
    );
  }

  // Idle Boss Selector & Challenge Bar
  const canPrev = selectedBossId > 0;
  const canNext = selectedBossId < maxUnlockedBossId;
  const canChallenge = !disabled && cooldownSec === 0;

  return (
    <div className="px-3 py-2 bg-zinc-950/90 border-b border-zinc-800/90 shrink-0">
      <div className="flex items-center justify-between gap-2">
        {/* Left: Boss Navigator & Info */}
        <div className="flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => onSelectBoss(selectedBossId - 1)}
            aria-label="이전 보스"
            className="w-6 h-6 flex items-center justify-center rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-600 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer text-xs font-bold shrink-0"
          >
            ◀
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 tabular-nums shrink-0">
                +{activeBoss.targetLevel}강 권장
              </span>
              <span className="text-xs sm:text-sm font-bold text-zinc-100 truncate">
                {activeBoss.name}
              </span>
              {isCleared && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0">
                  격파됨
                </span>
              )}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5 tabular-nums">
              {isCleared ? (
                <>
                  파밍 보상: <span className="text-amber-300 font-semibold">+{formatNumber(activeBoss.repeatGold)}G</span>
                  {' · '}
                  <span className="text-cyan-300">방지권 {Math.round(activeBoss.repeatShieldChance * 100)}%</span>
                </>
              ) : (
                <>
                  최초 보상: <span className="text-amber-300 font-semibold">+{formatNumber(activeBoss.firstClearGold)}G</span>
                  {' · '}
                  <span className="text-cyan-300">방지권 +{activeBoss.firstClearShields}</span>
                  {' · '}
                  <span className="text-emerald-300">GPS +{formatNumber(activeBoss.unlockBaseGps)}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={!canNext}
            onClick={() => onSelectBoss(selectedBossId + 1)}
            aria-label="다음 보스"
            className="w-6 h-6 flex items-center justify-center rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-600 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer text-xs font-bold shrink-0"
          >
            ▶
          </button>
        </div>

        {/* Right: Challenge Button */}
        <button
          type="button"
          disabled={!canChallenge}
          onClick={() => onStartBoss(activeBoss.id)}
          className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all tabular-nums cursor-pointer ${
            cooldownSec > 0
              ? 'bg-zinc-900 border border-zinc-800 text-zinc-500 cursor-not-allowed'
              : isReadyLevel
                ? 'bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white shadow-[0_0_14px_rgba(244,63,94,0.45)] active:scale-95'
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 active:scale-95'
          }`}
        >
          {cooldownSec > 0 ? `대기 ${cooldownSec}s` : isCleared ? '재도전' : '보스 도전'}
        </button>
      </div>
    </div>
  );
};
