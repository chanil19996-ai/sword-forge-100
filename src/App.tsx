import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MAX_LEVEL, SHARD_UPGRADES } from './data/balance';
import { formatNumber } from './engine/storage';
import { useGame } from './hooks/useGame';
import { BossPanel } from './components/BossPanel';
import { ForgeCanvas } from './components/ForgeCanvas';
import { UpgradeModal } from './components/UpgradeModal';

export default function App() {
  const game = useGame();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmHighSell, setConfirmHighSell] = useState(false);

  const { save, rates } = game;
  const isMaxLevel = save.level >= MAX_LEVEL;
  const inBoss = game.bossFight !== null;
  const canEnhance = !isMaxLevel && !game.isForging && !inBoss && save.gold >= game.requiredGoldForEnhance;
  const canSell = save.level > 0 && !game.isForging && !inBoss;

  const hasAffordableUpgrade = (['atk', 'gold', 'luck'] as (keyof typeof SHARD_UPGRADES)[]).some((k) => {
    const lv = save.upgrades[k];
    return lv < SHARD_UPGRADES[k].maxLv && save.shards >= SHARD_UPGRADES[k].cost(lv);
  });

  const handleSellClick = () => {
    if (!canSell) return;
    // Two-tap safeguard when selling +20 or higher / hidden variant swords
    if ((save.level >= 20 || save.variant !== 'none') && !confirmHighSell) {
      setConfirmHighSell(true);
      window.setTimeout(() => setConfirmHighSell(false), 3000);
      return;
    }
    setConfirmHighSell(false);
    game.sellSword();
  };

  return (
    <div className="h-dvh w-full bg-[#07070b] flex justify-center overflow-hidden">
      <div className="w-full max-w-xl h-dvh flex flex-col bg-[#0d0e15] border-x border-zinc-800/70 shadow-2xl overflow-hidden">
        {/* 1. Top Resource & Action Bar */}
        <header className="px-3 py-2 bg-zinc-950 border-b border-zinc-800/90 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-wrap">
            {/* Gold & GPS */}
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm sm:text-base font-black text-amber-300 tabular-nums">
                🪙 {formatNumber(save.gold)}
              </span>
              <span className="text-[10px] sm:text-[11px] font-bold text-emerald-400 tabular-nums">
                +{formatNumber(game.gps)}/s
              </span>
            </div>

            {/* Free Shields & Shards */}
            <div className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums">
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
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="relative px-2.5 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] sm:text-xs font-extrabold text-zinc-100 cursor-pointer active:scale-95"
            >
              도감/업글
              {hasAffordableUpgrade && (
                <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-fuchsia-400 ring-2 ring-zinc-950 animate-pulse" />
              )}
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

        {/* 2. Top Sub-Bar: Boss Time Attack */}
        <BossPanel
          currentLevel={save.level}
          selectedBossId={game.selectedBossId}
          maxUnlockedBossId={game.maxUnlockedBossId}
          clearedBossIds={save.clearedBossIds}
          bossCooldowns={save.bossCooldowns}
          bossFight={game.bossFight}
          nowMs={game.nowMs}
          disabled={game.isForging}
          onSelectBoss={game.setSelectedBossId}
          onStartBoss={game.startBoss}
          onCancelBoss={game.cancelBoss}
        />

        {/* 3. Center Main Forge Stage */}
        <ForgeCanvas
          level={save.level}
          tier={game.tier}
          variant={save.variant}
          totalAttack={game.totalAttack}
          pity={save.pity}
          clickGold={game.clickGold}
          isForging={game.isForging}
          feedback={game.feedback}
          floatingTexts={game.floatingTexts}
          bossFight={game.bossFight}
          onTap={game.tapForge}
        />

        {/* 4. Bottom Enhance Probability Info */}
        <section className="px-3 pt-2.5 pb-2 bg-zinc-950/95 border-t border-zinc-800/90 shrink-0">
          {isMaxLevel ? (
            <div className="py-1.5 text-center text-xs font-extrabold text-amber-300 bg-amber-950/30 border border-amber-500/40 rounded-lg">
              👑 +100강 절대자의 영원검 완성! 최종 보스를 격파하거나 판매해 도감을 완성하세요.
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
                    성공{game.luckBonusPct > 0 ? ` (+${game.luckBonusPct})` : ''}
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
                    game.shieldApplies
                      ? 'bg-cyan-950/45 border-cyan-400/50'
                      : 'bg-rose-950/45 border-rose-500/30'
                  }`}
                >
                  <div className="text-[10px] font-semibold text-rose-300/90">
                    {game.shieldApplies ? '파괴 (방어)' : '파괴'}
                  </div>
                  <div
                    className={`font-black ${
                      game.shieldApplies ? 'text-cyan-300 line-through decoration-cyan-400' : 'text-rose-400'
                    }`}
                  >
                    {rates.destroy}%
                  </div>
                </div>
              </div>

              {/* Proportional Probability Bar */}
              <div className="mt-1.5 h-1.5 w-full rounded-full overflow-hidden flex bg-zinc-900">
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

        {/* 5. Bottom Controls: Shield Toggle + Enhance + Sell */}
        <footer className="px-3 pb-3 pt-1.5 bg-zinc-950 flex flex-col gap-2 shrink-0">
          <div className="flex items-stretch gap-2">
            {/* Shield Toggle */}
            <button
              type="button"
              onClick={game.toggleShield}
              className={`w-[104px] sm:w-[116px] px-2 py-2 rounded-xl border text-left transition-all flex flex-col justify-center cursor-pointer active:scale-95 shrink-0 ${
                save.useShield
                  ? 'bg-cyan-950/75 border-cyan-400 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.25)]'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-extrabold">
                <span>🛡 방지권</span>
                <span
                  className={`px-1 rounded text-[10px] ${
                    save.useShield ? 'bg-cyan-400 text-zinc-950' : 'bg-zinc-800 text-zinc-500'
                  }`}
                >
                  {save.useShield ? 'ON' : 'OFF'}
                </span>
              </div>
              <div className="text-[10px] mt-0.5 truncate opacity-85 tabular-nums">
                {rates.destroy === 0
                  ? '현재 파괴 없음'
                  : save.freeShields > 0
                    ? `무료 ${save.freeShields}개 우선`
                    : `파괴 시 +${formatNumber(game.shieldGoldCost)}G`}
              </div>
            </button>

            {/* Primary Enhance CTA */}
            <button
              type="button"
              disabled={!canEnhance}
              onClick={() => {
                setConfirmHighSell(false);
                game.enhance();
              }}
              className={`flex-1 py-2.5 px-3 rounded-xl font-black transition-all flex flex-col items-center justify-center leading-tight cursor-pointer ${
                canEnhance
                  ? game.isPityReady
                    ? 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-zinc-950 shadow-[0_0_22px_rgba(251,191,36,0.55)] active:scale-[0.97]'
                    : 'bg-gradient-to-b from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-zinc-950 shadow-[0_4px_18px_rgba(245,158,11,0.38)] active:scale-[0.97]'
                  : 'bg-zinc-800/90 text-zinc-500 border border-zinc-700/60 cursor-not-allowed'
              }`}
            >
              <span className="text-sm sm:text-base tracking-tight">
                {isMaxLevel
                  ? 'MAX (+100강)'
                  : game.isForging
                    ? '강화 중...'
                    : game.isPityReady
                      ? '확정 강화하기'
                      : `강화하기 (+${save.level + 1})`}
              </span>
              {!isMaxLevel && (
                <span className="text-[11px] font-extrabold opacity-90 tabular-nums mt-0.5">
                  {game.shieldNeedsGold
                    ? `${formatNumber(game.enhanceCost)}G (방지대기 ${formatNumber(game.requiredGoldForEnhance)}G)`
                    : `${formatNumber(game.enhanceCost)} G`}
                </span>
              )}
            </button>

            {/* Sell Button */}
            <button
              type="button"
              disabled={!canSell}
              onClick={handleSellClick}
              className={`w-[92px] sm:w-[104px] px-2 py-2 rounded-xl border font-extrabold transition-all flex flex-col items-center justify-center leading-tight shrink-0 cursor-pointer ${
                !canSell
                  ? 'bg-zinc-900/70 border-zinc-800/80 text-zinc-600 cursor-not-allowed'
                  : confirmHighSell
                    ? 'bg-rose-600 border-rose-300 text-white animate-pulse active:scale-95'
                    : 'bg-emerald-950/75 hover:bg-emerald-900/80 border-emerald-500/50 text-emerald-200 active:scale-95'
              }`}
            >
              <span className="text-xs">{confirmHighSell ? '판매 확인' : '판매하기'}</span>
              <span className="text-[11px] font-bold tabular-nums mt-0.5 text-amber-300">
                {save.level > 0 ? `+${formatNumber(game.sellPrice)}G` : '-'}
              </span>
            </button>
          </div>
        </footer>
      </div>

      {/* Shard Upgrade & Codex Modal */}
      <UpgradeModal
        open={modalOpen}
        save={save}
        onClose={() => setModalOpen(false)}
        onBuyUpgrade={game.buyShardUpgrade}
        onReset={game.resetProgress}
      />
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
