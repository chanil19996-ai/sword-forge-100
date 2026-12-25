import { StrictMode, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { MAX_LEVEL, RESONANCE_COST_SHARDS, SHARD_UPGRADES } from './data/balance';
import {
  getPrivacyOptionsRequired,
  initializeAds,
  openPrivacyOptionsForm,
  subscribePrivacyOptionsRequired,
} from './engine/ads';
import { sound } from './engine/sound';
import { formatNumber } from './engine/storage';
import { useGame } from './hooks/useGame';
import { ForgeCanvas } from './components/ForgeCanvas';
import { ResonanceModal } from './components/ResonanceModal';
import { UpgradeModal, type PolicyDoc } from './components/UpgradeModal';

const AUTO_PRESETS = [10, 15, 20, 30, 50] as const;

export default function App() {
  const game = useGame();
  const [modalOpen, setModalOpen] = useState(false);
  const [resonanceOpen, setResonanceOpen] = useState(false);
  const [autoMenuOpen, setAutoMenuOpen] = useState(false);
  const [confirmHighSell, setConfirmHighSell] = useState(false);
  const [policyDoc, setPolicyDoc] = useState<PolicyDoc | null>(null);
  const [exitToast, setExitToast] = useState(false);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(() =>
    getPrivacyOptionsRequired(),
  );

  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;
  const resonanceOpenRef = useRef(resonanceOpen);
  resonanceOpenRef.current = resonanceOpen;
  const autoMenuOpenRef = useRef(autoMenuOpen);
  autoMenuOpenRef.current = autoMenuOpen;
  const policyDocRef = useRef(policyDoc);
  policyDocRef.current = policyDoc;
  const lastBackPressRef = useRef(0);

  // Native lifecycle: StatusBar, SplashScreen, background audio pause/resume, Android hardware back button, AdMob init
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) {
        sound.suspend();
      } else {
        sound.resume();
      }
    };
    const unsubscribePrivacy = subscribePrivacyOptionsRequired(setPrivacyOptionsRequired);
    document.addEventListener('visibilitychange', onVisibility);

    if (!Capacitor.isNativePlatform()) {
      return () => {
        unsubscribePrivacy();
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }

    // Configure dark status bar & hide splash cleanly once mounted
    void StatusBar.setStyle({ style: Style.Dark }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') {
      void StatusBar.setBackgroundColor({ color: '#0b0d14' }).catch(() => {});
    }
    void SplashScreen.hide().catch(() => {});
    void initializeAds();

    let stateHandle: { remove: () => Promise<void> } | null = null;
    let backHandle: { remove: () => Promise<void> } | null = null;

    void CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) {
        sound.resume();
      } else {
        sound.suspend();
      }
    }).then((h) => {
      stateHandle = h;
    });

    void CapApp.addListener('backButton', () => {
      if (policyDocRef.current) {
        setPolicyDoc(null);
        return;
      }
      if (resonanceOpenRef.current) {
        setResonanceOpen(false);
        return;
      }
      if (modalOpenRef.current) {
        setModalOpen(false);
        return;
      }
      if (autoMenuOpenRef.current) {
        setAutoMenuOpen(false);
        return;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        void CapApp.exitApp();
      } else {
        lastBackPressRef.current = now;
        setExitToast(true);
        window.setTimeout(() => setExitToast(false), 2000);
      }
    }).then((h) => {
      backHandle = h;
    });

    return () => {
      unsubscribePrivacy();
      document.removeEventListener('visibilitychange', onVisibility);
      void stateHandle?.remove();
      void backHandle?.remove();
    };
  }, []);

  const { save, selectedSword, rates } = game;
  const isMaxLevel = selectedSword.level >= MAX_LEVEL;
  const isAuto = game.autoTarget !== null;
  const isRush = game.activeRushTier !== 'none';
  const canResonate = save.shards >= RESONANCE_COST_SHARDS;

  const canEnhance =
    !isMaxLevel &&
    !selectedSword.locked &&
    !game.isAnimating &&
    save.gold >= game.requiredGoldForEnhance;
  const canSell = selectedSword.level > 0 && !selectedSword.locked && !game.isAnimating;
  const canReforge =
    selectedSword.level >= 5 &&
    !selectedSword.locked &&
    !game.isAnimating &&
    save.gold >= game.reforgeCost;

  const hasAffordableUpgrade = (
    ['sell', 'discount', 'luck', 'shard'] as (keyof typeof SHARD_UPGRADES)[]
  ).some((k) => {
    const lv = save.upgrades[k];
    return lv < SHARD_UPGRADES[k].maxLv && save.shards >= SHARD_UPGRADES[k].cost(lv);
  });

  const claimableCount = game.claimableAchievements.length;

  const handleSellClick = () => {
    if (!canSell) return;
    if (
      (selectedSword.level >= 20 || selectedSword.variant !== 'none' || selectedSword.prefix === 'mythic') &&
      !confirmHighSell
    ) {
      setConfirmHighSell(true);
      window.setTimeout(() => setConfirmHighSell(false), 3000);
      return;
    }
    setConfirmHighSell(false);
    game.sellSword();
  };

  const handlePickAutoTarget = (target: number) => {
    setAutoMenuOpen(false);
    game.startAutoEnhance(target);
  };

  const plus5Target = Math.min(MAX_LEVEL, selectedSword.level + 5);

  return (
    <div className="tablet-stage-bg h-dvh w-full flex justify-center overflow-hidden">
      <div
        className={`app-shell-frame flex flex-col bg-[#0d0e15] border-x overflow-hidden transition-colors ${
          game.activeRushTier === 'mythic'
            ? 'border-yellow-400/80'
            : game.activeRushTier === 'flame'
              ? 'border-orange-500/80'
              : 'border-zinc-800/70'
        }`}
      >
        {/* 1. Top Resource & Action Bar (Mobile Safe Area Top) */}
        <header className="safe-top px-3 pb-2 bg-zinc-950 border-b border-zinc-800/90 flex items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
            <span className="text-sm sm:text-base font-black text-amber-300 tabular-nums">
              🪙 {formatNumber(save.gold)}
            </span>

            <div className="flex items-center gap-1 text-[10px] sm:text-[11px] font-bold tabular-nums">
              <span
                title="무료 파괴방지권"
                className="px-1.5 py-0.5 rounded-md bg-cyan-950/70 border border-cyan-500/35 text-cyan-200"
              >
                🛡 {save.freeShields}
              </span>
              <span
                title="검의 파편"
                className="px-1.5 py-0.5 rounded-md bg-fuchsia-950/70 border border-fuchsia-500/35 text-fuchsia-200"
              >
                💎 {formatNumber(save.shards)}
              </span>
              <span
                title="축복의 주문서"
                className="px-1.5 py-0.5 rounded-md bg-amber-950/60 border border-amber-500/35 text-amber-200"
              >
                ✨ {save.blessings}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={game.toggleFastMode}
              title="빠른 연출 (예고/부활 생략)"
              className={`px-2 py-1.5 rounded-lg border text-[10px] sm:text-[11px] font-extrabold transition-colors cursor-pointer active:scale-95 ${
                save.fastMode
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              ⚡빠른
            </button>
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="relative px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] sm:text-xs font-extrabold text-zinc-100 cursor-pointer active:scale-95"
            >
              상점/도감
              {claimableCount > 0 ? (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-rose-500 text-white text-[10px] font-black ring-2 ring-zinc-950 animate-pulse">
                  {claimableCount}
                </span>
              ) : hasAffordableUpgrade ? (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-fuchsia-400 ring-2 ring-zinc-950 animate-pulse" />
              ) : null}
            </button>
            <button
              type="button"
              onClick={game.toggleMute}
              aria-label={save.muted ? '음소거 해제' : '음소거'}
              title={save.muted ? '소리 켜기' : '음소거'}
              className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-sm cursor-pointer active:scale-95"
            >
              {save.muted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        {/* 2. Center Main Forge Stage */}
        <ForgeCanvas
          inventory={save.inventory}
          selectedSlot={save.selectedSlot}
          tier={game.tier}
          activeRushTier={game.activeRushTier}
          rushRemaining={save.rushRemaining}
          drama={game.drama}
          feedback={game.feedback}
          floatingTexts={game.floatingTexts}
          onSelectSlot={game.selectSlot}
          onToggleLock={game.toggleLock}
        />

        {/* 3. Live Transparent Probability Table */}
        <section className="px-3 pt-2 pb-1.5 bg-zinc-950/95 border-t border-zinc-800/90 shrink-0">
          {isMaxLevel ? (
            <div className="py-1.5 text-center text-xs font-extrabold text-amber-300 bg-amber-950/30 border border-amber-500/40 rounded-lg">
              👑 +100강 절대자의 영원검 완성! 잠금으로 보호하거나 판매해 전설을 이어가세요.
            </div>
          ) : game.isPityReady ? (
            <div className="py-1.5 text-center text-xs font-extrabold text-amber-200 bg-gradient-to-r from-amber-950/60 via-amber-900/50 to-amber-950/60 border border-amber-400/70 rounded-lg animate-pulse">
              ✨ 장인의 기운 100% — 다음 강화 확정 성공 (성공 100% · 파괴 불가)
            </div>
          ) : (
            <>
              <div className="grid grid-cols-4 gap-1.5 text-center text-[11px] tabular-nums">
                <div className="py-1 px-1 rounded-lg bg-emerald-950/45 border border-emerald-500/30">
                  <div className="text-[10px] text-emerald-400/90 font-semibold">
                    성공{isRush ? ' 🔥' : game.prefixInfo.successBonus > 0 ? ` +${game.prefixInfo.successBonus}` : ''}
                  </div>
                  <div className="font-black text-emerald-300">{rates.success}%</div>
                </div>
                <div className="py-1 px-1 rounded-lg bg-zinc-900 border border-zinc-700/60">
                  <div className="text-[10px] text-zinc-400 font-semibold">유지</div>
                  <div className="font-black text-zinc-200">{rates.keep}%</div>
                </div>
                <div className="py-1 px-1 rounded-lg bg-sky-950/40 border border-sky-500/30">
                  <div className="text-[10px] text-sky-400/90 font-semibold">하락 (-1)</div>
                  <div className="font-black text-sky-300">{rates.downgrade}%</div>
                </div>
                <div
                  className={`py-1 px-1 rounded-lg border ${
                    isRush
                      ? 'bg-amber-950/50 border-amber-400/60'
                      : game.shieldApplies
                        ? 'bg-cyan-950/45 border-cyan-400/50'
                        : 'bg-rose-950/45 border-rose-500/30'
                  }`}
                >
                  <div
                    className={`text-[10px] font-semibold ${
                      isRush ? 'text-amber-300' : 'text-rose-300/90'
                    }`}
                  >
                    {isRush ? '파괴 (러시 보호)' : game.shieldApplies ? '파괴 (방어)' : '파괴'}
                  </div>
                  <div
                    className={`font-black ${
                      isRush
                        ? 'text-amber-200'
                        : game.shieldApplies
                          ? 'text-cyan-300 line-through decoration-cyan-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {rates.destroy}%
                  </div>
                </div>
              </div>

              <div className="mt-1 h-1.5 w-full rounded-full overflow-hidden flex bg-zinc-900">
                <div className="bg-emerald-400" style={{ width: `${rates.success}%` }} />
                <div className="bg-zinc-500" style={{ width: `${rates.keep}%` }} />
                <div className="bg-sky-400" style={{ width: `${rates.downgrade}%` }} />
                <div
                  className={game.shieldApplies ? 'bg-cyan-400/70' : 'bg-rose-500'}
                  style={{ width: `${rates.destroy}%` }}
                />
              </div>
            </>
          )}
        </section>

        {/* 4. Bottom Controls (Mobile Safe Area Bottom) */}
        <footer className="safe-bottom relative px-3 pt-1.5 bg-zinc-950 flex flex-col gap-1.5 shrink-0">
          {autoMenuOpen && (
            <div className="absolute bottom-full right-3 mb-1.5 z-40 p-2.5 rounded-xl bg-zinc-900 border border-zinc-700 shadow-2xl w-64">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-extrabold text-amber-300">목표 자동 강화 선택</span>
                <button
                  type="button"
                  onClick={() => setAutoMenuOpen(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                {AUTO_PRESETS.map((lv) => {
                  const disabledOpt = selectedSword.level >= lv || selectedSword.locked;
                  return (
                    <button
                      key={lv}
                      type="button"
                      disabled={disabledOpt}
                      onClick={() => handlePickAutoTarget(lv)}
                      className="py-1.5 rounded-lg text-xs font-extrabold bg-zinc-800 hover:bg-amber-500 hover:text-zinc-950 text-zinc-100 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      +{lv}강
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={isMaxLevel || selectedSword.locked}
                  onClick={() => handlePickAutoTarget(plus5Target)}
                  className="py-1.5 rounded-lg text-xs font-extrabold bg-amber-500/20 border border-amber-400/50 hover:bg-amber-500 hover:text-zinc-950 text-amber-200 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                >
                  현재+5
                </button>
              </div>
            </div>
          )}

          {/* Row 1: Shield · Blessing · Reforge · 3-Rune Resonance · Auto */}
          <div className="grid grid-cols-5 gap-1 tabular-nums">
            <button
              type="button"
              onClick={game.toggleShield}
              className={`px-1 py-1.5 rounded-lg border text-center transition-all cursor-pointer active:scale-95 ${
                save.useShield
                  ? 'bg-cyan-950/75 border-cyan-400 text-cyan-100'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <div className="text-[10px] font-extrabold leading-tight">🛡 방지</div>
              <div className="text-[9px] opacity-85 truncate">
                {save.useShield
                  ? rates.destroy === 0
                    ? 'ON'
                    : save.freeShields > 0
                      ? `ON(${save.freeShields})`
                      : `+${formatNumber(game.shieldGoldCost)}`
                  : 'OFF'}
              </div>
            </button>

            <button
              type="button"
              disabled={!save.useBlessing && save.blessings <= 0}
              onClick={game.toggleBlessing}
              className={`px-1 py-1.5 rounded-lg border text-center transition-all cursor-pointer active:scale-95 disabled:opacity-45 disabled:cursor-not-allowed ${
                save.useBlessing && save.blessings > 0
                  ? 'bg-amber-950/80 border-amber-400 text-amber-100'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <div className="text-[10px] font-extrabold leading-tight">✨ 축복</div>
              <div className="text-[9px] opacity-85 truncate">
                {save.useBlessing && save.blessings > 0 ? `ON(${save.blessings})` : `${save.blessings}장`}
              </div>
            </button>

            <button
              type="button"
              disabled={!canReforge}
              onClick={game.reforgeSword}
              className={`px-1 py-1.5 rounded-lg border text-center transition-all cursor-pointer active:scale-95 ${
                canReforge
                  ? 'bg-indigo-950/75 hover:bg-indigo-900/80 border-indigo-400/60 text-indigo-100'
                  : 'bg-zinc-900/70 border-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <div className="text-[10px] font-extrabold leading-tight">⚒ 재련</div>
              <div className="text-[9px] opacity-85 truncate">
                {selectedSword.level < 5 ? '+5강+' : `${formatNumber(game.reforgeCost)}G`}
              </div>
            </button>

            <button
              type="button"
              disabled={game.isAnimating}
              onClick={() => {
                setAutoMenuOpen(false);
                game.stopAutoEnhance();
                setResonanceOpen(true);
              }}
              className={`px-1 py-1.5 rounded-lg border text-center transition-all cursor-pointer active:scale-95 ${
                canResonate
                  ? 'bg-violet-950/85 hover:bg-violet-900/90 border-violet-400 text-violet-100 shadow-[0_0_14px_rgba(167,139,250,0.4)]'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="text-[10px] font-extrabold leading-tight">✨ 공명</div>
              <div className="text-[9px] opacity-85 truncate">파편 {RESONANCE_COST_SHARDS}</div>
            </button>

            <button
              type="button"
              disabled={!isAuto && (isMaxLevel || selectedSword.locked)}
              onClick={() => {
                if (isAuto) {
                  game.stopAutoEnhance();
                } else {
                  setAutoMenuOpen((v) => !v);
                }
              }}
              className={`px-1 py-1.5 rounded-lg border text-center transition-all cursor-pointer active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                isAuto
                  ? 'bg-rose-600 border-rose-300 text-white animate-pulse'
                  : autoMenuOpen
                    ? 'bg-amber-950/70 border-amber-400 text-amber-200'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <div className="text-[10px] font-extrabold leading-tight">
                {isAuto ? '■ 중단' : '⚙ 자동'}
              </div>
              <div className="text-[9px] opacity-85 truncate">
                {isAuto ? `+${game.autoTarget}` : '목표'}
              </div>
            </button>
          </div>

          {/* Row 2: Large Enhance CTA + Sell Button */}
          <div className="flex items-stretch gap-2">
            <button
              type="button"
              disabled={!canEnhance && !isAuto}
              onClick={() => {
                setConfirmHighSell(false);
                if (isAuto) {
                  game.stopAutoEnhance();
                } else {
                  game.enhance();
                }
              }}
              className={`flex-1 py-2.5 px-3 rounded-xl font-black transition-all flex flex-col items-center justify-center leading-tight cursor-pointer ${
                isAuto
                  ? 'bg-gradient-to-b from-orange-500 to-rose-600 text-white shadow-[0_0_20px_rgba(244,63,94,0.45)] active:scale-[0.98]'
                  : canEnhance
                    ? game.activeRushTier === 'mythic'
                      ? 'bg-gradient-to-b from-yellow-200 via-amber-300 to-amber-500 text-zinc-950 shadow-[0_0_26px_rgba(250,204,21,0.65)] active:scale-[0.97]'
                      : game.activeRushTier === 'flame'
                        ? 'bg-gradient-to-b from-amber-300 via-orange-400 to-rose-500 text-zinc-950 shadow-[0_0_24px_rgba(249,115,22,0.6)] active:scale-[0.97]'
                        : game.isFreeEnhance
                          ? 'bg-gradient-to-b from-emerald-400 to-teal-600 hover:from-emerald-300 hover:to-teal-500 text-zinc-950 shadow-[0_4px_18px_rgba(16,185,129,0.4)] active:scale-[0.97]'
                          : game.isPityReady
                            ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-zinc-950 shadow-[0_0_22px_rgba(251,191,36,0.55)] active:scale-[0.97]'
                            : 'bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-zinc-950 shadow-[0_4px_18px_rgba(245,158,11,0.38)] active:scale-[0.97]'
                    : 'bg-zinc-800/90 text-zinc-500 border border-zinc-700/60 cursor-not-allowed'
              }`}
            >
              <span className="text-sm sm:text-base tracking-tight">
                {selectedSword.locked
                  ? '🔒 잠금됨 (해제 후 강화)'
                  : isMaxLevel
                    ? 'MAX (+100강)'
                    : isAuto
                      ? `자동 강화 중 (+${selectedSword.level} → +${game.autoTarget})`
                      : game.isAnimating
                        ? '담금질 중...'
                        : game.isFreeEnhance
                          ? `무료 강화 (+${selectedSword.level + 1})`
                          : game.isPityReady
                            ? '확정 강화하기'
                            : `강화하기 (+${selectedSword.level + 1})`}
              </span>
              {!isMaxLevel && !selectedSword.locked && (
                <span className="text-[11px] font-extrabold opacity-90 tabular-nums mt-0.5 flex items-center gap-1.5">
                  {game.isFreeEnhance ? (
                    <span>0G (0~5강 무료)</span>
                  ) : (
                    <>
                      {isRush && game.baseEnhanceCost > game.enhanceCost && (
                        <span className="line-through opacity-60">{formatNumber(game.baseEnhanceCost)}G</span>
                      )}
                      <span>
                        {game.shieldNeedsGold
                          ? `${formatNumber(game.enhanceCost)}G (방지대기 ${formatNumber(game.requiredGoldForEnhance)}G)`
                          : `${formatNumber(game.enhanceCost)} G`}
                      </span>
                    </>
                  )}
                </span>
              )}
            </button>

            <button
              type="button"
              disabled={!canSell}
              onClick={handleSellClick}
              className={`w-[96px] sm:w-[108px] px-2 py-2 rounded-xl border font-extrabold transition-all flex flex-col items-center justify-center leading-tight shrink-0 cursor-pointer ${
                !canSell
                  ? 'bg-zinc-900/70 border-zinc-800/80 text-zinc-600 cursor-not-allowed'
                  : confirmHighSell
                    ? 'bg-rose-600 border-rose-300 text-white animate-pulse active:scale-95'
                    : 'bg-emerald-950/75 hover:bg-emerald-900/80 border-emerald-500/50 text-emerald-200 active:scale-95'
              }`}
            >
              <span className="text-xs">
                {selectedSword.locked ? '🔒 잠김' : confirmHighSell ? '판매 확인' : '판매하기'}
              </span>
              <span className="text-[11px] font-bold tabular-nums mt-0.5 text-amber-300">
                {selectedSword.level > 0 && !selectedSword.locked ? `+${formatNumber(game.sellPrice)}G` : '-'}
              </span>
            </button>
          </div>
        </footer>
      </div>

      {/* Android Double-Back Exit Toast */}
      {exitToast && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-[70] px-4 py-2 rounded-full bg-zinc-900/95 border border-zinc-700 text-xs font-bold text-zinc-100 shadow-2xl">
          한 번 더 누르면 앱이 종료됩니다
        </div>
      )}

      {/* 3-Rune Resonance Altar Modal */}
      <ResonanceModal
        open={resonanceOpen}
        shards={save.shards}
        maxLevel={save.maxLevel}
        disabled={game.isAnimating}
        adShardCooldownSec={game.adShardCooldownSec}
        adLoading={game.adLoading === 'shards'}
        adNotice={game.adNotice}
        onClose={() => setResonanceOpen(false)}
        onStartResonance={game.startResonance}
        onApplyResonance={game.applyResonanceResult}
        onWatchAdForShards={game.watchAdForShards}
      />

      {/* 5-Tab Modal: Shop · Shard Upgrades · Achievements · Codex & Probabilities · Settings */}
      <UpgradeModal
        open={modalOpen}
        save={save}
        selectedSword={selectedSword}
        achievementStats={game.achievementStats}
        claimableCount={claimableCount}
        disabledActions={game.isAnimating}
        adShieldRemainingToday={game.adShieldRemainingToday}
        adLoading={game.adLoading === 'shields'}
        adNotice={game.adNotice}
        privacyOptionsRequired={privacyOptionsRequired}
        onClose={() => setModalOpen(false)}
        onBuyUpgrade={game.buyShardUpgrade}
        onBuyScroll={game.buyScroll}
        onBuyShopSword={game.buyShopSword}
        onWatchAdForShields={game.watchAdForShields}
        onOpenPrivacyOptions={async () => {
          await openPrivacyOptionsForm();
        }}
        onClaimAchievement={game.claimAchievement}
        onClaimAllAchievements={game.claimAllAchievements}
        onToggleMute={game.toggleMute}
        onToggleFastMode={game.toggleFastMode}
        onOpenPolicy={setPolicyDoc}
        onReset={game.resetProgress}
      />

      {/* In-App Offline Policy Document Modal (never leaves app in Capacitor WebView) */}
      {policyDoc && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-sm p-3"
          onClick={() => setPolicyDoc(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={policyDoc.title}
            className="w-full max-w-lg h-[86dvh] flex flex-col rounded-2xl bg-[#0b0d14] border border-zinc-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-zinc-800 bg-zinc-950">
              <span className="text-xs font-extrabold text-amber-300">{policyDoc.title}</span>
              <button
                type="button"
                onClick={() => setPolicyDoc(null)}
                aria-label="문서 닫기"
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-200 cursor-pointer"
              >
                닫기 ✕
              </button>
            </div>
            <iframe
              src={policyDoc.url}
              title={policyDoc.title}
              className="flex-1 w-full bg-[#0b0d14] border-0"
            />
          </div>
        </div>
      )}
    </div>
  );
}

if (typeof document !== 'undefined') {
  const rootEl = document.getElementById('root');
  if (rootEl && !rootEl.dataset.mounted) {
    rootEl.dataset.mounted = '1';
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  }
}
