import React, { useState } from 'react';
import {
  HIDDEN_VARIANTS,
  SHARD_UPGRADES,
  SWORD_TIERS,
  getBaseAttack,
  type HiddenVariant,
} from '../data/balance';
import { formatNumber, type SaveData } from '../engine/storage';
import { SwordGraphic, useAssetAvailability } from './ForgeCanvas';

interface UpgradeModalProps {
  open: boolean;
  save: SaveData;
  onClose: () => void;
  onBuyUpgrade: (key: keyof typeof SHARD_UPGRADES) => void;
  onReset: () => void;
}

const HIDDEN_KEYS: Exclude<HiddenVariant, 'none'>[] = ['flame', 'abyss', 'celestial'];
const HIDDEN_DESC: Record<Exclude<HiddenVariant, 'none'>, { title: string; flavor: string }> = {
  flame: { title: '홍련의 화염 변이', flavor: '불멸의 용광로 불꽃이 깃든 검' },
  abyss: { title: '심연의 공허 변이', flavor: '차원의 균열을 베는 어둠의 검' },
  celestial: { title: '성광의 천상 변이', flavor: '별빛과 신성이 깃든 축복의 검' },
};

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  open,
  save,
  onClose,
  onBuyUpgrade,
  onReset,
}) => {
  const [tab, setTab] = useState<'upgrades' | 'codex'>('upgrades');
  const [confirmReset, setConfirmReset] = useState(false);
  const { hasSprite } = useAssetAvailability();

  if (!open) return null;

  const upgradeKeys: (keyof typeof SHARD_UPGRADES)[] = ['atk', 'gold', 'luck'];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="파편 업그레이드 및 검 도감"
        className="w-full max-w-lg max-h-[86dvh] flex flex-col rounded-2xl bg-[#11121a] border border-zinc-700/80 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-800 bg-zinc-950/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('upgrades')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                tab === 'upgrades'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              파편 업그레이드
            </button>
            <button
              type="button"
              onClick={() => setTab('codex')}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                tab === 'codex'
                  ? 'bg-amber-500 text-zinc-950'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              도감 ({save.discoveredTiers.length}/16 · ★{save.discoveredVariants.length}/3)
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="w-8 h-8 flex items-center justify-center rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {tab === 'upgrades' ? (
            <>
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-fuchsia-950/35 border border-fuchsia-500/35">
                <div>
                  <div className="text-[11px] text-fuchsia-300 font-semibold">보유 검의 파편</div>
                  <div className="text-xs text-zinc-400">검 파괴 시 획득 (레벨 × 2개) · 영구 유지</div>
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

              {/* Player Statistics & Reset */}
              <div className="pt-2 border-t border-zinc-800/90 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-400">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
                  <span>최고 <strong className="text-amber-300">+{save.maxLevel}강</strong></span>
                  <span>강화 <strong className="text-zinc-200">{formatNumber(save.totalEnhances)}</strong></span>
                  <span>파괴 <strong className="text-rose-300">{formatNumber(save.totalBreaks)}</strong></span>
                  <span>판매 <strong className="text-emerald-300">{formatNumber(save.totalSells)}</strong></span>
                </div>

                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="px-2 py-1 rounded bg-zinc-900 hover:bg-rose-950/70 text-zinc-400 hover:text-rose-300 border border-zinc-800 cursor-pointer"
                  >
                    데이터 초기화
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onReset();
                        setConfirmReset(false);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer"
                    >
                      정말 초기화
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="px-2 py-1 rounded bg-zinc-800 text-zinc-300 cursor-pointer"
                    >
                      취소
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* 16 Sword Visual Tiers Codex */}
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
                            sizeClass="w-12 h-12"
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
                          {unlocked ? `ATK ${formatNumber(getBaseAttack(t.minLevel))}` : '미발견'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 3 Hidden Variants Codex */}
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
                        className="p-2.5 rounded-xl border text-center flex flex-col items-center"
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
                          {unlocked ? HIDDEN_DESC[key].flavor : '공격력 +40% · 판매가 +50%'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
