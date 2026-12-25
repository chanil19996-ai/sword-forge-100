import React, { useMemo, useState } from 'react';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_SELL_BONUS_PER_CLEAR,
  HIDDEN_VARIANTS,
  RESONANCE_TABLE,
  SCROLL_ITEMS,
  SHARD_UPGRADES,
  SHOP_SWORD_LEVELS,
  SWORD_PREFIXES,
  SWORD_TIERS,
  getBaseSellPrice,
  getShopSwordPrice,
  getSwordTier,
  type AchievementStats,
  type HiddenVariant,
  type SwordItem,
  type SwordPrefix,
} from '../data/balance';
import { AD_CONFIG, isRewardedAdAvailable } from '../engine/ads';
import { formatNumber, type SaveData } from '../engine/storage';
import { SwordGraphic, useAssetAvailability } from './ForgeCanvas';

export interface PolicyDoc {
  title: string;
  url: string;
}

interface UpgradeModalProps {
  open: boolean;
  save: SaveData;
  selectedSword: SwordItem;
  achievementStats: AchievementStats;
  claimableCount: number;
  disabledActions: boolean;
  adShieldRemainingToday: number;
  adLoading: boolean;
  adNotice: string | null;
  privacyOptionsRequired: boolean;
  onClose: () => void;
  onBuyUpgrade: (key: keyof typeof SHARD_UPGRADES) => void;
  onBuyScroll: (type: 'blessing' | 'shield') => void;
  onBuyShopSword: (targetLevel: number) => void;
  onWatchAdForShields: () => Promise<void>;
  onOpenPrivacyOptions: () => Promise<void>;
  onClaimAchievement: (id: string) => void;
  onClaimAllAchievements: () => void;
  onToggleMute: () => void;
  onToggleFastMode: () => void;
  onOpenPolicy: (doc: PolicyDoc) => void;
  onReset: () => void;
}

type ModalTab = 'shop' | 'upgrades' | 'achievements' | 'codex' | 'settings';

const CONTACT_EMAIL = '[CONTACT_EMAIL]';
const APP_VERSION = 'v3.0.0';

const HIDDEN_KEYS: Exclude<HiddenVariant, 'none'>[] = ['flame', 'abyss', 'celestial'];
const HIDDEN_DESC: Record<Exclude<HiddenVariant, 'none'>, { title: string; flavor: string }> = {
  flame: { title: '홍련의 화염 변이', flavor: '불멸의 용광로 불꽃이 깃든 검' },
  abyss: { title: '심연의 공허 변이', flavor: '차원의 균열을 베는 어둠의 검' },
  celestial: { title: '성광의 천상 변이', flavor: '별빛과 신성이 깃든 축복의 검' },
};

const REFORGE_PREFIX_ENTRIES = (
  Object.entries(SWORD_PREFIXES) as [SwordPrefix, (typeof SWORD_PREFIXES)[SwordPrefix]][]
).filter(([, d]) => d.weight > 0);
const TOTAL_PREFIX_WEIGHT = REFORGE_PREFIX_ENTRIES.reduce((sum, [, d]) => sum + d.weight, 0);

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  open,
  save,
  selectedSword,
  achievementStats,
  claimableCount,
  disabledActions,
  adShieldRemainingToday,
  adLoading,
  adNotice,
  privacyOptionsRequired,
  onClose,
  onBuyUpgrade,
  onBuyScroll,
  onBuyShopSword,
  onWatchAdForShields,
  onOpenPrivacyOptions,
  onClaimAchievement,
  onClaimAllAchievements,
  onToggleMute,
  onToggleFastMode,
  onOpenPolicy,
  onReset,
}) => {
  const [tab, setTab] = useState<ModalTab>('shop');
  const [confirmShopLevel, setConfirmShopLevel] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const { hasSprite } = useAssetAvailability();

  const sortedAchievements = useMemo(() => {
    const claimedSet = new Set(save.claimedAchievements);
    return [...ACHIEVEMENTS].sort((a, b) => {
      const aClaimed = claimedSet.has(a.id);
      const bClaimed = claimedSet.has(b.id);
      const aReady = !aClaimed && a.check(achievementStats);
      const bReady = !bClaimed && b.check(achievementStats);
      if (aReady !== bReady) return aReady ? -1 : 1;
      if (aClaimed !== bClaimed) return aClaimed ? 1 : -1;
      return 0;
    });
  }, [save.claimedAchievements, achievementStats]);

  if (!open) return null;

  const upgradeKeys: (keyof typeof SHARD_UPGRADES)[] = ['sell', 'discount', 'luck', 'shard'];
  const globalAchBonusPct = Math.round(
    save.claimedAchievements.length * ACHIEVEMENT_SELL_BONUS_PER_CLEAR * 100,
  );
  const blessingCost = SCROLL_ITEMS.blessing.getCost(selectedSword.level);
  const shieldPackCost = SCROLL_ITEMS.shield.getCost(selectedSword.level);
  const showAdBtn = isRewardedAdAvailable();
  const canWatchShieldAd = !disabledActions && !adLoading && adShieldRemainingToday > 0;

  const handleShopSwordClick = (targetLevel: number) => {
    if (selectedSword.locked) return;
    if (selectedSword.level >= 1 && confirmShopLevel !== targetLevel) {
      setConfirmShopLevel(targetLevel);
      return;
    }
    setConfirmShopLevel(null);
    onBuyShopSword(targetLevel);
  };

  const handleCopyEmail = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(CONTACT_EMAIL).catch(() => {});
    }
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={() => {
        if (!adLoading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="상점, 파편 업그레이드, 업적, 도감 및 설정"
        className="w-full max-w-lg max-h-[86dvh] flex flex-col rounded-2xl bg-[#11121a] border border-zinc-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header 5 Compact Tabs */}
        <div className="flex items-center justify-between px-2.5 py-2.5 border-b border-zinc-800 bg-zinc-950/90 gap-1">
          <div className="flex items-center gap-1 flex-wrap">
            {(
              [
                ['shop', '상점'],
                ['upgrades', '업글'],
                ['achievements', '업적'],
                ['codex', '도감'],
                ['settings', '설정'],
              ] as [ModalTab, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setConfirmShopLevel(null);
                }}
                className={`relative px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  tab === key
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {label}
                {key === 'achievements' && claimableCount > 0 && (
                  <span className="ml-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] font-black">
                    {claimableCount}
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={adLoading}
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-900 hover:bg-zinc-800 disabled:opacity-35 text-zinc-300 font-bold cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* TAB 1: SCROLL SHOP + OPTIONAL REWARDED AD + 10-LEVEL SWORD SHOP */}
          {tab === 'shop' && (
            <>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-amber-950/30 border border-amber-500/35 tabular-nums">
                <div>
                  <div className="text-xs font-extrabold text-amber-200">대장간 상점</div>
                  <div className="text-[11px] text-zinc-400">
                    선택: 보관 {save.selectedSlot + 1} (+{selectedSword.level}강)
                    {selectedSword.locked && <span className="text-rose-400 ml-1">· 🔒 잠금됨</span>}
                  </div>
                </div>
                <div className="text-sm font-black text-amber-300">🪙 {formatNumber(save.gold)}</div>
              </div>

              {/* Special Scrolls & Optional Rewarded Ad #2 */}
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-zinc-300">특수 주문서 & 무료 지원</h3>

                {/* Optional Rewarded Ad #2: +2 Protection Tickets (max 5/day) */}
                {showAdBtn && (
                  <div className="p-3 rounded-xl bg-cyan-950/35 border border-cyan-500/40 flex items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs sm:text-sm font-extrabold text-cyan-200">
                          🎬 무료 파괴방지권 2장
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200 tabular-nums">
                          오늘 {adShieldRemainingToday}/{AD_CONFIG.shieldDailyLimit}회
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        짧은 광고 시청 후 파괴방지권 2장 즉시 지급 (매일 자정 초기화)
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!canWatchShieldAd}
                      onClick={() => void onWatchAdForShields()}
                      className={`shrink-0 min-w-[92px] px-2.5 py-2 rounded-xl text-xs font-extrabold tabular-nums cursor-pointer ${
                        canWatchShieldAd
                          ? 'bg-gradient-to-b from-cyan-400 to-sky-600 text-zinc-950 active:scale-95'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      {adLoading
                        ? '로딩 중...'
                        : adShieldRemainingToday <= 0
                          ? '오늘 완료'
                          : AD_CONFIG.testMode
                            ? '광고(테스트)'
                            : '광고 보기'}
                    </button>
                  </div>
                )}

                {adNotice && (
                  <div className="px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-center text-[11px] font-semibold text-amber-200">
                    {adNotice}
                  </div>
                )}

                {/* Blessing Scroll */}
                {(() => {
                  const spec = SCROLL_ITEMS.blessing;
                  const unlocked = save.maxLevel >= spec.unlockMaxLevel;
                  const canBuy = unlocked && !disabledActions && save.gold >= blessingCost;
                  return (
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-extrabold text-amber-200">✨ {spec.name}</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 tabular-nums">
                            보유 {save.blessings}장
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{spec.desc}</p>
                        {!unlocked && (
                          <p className="text-[10px] text-rose-400 mt-0.5">최고 +{spec.unlockMaxLevel}강 달성 시 해금</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyScroll('blessing')}
                        className={`shrink-0 min-w-[88px] px-3 py-2 rounded-xl text-xs font-extrabold tabular-nums cursor-pointer ${
                          canBuy
                            ? 'bg-gradient-to-b from-amber-400 to-orange-600 text-zinc-950 active:scale-95'
                            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        {!unlocked ? `+${spec.unlockMaxLevel}강 해금` : `${formatNumber(blessingCost)} G`}
                      </button>
                    </div>
                  );
                })()}

                {/* Shield Bundle (x3) */}
                {(() => {
                  const spec = SCROLL_ITEMS.shield;
                  const unlocked = save.maxLevel >= spec.unlockMaxLevel;
                  const canBuy = unlocked && !disabledActions && save.gold >= shieldPackCost;
                  return (
                    <div className="p-3 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-extrabold text-cyan-200">🛡 {spec.name}</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 tabular-nums">
                            보유 {save.freeShields}장
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{spec.desc}</p>
                        {!unlocked && (
                          <p className="text-[10px] text-rose-400 mt-0.5">최고 +{spec.unlockMaxLevel}강 달성 시 해금</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyScroll('shield')}
                        className={`shrink-0 min-w-[88px] px-3 py-2 rounded-xl text-xs font-extrabold tabular-nums cursor-pointer ${
                          canBuy
                            ? 'bg-gradient-to-b from-cyan-400 to-blue-600 text-zinc-950 active:scale-95'
                            : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        {!unlocked ? `+${spec.unlockMaxLevel}강 해금` : `${formatNumber(shieldPackCost)} G`}
                      </button>
                    </div>
                  );
                })()}
              </div>

              {/* 10-Level Sword Shop */}
              <div className="pt-2 border-t border-zinc-800 space-y-2">
                <div>
                  <h3 className="text-xs font-extrabold text-amber-300">⚔️ 10강 단위 검 상점 (+10 ~ +90)</h3>
                  <p className="text-[10px] text-zinc-400 mt-0.5">
                    구매한 검은 +1강 이상 강화 후 판매 시 제값을 받습니다. (미강화 시 70% 중고 환불)
                  </p>
                </div>

                {selectedSword.locked && (
                  <div className="px-3 py-2 rounded-lg bg-rose-950/40 border border-rose-500/40 text-[11px] text-rose-200 font-semibold">
                    현재 선택된 보관 {save.selectedSlot + 1} 검이 잠금 상태입니다. 잠금 해제 후 구매할 수 있습니다.
                  </div>
                )}

                <div className="space-y-1.5">
                  {SHOP_SWORD_LEVELS.map((targetLv) => {
                    const tierInfo = getSwordTier(targetLv);
                    const price = getShopSwordPrice(targetLv);
                    const unlocked = save.maxLevel >= targetLv;
                    const canBuy =
                      unlocked && !selectedSword.locked && !disabledActions && save.gold >= price;
                    const confirming = confirmShopLevel === targetLv;

                    return (
                      <div
                        key={targetLv}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                          unlocked
                            ? 'bg-zinc-900/90 border-zinc-800'
                            : 'bg-zinc-950/70 border-zinc-800/60 opacity-60'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <SwordGraphic
                            tier={tierInfo}
                            hasSprite={hasSprite}
                            sizeClass="w-9 h-9"
                            idPrefix="shop"
                            locked={!unlocked}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-xs font-black tabular-nums"
                                style={{ color: unlocked ? tierInfo.color : '#71717a' }}
                              >
                                +{targetLv}강
                              </span>
                              <span className="text-xs font-bold text-zinc-100 truncate">
                                {tierInfo.name}
                              </span>
                            </div>
                            <div className="text-[10px] text-zinc-400 tabular-nums">
                              {confirming ? (
                                <span className="text-amber-300 font-bold">
                                  현재 +{selectedSword.level}강 검이 교체됩니다
                                </span>
                              ) : (
                                `기본 판매가 ${formatNumber(getBaseSellPrice(targetLv))}G`
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {confirming && (
                            <button
                              type="button"
                              onClick={() => setConfirmShopLevel(null)}
                              className="px-2 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-[11px] font-bold cursor-pointer"
                            >
                              취소
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!canBuy}
                            onClick={() => handleShopSwordClick(targetLv)}
                            className={`min-w-[84px] px-2.5 py-1.5 rounded-lg text-xs font-extrabold tabular-nums cursor-pointer ${
                              confirming
                                ? 'bg-rose-600 hover:bg-rose-500 text-white animate-pulse'
                                : canBuy
                                  ? 'bg-amber-500 hover:bg-amber-400 text-zinc-950 active:scale-95'
                                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                            }`}
                          >
                            {!unlocked
                              ? `+${targetLv}강 해금`
                              : confirming
                                ? '교체 구매'
                                : `${formatNumber(price)} G`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: 4 SHARD UPGRADES */}
          {tab === 'upgrades' && (
            <>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-fuchsia-950/35 border border-fuchsia-500/35">
                <div>
                  <div className="text-[11px] text-fuchsia-300 font-semibold">보유 검의 파편</div>
                  <div className="text-xs text-zinc-400">파괴·10강+ 실패/판매로 획득 · 영구 유지</div>
                </div>
                <div className="text-lg font-black text-fuchsia-200 tabular-nums">
                  💎 {formatNumber(save.shards)}
                </div>
              </div>

              <div className="space-y-2.5">
                {upgradeKeys.map((key) => {
                  const spec = SHARD_UPGRADES[key];
                  const lv = save.upgrades[key];
                  const isMax = lv >= spec.maxLv;
                  const cost = spec.cost(lv);
                  const canAfford = !isMax && save.shards >= cost;
                  const currentEffect =
                    key === 'luck'
                      ? `+${(lv * spec.effectPerLv).toFixed(1)}%p`
                      : key === 'discount'
                        ? `-${(lv * spec.effectPerLv * 100).toFixed(1)}%`
                        : `+${Math.round(lv * spec.effectPerLv * 100)}%`;

                  return (
                    <div
                      key={key}
                      className="p-3 rounded-xl bg-zinc-900/85 border border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold text-zinc-100">{spec.name}</span>
                          <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-amber-300 tabular-nums">
                            Lv.{lv}/{spec.maxLv}
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-0.5">{spec.desc}</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-fuchsia-500 to-amber-400"
                              style={{ width: `${(lv / spec.maxLv) * 100}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-bold text-emerald-300 tabular-nums">
                            현재 {currentEffect}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => onBuyUpgrade(key)}
                        className={`shrink-0 min-w-[82px] px-3 py-2 rounded-xl text-xs font-extrabold tabular-nums transition-all cursor-pointer ${
                          isMax
                            ? 'bg-zinc-800 text-emerald-400 cursor-default'
                            : canAfford
                              ? 'bg-gradient-to-b from-fuchsia-500 to-purple-700 hover:from-fuchsia-400 hover:to-purple-600 text-white active:scale-95'
                              : 'bg-zinc-800/80 text-zinc-500 cursor-not-allowed'
                        }`}
                      >
                        {isMax ? 'MAX' : `💎 ${formatNumber(cost)}`}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-zinc-800/90 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 tabular-nums">
                <span>최고 <strong className="text-amber-300">+{save.maxLevel}강</strong></span>
                <span>시도 <strong className="text-zinc-200">{formatNumber(save.totalAttempts)}</strong></span>
                <span>파괴 <strong className="text-rose-300">{formatNumber(save.totalBreaks)}</strong></span>
                <span>판매 <strong className="text-emerald-300">{formatNumber(save.totalSells)}</strong></span>
                <span>공명 <strong className="text-violet-300">{formatNumber(save.totalResonances)}</strong></span>
                <span>러시 <strong className="text-orange-300">{formatNumber(save.totalRushes)}</strong></span>
              </div>
            </>
          )}

          {/* TAB 3: 20 ACHIEVEMENTS */}
          {tab === 'achievements' && (
            <>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-emerald-950/35 border border-emerald-500/35 gap-2">
                <div>
                  <div className="text-xs font-extrabold text-emerald-200 tabular-nums">
                    🏆 업적 달성 {save.claimedAchievements.length} / {ACHIEVEMENTS.length}
                  </div>
                  <div className="text-[11px] text-emerald-300/90 font-semibold tabular-nums">
                    영구 판매가 보너스: +{globalAchBonusPct}% (업적당 +2%)
                  </div>
                </div>
                {claimableCount >= 2 && (
                  <button
                    type="button"
                    onClick={onClaimAllAchievements}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-black cursor-pointer active:scale-95"
                  >
                    모두 받기 ({claimableCount})
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {sortedAchievements.map((ach) => {
                  const claimed = save.claimedAchievements.includes(ach.id);
                  const ready = !claimed && ach.check(achievementStats);
                  return (
                    <div
                      key={ach.id}
                      className={`p-2.5 rounded-xl border flex items-center justify-between gap-2.5 ${
                        ready
                          ? 'bg-emerald-950/35 border-emerald-400/70'
                          : claimed
                            ? 'bg-zinc-950/60 border-zinc-800/60 opacity-65'
                            : 'bg-zinc-900/80 border-zinc-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-extrabold text-zinc-100">{ach.title}</span>
                          <span className="text-[10px] text-zinc-400">· {ach.desc}</span>
                        </div>
                        <div className="text-[11px] text-amber-300/90 font-semibold mt-0.5">
                          보상: {ach.rewardText} (판매가 +2%)
                        </div>
                      </div>

                      {claimed ? (
                        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-zinc-800 text-emerald-400 text-[11px] font-bold">
                          완료
                        </span>
                      ) : ready ? (
                        <button
                          type="button"
                          onClick={() => onClaimAchievement(ach.id)}
                          className="shrink-0 px-3 py-1.5 rounded-lg bg-gradient-to-b from-emerald-400 to-emerald-600 text-zinc-950 text-xs font-black shadow cursor-pointer active:scale-95"
                        >
                          보상 받기
                        </button>
                      ) : (
                        <span className="shrink-0 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-500 text-[11px] font-semibold">
                          미달성
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 4: CODEX & TRANSPARENT PROBABILITY TABLES */}
          {tab === 'codex' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-extrabold text-zinc-200">16단계 검 도감</h3>
                  <span className="text-[11px] text-zinc-400 tabular-nums">
                    {save.discoveredTiers.length} / {SWORD_TIERS.length} 수집
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {SWORD_TIERS.map((t) => {
                    const unlocked = save.discoveredTiers.includes(t.id);
                    return (
                      <div
                        key={t.id}
                        className={`p-2 rounded-xl border flex flex-col items-center text-center ${
                          unlocked
                            ? 'bg-zinc-900/90 border-zinc-700/80'
                            : 'bg-zinc-950/80 border-zinc-800/70 opacity-65'
                        }`}
                      >
                        <div
                          className="my-0.5"
                          style={unlocked ? { filter: `drop-shadow(0 0 6px ${t.color}88)` } : undefined}
                        >
                          <SwordGraphic
                            tier={t}
                            hasSprite={hasSprite}
                            sizeClass="w-11 h-11"
                            idPrefix="codex"
                            locked={!unlocked}
                          />
                        </div>
                        <div
                          className="text-[10px] font-black tabular-nums"
                          style={{ color: unlocked ? t.color : '#71717a' }}
                        >
                          +{t.minLevel}강
                        </div>
                        <div className="text-[10px] font-semibold text-zinc-200 leading-tight mt-0.5 line-clamp-1">
                          {unlocked ? t.name : '???'}
                        </div>
                        <div className="text-[9px] text-zinc-500 tabular-nums">
                          {unlocked ? `${formatNumber(getBaseSellPrice(t.minLevel))}G` : '미발견'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-extrabold text-amber-300">★ 히든 변이 도감 (3종)</h3>
                  <span className="text-[10px] text-zinc-400">+20 / +50 / +80강 돌파 시 3%</span>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {HIDDEN_KEYS.map((key) => {
                    const info = HIDDEN_VARIANTS[key];
                    const unlocked = save.discoveredVariants.includes(key);
                    return (
                      <div
                        key={key}
                        className="p-2 rounded-xl border text-center flex flex-col items-center"
                        style={{
                          backgroundColor: unlocked ? `${info.aura}18` : '#0d0e14',
                          borderColor: unlocked ? `${info.aura}88` : '#27272a',
                        }}
                      >
                        <span
                          className="text-xs font-black px-2 py-0.5 rounded-md mb-1"
                          style={{
                            backgroundColor: unlocked ? `${info.aura}30` : '#18181b',
                            color: unlocked ? '#ffffff' : '#71717a',
                          }}
                        >
                          {info.label}
                        </span>
                        <div className="text-[11px] font-bold text-zinc-100">
                          {unlocked ? HIDDEN_DESC[key].title : '미발견 변이'}
                        </div>
                        <div className="text-[10px] text-zinc-400 mt-0.5 leading-snug">
                          {unlocked ? HIDDEN_DESC[key].flavor : '판매가 +60% · 전용 오라'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-extrabold text-violet-300">⚒ 접두사 재련 확률표 (7종)</h3>
                  <span className="text-[10px] text-zinc-500">현재 옵션 제외 가중 추첨</span>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 space-y-1">
                  {REFORGE_PREFIX_ENTRIES.map(([key, data]) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-2 text-[11px] py-0.5 border-b border-zinc-900 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold" style={{ color: data.color }}>
                          {data.label}
                        </span>
                        <span className="text-zinc-400 ml-1.5">{data.desc}</span>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-zinc-200">
                        {((data.weight / TOTAL_PREFIX_WEIGHT) * 100).toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-zinc-800">
                <div className="flex items-center justify-between mb-1.5">
                  <h3 className="text-xs font-extrabold text-amber-300">✨ 3룬 공명 확률표 (6종)</h3>
                  <span className="text-[10px] text-zinc-500">합계 100%</span>
                </div>
                <div className="rounded-xl border border-zinc-800 bg-zinc-950/80 p-2.5 space-y-1">
                  {RESONANCE_TABLE.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 text-[11px] py-0.5 border-b border-zinc-900 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <span className="font-extrabold" style={{ color: item.color }}>
                          {item.title}
                        </span>
                        <span className="text-zinc-400 ml-1.5">{item.desc}</span>
                      </div>
                      <span className="shrink-0 font-bold tabular-nums text-zinc-200">
                        {item.probability}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* TAB 5: SETTINGS, IN-APP OFFLINE LEGAL POLICIES & DATA MANAGEMENT */}
          {tab === 'settings' && (
            <>
              <div className="p-3.5 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between">
                <div>
                  <div className="text-sm font-black text-amber-300">SWORD FORGE 100</div>
                  <div className="text-[11px] text-zinc-400">
                    오프라인 로컬 저장 · 앱 버전 {APP_VERSION}
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 text-xs font-bold tabular-nums">
                  {APP_VERSION}
                </span>
              </div>

              {/* Quick Gameplay Preferences */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onToggleMute}
                  className="p-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 flex items-center justify-between text-xs font-bold text-zinc-200 cursor-pointer"
                >
                  <span>효과음</span>
                  <span className={save.muted ? 'text-zinc-500' : 'text-emerald-400'}>
                    {save.muted ? '🔇 꺼짐' : '🔊 켜짐'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onToggleFastMode}
                  className="p-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800/90 border border-zinc-800 flex items-center justify-between text-xs font-bold text-zinc-200 cursor-pointer"
                >
                  <span>빠른 연출</span>
                  <span className={save.fastMode ? 'text-amber-300' : 'text-zinc-500'}>
                    {save.fastMode ? '⚡ ON' : 'OFF'}
                  </span>
                </button>
              </div>

              {/* Offline In-App Legal & Support Pages */}
              <div className="space-y-1.5">
                <h3 className="text-xs font-extrabold text-zinc-300">정책 및 고객지원 (오프라인 열람 가능)</h3>
                <button
                  type="button"
                  onClick={() => onOpenPolicy({ title: '개인정보처리방침', url: '/privacy.html' })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-xs font-bold text-zinc-100 cursor-pointer"
                >
                  <span>📄 개인정보처리방침</span>
                  <span className="text-zinc-500">열기 ›</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPolicy({ title: '서비스 이용약관', url: '/terms.html' })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-xs font-bold text-zinc-100 cursor-pointer"
                >
                  <span>📜 서비스 이용약관</span>
                  <span className="text-zinc-500">열기 ›</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPolicy({ title: '고객지원 및 확률 안내', url: '/support.html' })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-xs font-bold text-zinc-100 cursor-pointer"
                >
                  <span>💬 고객지원 · 확률 안내</span>
                  <span className="text-zinc-500">열기 ›</span>
                </button>
                {privacyOptionsRequired && (
                  <button
                    type="button"
                    onClick={() => void onOpenPrivacyOptions()}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-sky-950/45 hover:bg-sky-900/55 border border-sky-500/45 flex items-center justify-between text-xs font-bold text-sky-100 cursor-pointer"
                  >
                    <span>🔒 광고 개인정보 동의 설정</span>
                    <span className="text-sky-300">변경 ›</span>
                  </button>
                )}

                <div className="px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-800 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-bold text-zinc-100">✉️ 문의하기</div>
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="text-[11px] text-sky-400 hover:underline break-all"
                    >
                      {CONTACT_EMAIL}
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold text-zinc-200 cursor-pointer"
                  >
                    {copiedEmail ? '복사됨 ✓' : '주소 복사'}
                  </button>
                </div>
              </div>

              {/* Save Reset */}
              <div className="pt-2 border-t border-zinc-800">
                <div className="p-3 rounded-xl bg-rose-950/20 border border-rose-500/30 flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold text-rose-200">세이브 초기화</div>
                    <div className="text-[10px] text-zinc-400">
                      기기에 저장된 모든 진행 기록을 즉시 영구 삭제합니다.
                    </div>
                  </div>
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="shrink-0 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-rose-950 border border-rose-500/40 text-xs font-bold text-rose-300 cursor-pointer"
                    >
                      초기화
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onReset();
                          setConfirmReset(false);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-black cursor-pointer"
                      >
                        정말 삭제
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="px-2 py-1.5 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-bold cursor-pointer"
                      >
                        취소
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
