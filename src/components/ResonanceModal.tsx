import React, { useEffect, useRef, useState } from 'react';
import {
  RESONANCE_COST_SHARDS,
  RESONANCE_TABLE,
  RUNE_ICONS,
  getResonanceGoldReward,
  type ResonanceOutcome,
  type RuneSymbol,
} from '../data/balance';
import { AD_CONFIG, isRewardedAdAvailable } from '../engine/ads';
import { sound, triggerHaptic } from '../engine/sound';
import { formatNumber } from '../engine/storage';
import type { PendingResonance } from '../hooks/useGame';

interface ResonanceModalProps {
  open: boolean;
  shards: number;
  maxLevel: number;
  disabled: boolean;
  adShardCooldownSec: number;
  adLoading: boolean;
  adNotice: string | null;
  onClose: () => void;
  onStartResonance: () => PendingResonance | null;
  onApplyResonance: (pending: PendingResonance) => string;
  onWatchAdForShards: () => Promise<void>;
}

const DEFAULT_RUNES: [RuneSymbol, RuneSymbol, RuneSymbol] = ['flame', 'crown', 'bolt'];

function formatCooldown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const ResonanceModal: React.FC<ResonanceModalProps> = ({
  open,
  shards,
  maxLevel,
  disabled,
  adShardCooldownSec,
  adLoading,
  adNotice,
  onClose,
  onStartResonance,
  onApplyResonance,
  onWatchAdForShards,
}) => {
  const [ritualActive, setRitualActive] = useState(false);
  const [litCount, setLitCount] = useState(0);
  const [displayRunes, setDisplayRunes] = useState<[RuneSymbol, RuneSymbol, RuneSymbol]>(DEFAULT_RUNES);
  const [lastResult, setLastResult] = useState<{ outcome: ResonanceOutcome; summary: string } | null>(null);
  const [showRates, setShowRates] = useState(false);

  const timersRef = useRef<number[]>([]);
  const pendingRef = useRef<PendingResonance | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (pendingRef.current) {
        onApplyResonance(pendingRef.current);
        pendingRef.current = null;
      }
    };
  }, [onApplyResonance]);

  if (!open) return null;

  const canInvoke = !ritualActive && !disabled && !adLoading && shards >= RESONANCE_COST_SHARDS;
  const baseGoldAlchemy = getResonanceGoldReward(maxLevel);
  const showAdBtn = isRewardedAdAvailable();
  const canWatchShardAd = !ritualActive && !disabled && !adLoading && adShardCooldownSec <= 0;

  const handleInvoke = () => {
    if (!canInvoke) return;
    const pending = onStartResonance();
    if (!pending) return;

    clearTimers();
    pendingRef.current = pending;
    setRitualActive(true);
    setLitCount(0);
    setLastResult(null);
    setDisplayRunes(pending.runes);
    triggerHaptic('light');

    const t1 = window.setTimeout(() => {
      setLitCount(1);
      sound.playRuneLight(0);
      triggerHaptic('light');
    }, 250);

    const t2 = window.setTimeout(() => {
      setLitCount(2);
      sound.playRuneLight(1);
      triggerHaptic('light');
    }, 500);

    const t3 = window.setTimeout(() => {
      setLitCount(3);
      sound.playRuneLight(2);
      const currentPending = pendingRef.current;
      pendingRef.current = null;
      if (currentPending) {
        const summary = onApplyResonance(currentPending);
        const isHigh =
          currentPending.outcome.id === 'mythic_rush' ||
          currentPending.outcome.id === 'forge_rush' ||
          currentPending.outcome.id === 'blessing_pack';
        sound.playResonanceResult(isHigh);
        triggerHaptic('success');
        setLastResult({ outcome: currentPending.outcome, summary });
      }
      setRitualActive(false);
    }, 750);

    timersRef.current = [t1, t2, t3];
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3"
      onClick={() => {
        if (!ritualActive && !adLoading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="대장간 3룬 공명 제단"
        className="w-full max-w-md max-h-[88dvh] flex flex-col rounded-2xl bg-[#11101b] border border-violet-500/45 shadow-[0_0_40px_rgba(139,92,246,0.28)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-violet-500/25 bg-zinc-950/90">
          <div>
            <h2 className="text-sm font-black text-violet-200 tracking-tight">✨ 대장간 3룬 공명 제단</h2>
            <p className="text-[11px] text-zinc-400">검의 파편을 마법진에 바쳐 화로의 축복을 연성합니다</p>
          </div>
          <button
            type="button"
            disabled={ritualActive || adLoading}
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 text-zinc-300 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* Shard Balance Pill */}
          <div className="flex items-center justify-between px-3.5 py-2 rounded-xl bg-fuchsia-950/35 border border-fuchsia-500/35 tabular-nums">
            <span className="text-xs font-semibold text-fuchsia-200">보유 검의 파편</span>
            <span className="text-base font-black text-fuchsia-200">💎 {formatNumber(shards)}</span>
          </div>

          {/* Arcane Magic Circle Altar */}
          <div className="relative py-5 px-3 rounded-2xl bg-gradient-to-b from-[#171329] via-[#121022] to-[#0d0c18] border border-violet-500/35 overflow-hidden flex flex-col items-center">
            <svg
              viewBox="0 0 260 150"
              className={`pointer-events-none absolute inset-0 m-auto w-full h-full opacity-35 ${ritualActive ? 'animate-pulse' : ''}`}
            >
              <circle
                cx="130"
                cy="75"
                r="66"
                fill="none"
                stroke="#a78bfa"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
              <circle cx="130" cy="75" r="52" fill="none" stroke="#f59e0b" strokeWidth="0.8" opacity="0.65" />
              <polygon
                points="130,14 188,112 72,112"
                fill="none"
                stroke="#818cf8"
                strokeWidth="0.9"
                opacity="0.5"
              />
            </svg>

            <div className="relative z-10 grid grid-cols-3 gap-3 w-full max-w-[276px]">
              {displayRunes.map((runeKey, idx) => {
                const isLit = ritualActive ? litCount > idx : lastResult !== null;
                const info = RUNE_ICONS[runeKey];
                return (
                  <div
                    key={idx}
                    className={`aspect-square rounded-2xl border-2 flex flex-col items-center justify-center transition-all duration-200 ${
                      isLit
                        ? 'bg-zinc-900/90 animate-rune-ignite'
                        : 'bg-zinc-950/80 border-zinc-800/90 opacity-55'
                    }`}
                    style={
                      isLit
                        ? {
                            borderColor: info.color,
                            boxShadow: `0 0 20px ${info.color}55, inset 0 0 14px ${info.color}25`,
                          }
                        : undefined
                    }
                  >
                    <span className="text-3xl sm:text-4xl leading-none">
                      {isLit ? info.glyph : '✦'}
                    </span>
                    <span
                      className="mt-1.5 text-[10px] font-extrabold"
                      style={{ color: isLit ? info.color : '#71717a' }}
                    >
                      {isLit ? info.name : `제${idx + 1}룬`}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="relative z-10 mt-3.5 min-h-[44px] flex flex-col items-center justify-center text-center">
              {ritualActive ? (
                <div className="text-xs font-extrabold text-violet-200 animate-pulse">
                  마법진에 룬이 차례로 공명하고 있습니다... ({litCount}/3)
                </div>
              ) : lastResult ? (
                <div
                  className="px-3.5 py-2 rounded-xl border text-center"
                  style={{
                    backgroundColor: `${lastResult.outcome.color}1c`,
                    borderColor: `${lastResult.outcome.color}88`,
                  }}
                >
                  <div
                    className="text-sm font-black tracking-tight"
                    style={{ color: lastResult.outcome.color }}
                  >
                    {lastResult.outcome.title}
                  </div>
                  <div className="text-xs font-bold text-zinc-100 mt-0.5 tabular-nums">
                    {lastResult.summary}
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-zinc-400">
                  파편 {RESONANCE_COST_SHARDS}개로 3개의 고대 룬을 점등합니다 (황금 연성 기준 {formatNumber(baseGoldAlchemy)}G)
                </div>
              )}
            </div>
          </div>

          {/* Primary Invoke Button */}
          <button
            type="button"
            disabled={!canInvoke}
            onClick={handleInvoke}
            className={`w-full py-3 rounded-xl font-black text-sm transition-all tabular-nums cursor-pointer ${
              canInvoke
                ? 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-500 hover:brightness-110 text-white shadow-[0_0_22px_rgba(168,85,247,0.45)] active:scale-[0.98]'
                : 'bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed'
            }`}
          >
            {ritualActive
              ? '룬 공명 진행 중...'
              : shards < RESONANCE_COST_SHARDS
                ? `파편 부족 (${formatNumber(shards)} / ${RESONANCE_COST_SHARDS})`
                : `✨ 3룬 공명 실행 (파편 ${RESONANCE_COST_SHARDS})`}
          </button>

          {/* Optional Rewarded Ad #1: +20 Shards (5-min cooldown) */}
          {showAdBtn && (
            <button
              type="button"
              disabled={!canWatchShardAd}
              onClick={() => void onWatchAdForShards()}
              className={`w-full py-2.5 px-3 rounded-xl border text-xs font-extrabold transition-all tabular-nums flex items-center justify-center gap-1.5 cursor-pointer ${
                canWatchShardAd
                  ? 'bg-fuchsia-950/60 hover:bg-fuchsia-900/70 border-fuchsia-400/60 text-fuchsia-100 active:scale-[0.98]'
                  : 'bg-zinc-900/70 border-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              {adLoading ? (
                <span>🎬 광고 불러오는 중...</span>
              ) : adShardCooldownSec > 0 ? (
                <span>🎬 광고 파편 대기 ({formatCooldown(adShardCooldownSec)})</span>
              ) : (
                <span>
                  🎬 광고 보고 파편 +{RESONANCE_COST_SHARDS} 받기
                  {AD_CONFIG.testMode ? ' (테스트)' : ''}
                </span>
              )}
            </button>
          )}

          {adNotice && (
            <div className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-center text-[11px] font-semibold text-amber-200">
              {adNotice}
            </div>
          )}

          {/* Collapsible Transparent Probability Table */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowRates((v) => !v)}
              className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-bold text-zinc-300 hover:bg-zinc-900/70 cursor-pointer"
            >
              <span>📜 3룬 공명 확률표 (합계 100%)</span>
              <span className="text-zinc-500">{showRates ? '접기 ▲' : '펼치기 ▼'}</span>
            </button>

            {showRates && (
              <div className="px-3 pb-2.5 pt-1 border-t border-zinc-800/80 space-y-1.5">
                {RESONANCE_TABLE.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-zinc-900 last:border-b-0"
                  >
                    <div className="min-w-0">
                      <span className="font-extrabold" style={{ color: item.color }}>
                        {item.title}
                      </span>
                      <span className="text-zinc-400 ml-1.5">{item.desc}</span>
                    </div>
                    <span className="shrink-0 font-black tabular-nums text-zinc-200">
                      {item.probability}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
