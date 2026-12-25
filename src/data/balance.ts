export interface EnhanceRates {
  success: number;
  keep: number;
  downgrade: number;
  destroy: number;
  pityGain: number;
}

export interface SwordVisualTier {
  id: number;
  minLevel: number;
  name: string;
  color: string;
}

export type HiddenVariant = 'none' | 'flame' | 'abyss' | 'celestial';

export type SwordPrefix =
  | 'none'
  | 'sharp'
  | 'greedy'
  | 'sturdy'
  | 'lucky'
  | 'frugal'
  | 'alchemist'
  | 'mythic';

export type RushTier = 'none' | 'flame' | 'mythic';

export type EnhanceDramaType =
  | 'normal'
  | 'omen_gold'
  | 'omen_rainbow'
  | 'fake_revive';

export interface SwordItem {
  id: string;
  level: number;
  variant: HiddenVariant;
  prefix: SwordPrefix;
  pity: number;
  locked: boolean;           // 실수 판매·강화 방지 잠금
  purchasedAtLevel: number;  // 상점 구매 시 레벨 (레벨+1 달성 시 0으로 해제, 되팔기 어뷰징 방지)
}

export interface PrefixData {
  label: string;
  desc: string;
  color: string;
  weight: number;
  sellMult: number;
  costMult: number;
  shardMult: number;
  successBonus: number;   // %p
  destroyReduce: number;  // %p
}

export type RuneSymbol = 'crown' | 'flame' | 'bolt' | 'gem' | 'anvil';

export type ResonanceOutcomeId =
  | 'mythic_rush'
  | 'forge_rush'
  | 'blessing_pack'
  | 'gold_alchemy'
  | 'minor_resonance'
  | 'ember_charge';

export interface ResonanceOutcome {
  id: ResonanceOutcomeId;
  title: string;
  desc: string;
  probability: number; // % (합계 100%)
  color: string;
  fixedRunes?: [RuneSymbol, RuneSymbol, RuneSymbol];
  rushTier?: RushTier;
  rushClicks?: number;
  blessings?: number;
  shields?: number;
  goldMult?: number;
  pityCharge?: number;
}

export interface AchievementStats {
  maxLevel: number;
  totalAttempts: number;
  totalSuccess: number;
  totalBreaks: number;
  totalSells: number;
  totalResonances: number;
  totalRushes: number;
  hiddenFoundCount: number;
}

export interface AchievementData {
  id: string;
  title: string;
  desc: string;
  rewardText: string;
  rewardGold?: number;
  rewardShields?: number;
  rewardShards?: number;
  rewardBlessings?: number;
  check: (s: AchievementStats) => boolean;
}

export const MAX_LEVEL = 100;
export const FREE_ENHANCE_MAX_LEVEL = 5; // 0→1 ~ 4→5강 비용 0G (파산 복구 루프)
export const MAX_INVENTORY_SLOTS = 3;
export const GREAT_SUCCESS_CHANCE = 1.5; // 1.5% 확률로 +2강 (98강 이하)
export const SHIELD_GOLD_MULTIPLIER = 2.5;
export const RESONANCE_COST_SHARDS = 20;
export const ACHIEVEMENT_SELL_BONUS_PER_CLEAR = 0.02; // 업적 1개당 영구 판매가 +2%

// 10강 단위 검 상점 라인업
export const SHOP_SWORD_LEVELS = [10, 20, 30, 40, 50, 60, 70, 80, 90] as const;

// 횟수제 대장간 러시 설정 (연출 감상 시 손해 없음)
export const RUSH_CONFIG: Record<
  Exclude<RushTier, 'none'>,
  { name: string; successBonus: number; costMult: number; destroyZero: boolean; color: string }
> = {
  flame: {
    name: '화염의 러시',
    successBonus: 6,
    costMult: 0.7,
    destroyZero: true,
    color: '#fb923c',
  },
  mythic: {
    name: '신화의 각성',
    successBonus: 10,
    costMult: 0.5,
    destroyZero: true,
    color: '#fde047',
  },
};

export const SWORD_TIERS: SwordVisualTier[] = [
  { id: 0,  minLevel: 0,   name: '녹슨 단검',          color: '#9ca3af' },
  { id: 1,  minLevel: 1,   name: '철제 단검',          color: '#d1d5db' },
  { id: 2,  minLevel: 3,   name: '강철 장검',          color: '#93c5fd' },
  { id: 3,  minLevel: 5,   name: '기사의 브로드소드',  color: '#60a5fa' },
  { id: 4,  minLevel: 8,   name: '룬 블레이드',        color: '#34d399' },
  { id: 5,  minLevel: 11,  name: '미스릴 소드',        color: '#2dd4bf' },
  { id: 6,  minLevel: 15,  name: '화염의 대검',        color: '#fb923c' },
  { id: 7,  minLevel: 20,  name: '빙결의 세검',        color: '#38bdf8' },
  { id: 8,  minLevel: 30,  name: '뇌전의 클레이모어',  color: '#facc15' },
  { id: 9,  minLevel: 40,  name: '암흑 기사의 마검',   color: '#a855f7' },
  { id: 10, minLevel: 50,  name: '드래곤 슬레이어',    color: '#ef4444' },
  { id: 11, minLevel: 60,  name: '성검 엑스칼리버',    color: '#fde047' },
  { id: 12, minLevel: 70,  name: '별빛의 천체검',      color: '#818cf8' },
  { id: 13, minLevel: 80,  name: '공허의 차원검',      color: '#e879f9' },
  { id: 14, minLevel: 90,  name: '창세의 신검',        color: '#f43f5e' },
  { id: 15, minLevel: 100, name: '절대자의 영원검',    color: '#ffffff' },
];

export const HIDDEN_VARIANTS: Record<HiddenVariant, { label: string; sellMult: number; aura: string }> = {
  none:      { label: '',      sellMult: 1.0, aura: '' },
  flame:     { label: '[홍련]', sellMult: 1.6, aura: '#ff4500' },
  abyss:     { label: '[심연]', sellMult: 1.6, aura: '#9333ea' },
  celestial: { label: '[성광]', sellMult: 1.6, aura: '#fde047' },
};

// 순수 검강화 특화 접두사 8종 (가중치 합계 = 100)
export const SWORD_PREFIXES: Record<SwordPrefix, PrefixData> = {
  none:      { label: '',        desc: '특수 옵션 없음',                     color: '#9ca3af', weight: 0,  sellMult: 1.0,  costMult: 1.0,  shardMult: 1.0,  successBonus: 0,   destroyReduce: 0 },
  greedy:    { label: '탐욕의',   desc: '판매가 +45%',                       color: '#fbbf24', weight: 20, sellMult: 1.45, costMult: 1.0,  shardMult: 1.0,  successBonus: 0,   destroyReduce: 0 },
  sturdy:    { label: '단단한',   desc: '파괴 확률 -5%p',                    color: '#60a5fa', weight: 18, sellMult: 1.0,  costMult: 1.0,  shardMult: 1.0,  successBonus: 0,   destroyReduce: 5 },
  frugal:    { label: '절약의',   desc: '강화 비용 -20%',                    color: '#2dd4bf', weight: 18, sellMult: 1.0,  costMult: 0.8,  shardMult: 1.0,  successBonus: 0,   destroyReduce: 0 },
  lucky:     { label: '행운의',   desc: '성공 확률 +3%p',                    color: '#34d399', weight: 15, sellMult: 1.0,  costMult: 1.0,  shardMult: 1.0,  successBonus: 3.0, destroyReduce: 0 },
  sharp:     { label: '명품',     desc: '판매가 +25%, 성공 +1.5%p',          color: '#f87171', weight: 13, sellMult: 1.25, costMult: 1.0,  shardMult: 1.0,  successBonus: 1.5, destroyReduce: 0 },
  alchemist: { label: '연금술의', desc: '파편 획득 +60%, 판매가 +15%',       color: '#c084fc', weight: 12, sellMult: 1.15, costMult: 1.0,  shardMult: 1.6,  successBonus: 0,   destroyReduce: 0 },
  mythic:    { label: '초월의',   desc: '판매 +50%, 비용 -15%, 성공 +2.5%p', color: '#f472b6', weight: 4,  sellMult: 1.5,  costMult: 0.85, shardMult: 1.3,  successBonus: 2.5, destroyReduce: 3 },
};

export function rollRandomPrefix(exclude?: SwordPrefix): SwordPrefix {
  const entries = (Object.entries(SWORD_PREFIXES) as [SwordPrefix, PrefixData][])
    .filter(([key, data]) => data.weight > 0 && key !== exclude);
  const total = entries.reduce((sum, [, d]) => sum + d.weight, 0);
  let r = Math.random() * total;
  for (const [key, data] of entries) {
    r -= data.weight;
    if (r <= 0) return key;
  }
  return 'greedy';
}

export function getSwordTier(level: number): SwordVisualTier {
  let current = SWORD_TIERS[0];
  for (const tier of SWORD_TIERS) {
    if (level >= tier.minLevel) current = tier;
  }
  return current;
}

// 강화 비용: 0~4강은 무료(0G), 5강부터 1.22^(L-5) 성장
export function getEnhanceCost(
  level: number,
  rushTier: RushTier = 'none',
  prefix: SwordPrefix = 'none',
  discountLv = 0,
): number {
  if (level < FREE_ENHANCE_MAX_LEVEL) return 0;
  const base = 100 * Math.pow(1.22, level - FREE_ENHANCE_MAX_LEVEL);
  const rushMult = rushTier !== 'none' ? RUSH_CONFIG[rushTier].costMult : 1.0;
  const prefixMult = SWORD_PREFIXES[prefix].costMult;
  const upgradeMult = Math.max(0.5, 1 - discountLv * SHARD_UPGRADES.discount.effectPerLv);
  return Math.max(1, Math.floor(base * rushMult * prefixMult * upgradeMult));
}

// 순수 기본 판매가 (상점 가격 기준)
export function getBaseSellPrice(level: number): number {
  if (level <= 0) return 0;
  return Math.floor(140 * Math.pow(1.275, level));
}

// 10강 단위 검 상점 구매가 (기본 판매가 × 1.45)
export function getShopSwordPrice(targetLevel: number): number {
  return Math.floor(getBaseSellPrice(targetLevel) * 1.45);
}

// 실제 판매가 (상점 구매 직후 미강화 상태에서는 70% 중고 환불로 어뷰징 원천 차단)
export function getSellPrice(
  sword: Pick<SwordItem, 'level' | 'variant' | 'prefix' | 'purchasedAtLevel'>,
  globalSellMult = 1.0,
): number {
  if (sword.level <= 0) return 0;
  const raw = Math.floor(
    getBaseSellPrice(sword.level) *
      HIDDEN_VARIANTS[sword.variant].sellMult *
      SWORD_PREFIXES[sword.prefix].sellMult *
      globalSellMult,
  );
  if (sword.purchasedAtLevel > 0 && sword.level <= sword.purchasedAtLevel) {
    const refundCap = Math.floor(getShopSwordPrice(sword.purchasedAtLevel) * 0.7);
    return Math.min(raw, refundCap);
  }
  return raw;
}

// 접두사 재련 비용 (+5강 이상 가능)
export function getReforgeCost(level: number): number {
  return Math.max(250, Math.floor(getEnhanceCost(Math.max(5, level)) * 1.4));
}

// 파편 획득 수식 (파괴 시 대량 / 10강+ 실패 시 소량 / 10강+ 판매 시 보너스)
export function getBreakShards(level: number, prefix: SwordPrefix = 'none', shardUpgradeLv = 0): number {
  const base = Math.max(5, Math.floor(level * 2.5));
  const mult = SWORD_PREFIXES[prefix].shardMult * (1 + shardUpgradeLv * SHARD_UPGRADES.shard.effectPerLv);
  return Math.floor(base * mult);
}

export function getFailShards(level: number, prefix: SwordPrefix = 'none', shardUpgradeLv = 0): number {
  if (level < 10) return 0;
  const base = Math.max(1, Math.floor(level / 10));
  const mult = SWORD_PREFIXES[prefix].shardMult * (1 + shardUpgradeLv * SHARD_UPGRADES.shard.effectPerLv);
  return Math.max(1, Math.floor(base * mult));
}

export function getSellShards(level: number, prefix: SwordPrefix = 'none', shardUpgradeLv = 0): number {
  if (level < 10) return 0;
  const base = Math.floor(level / 5);
  const mult = SWORD_PREFIXES[prefix].shardMult * (1 + shardUpgradeLv * SHARD_UPGRADES.shard.effectPerLv);
  return Math.max(1, Math.floor(base * mult));
}

// 특수 주문서 상점 (점프권 대신 10강 검 상점이 역할을 대체하므로 축복·방지권 중심으로 압축)
export const SCROLL_ITEMS = {
  blessing: {
    name: '축복의 주문서',
    desc: '다음 강화 성공 시 +1~+3 랜덤 점프 (실패 시 미소모)',
    unlockMaxLevel: 5,
    getCost: (refLevel: number) => Math.max(400, Math.floor(getEnhanceCost(Math.max(5, refLevel)) * 3.5)),
  },
  shield: {
    name: '파괴방지권 묶음 (3장)',
    desc: '파괴 판정 시 검을 보호하고 유지 처리',
    unlockMaxLevel: 15,
    getCost: (refLevel: number) => Math.max(2000, Math.floor(getEnhanceCost(Math.max(15, refLevel)) * 6.5)),
    amount: 3,
  },
};

// 0~99강 확률표 (항상 success + keep + downgrade + destroy = 100.0%)
export function getEnhanceRates(
  level: number,
  bonusSuccessPct = 0,
  prefix: SwordPrefix = 'none',
  rushTier: RushTier = 'none',
): EnhanceRates {
  let success = 0;
  let downgrade = 0;
  let destroy = 0;
  let pityGain = 10;

  if (level < FREE_ENHANCE_MAX_LEVEL) {
    success = 96 - level * 3; // 0→5강: 96% → 84%, 하락/파괴 0%
    pityGain = 35;
  } else if (level <= 10) {
    success = 78 - (level - 5) * 3;
    pityGain = 22;
  } else if (level <= 14) {
    success = 60 - (level - 11) * 3;
    downgrade = 14;
    pityGain = 18;
  } else if (level <= 20) {
    success = 48 - (level - 15) * 2;
    downgrade = 18;
    destroy = 5 + (level - 15) * 2;
    pityGain = 15;
  } else if (level <= 35) {
    success = Math.max(26, 36 - Math.floor((level - 21) * 0.7));
    downgrade = 22;
    destroy = 16 + Math.floor((level - 21) * 0.65);
    pityGain = 12;
  } else if (level <= 50) {
    success = Math.max(17, 26 - Math.floor((level - 36) * 0.6));
    downgrade = 24;
    destroy = 26 + Math.floor((level - 36) * 0.65);
    pityGain = 10;
  } else if (level <= 70) {
    success = Math.max(10, 17 - Math.floor((level - 51) * 0.35));
    downgrade = 25;
    destroy = 36 + Math.floor((level - 51) * 0.35);
    pityGain = 8;
  } else if (level <= 85) {
    success = Math.max(6, 10 - Math.floor((level - 71) * 0.28));
    downgrade = 25;
    destroy = 43 + Math.floor((level - 71) * 0.45);
    pityGain = 7;
  } else if (level <= 95) {
    success = Math.max(3.5, Number((5.8 - (level - 86) * 0.25).toFixed(1)));
    downgrade = 25;
    destroy = 50;
    pityGain = 6;
  } else {
    success = Number((3.2 - (level - 96) * 0.4).toFixed(1));
    downgrade = 28;
    destroy = 55;
    pityGain = 5;
  }

  const pData = SWORD_PREFIXES[prefix];
  const rushBonus = rushTier !== 'none' ? RUSH_CONFIG[rushTier].successBonus : 0;
  const totalSuccessBonus = bonusSuccessPct + pData.successBonus + rushBonus;

  const finalSuccess = Math.min(100, Number((success + totalSuccessBonus).toFixed(1)));
  const effectiveDestroy =
    rushTier !== 'none'
      ? 0
      : Math.max(0, Number((destroy - pData.destroyReduce).toFixed(1)));

  const remAfterSuccess = Math.max(0, Number((100 - finalSuccess).toFixed(1)));
  const finalDowngrade = Math.min(downgrade, remAfterSuccess);
  const remAfterDown = Math.max(0, Number((remAfterSuccess - finalDowngrade).toFixed(1)));
  const finalDestroy = Math.min(effectiveDestroy, remAfterDown);
  const finalKeep = Math.max(0, Number((100 - finalSuccess - finalDowngrade - finalDestroy).toFixed(1)));

  return {
    success: finalSuccess,
    keep: finalKeep,
    downgrade: finalDowngrade,
    destroy: finalDestroy,
    pityGain,
  };
}

// 예고 및 페이크 부활 연출 선택 (실제 확률 판정 이후 시각 연출만 결정)
export function pickDramaType(
  level: number,
  outcome: 'success' | 'great' | 'keep' | 'downgrade' | 'destroy' | 'shielded',
  fastMode: boolean,
  isAuto: boolean,
): EnhanceDramaType {
  if (fastMode || isAuto || level < 12) return 'normal';
  if (outcome === 'great') {
    return Math.random() < 0.55 ? 'fake_revive' : 'omen_rainbow';
  }
  if (outcome === 'success' && level >= 15) {
    const r = Math.random();
    if (r < 0.16) return 'fake_revive';
    if (r < 0.42) return 'omen_gold';
  }
  return 'normal';
}

// 대장간 3룬 공명 (비사행성 판타지 보조 기믹, 확률 합계 = 100%)
export const RUNE_ICONS: Record<RuneSymbol, { glyph: string; name: string; color: string }> = {
  crown: { glyph: '👑', name: '왕관 룬', color: '#fde047' },
  flame: { glyph: '🔥', name: '화염 룬', color: '#fb923c' },
  bolt:  { glyph: '⚡', name: '번개 룬', color: '#38bdf8' },
  gem:   { glyph: '💎', name: '황금 룬', color: '#34d399' },
  anvil: { glyph: '⚒️', name: '모루 룬', color: '#cbd5e1' },
};

export const RESONANCE_TABLE: ResonanceOutcome[] = [
  {
    id: 'mythic_rush',
    title: '신화의 각성',
    desc: '10회 동안 파괴 0%, 성공 +10%p, 강화비 -50%',
    probability: 5,
    color: '#fde047',
    fixedRunes: ['crown', 'crown', 'crown'],
    rushTier: 'mythic',
    rushClicks: 10,
  },
  {
    id: 'forge_rush',
    title: '화염의 러시',
    desc: '7회 동안 파괴 0%, 성공 +6%p, 강화비 -30%',
    probability: 13,
    color: '#fb923c',
    fixedRunes: ['flame', 'flame', 'flame'],
    rushTier: 'flame',
    rushClicks: 7,
  },
  {
    id: 'blessing_pack',
    title: '벼락의 축복',
    desc: '축복 주문서 2장 + 파괴방지권 2장',
    probability: 15,
    color: '#38bdf8',
    fixedRunes: ['bolt', 'bolt', 'bolt'],
    blessings: 2,
    shields: 2,
  },
  {
    id: 'gold_alchemy',
    title: '황금 연성',
    desc: '최고 달성 단계 기준 대량 골드 연성',
    probability: 20,
    color: '#34d399',
    fixedRunes: ['gem', 'gem', 'gem'],
    goldMult: 1.0,
  },
  {
    id: 'minor_resonance',
    title: '이중 공명',
    desc: '파괴방지권 1장 + 보조 연성 골드',
    probability: 32,
    color: '#a78bfa',
    shields: 1,
    goldMult: 0.35,
  },
  {
    id: 'ember_charge',
    title: '잔열 응축',
    desc: '선택 검 장인의 기운 +40% + 소량 골드',
    probability: 15,
    color: '#94a3b8',
    pityCharge: 40,
    goldMult: 0.2,
  },
];

export function getResonanceGoldReward(maxLevel: number): number {
  const refLv = Math.max(10, Math.min(95, maxLevel));
  return Math.floor(getEnhanceCost(refLv) * 14);
}

export function rollResonance(): { outcome: ResonanceOutcome; runes: [RuneSymbol, RuneSymbol, RuneSymbol] } {
  const r = Math.random() * 100;
  let acc = 0;
  let picked = RESONANCE_TABLE[RESONANCE_TABLE.length - 1];
  for (const item of RESONANCE_TABLE) {
    acc += item.probability;
    if (r < acc) {
      picked = item;
      break;
    }
  }

  if (picked.fixedRunes) {
    return { outcome: picked, runes: picked.fixedRunes };
  }

  const all: RuneSymbol[] = ['crown', 'flame', 'bolt', 'gem', 'anvil'];
  if (picked.id === 'minor_resonance') {
    const pair = all[Math.floor(Math.random() * all.length)];
    const others = all.filter((s) => s !== pair);
    const odd = others[Math.floor(Math.random() * others.length)];
    const slots: [RuneSymbol, RuneSymbol, RuneSymbol] = [pair, pair, odd];
    // 위치 랜덤 셔플
    const swapIdx = Math.floor(Math.random() * 3);
    const tmp = slots[2];
    slots[2] = slots[swapIdx];
    slots[swapIdx] = tmp;
    return { outcome: picked, runes: slots };
  }

  // ember_charge: 서로 다른 3개 룬
  const shuffled = [...all].sort(() => Math.random() - 0.5);
  return { outcome: picked, runes: [shuffled[0], shuffled[1], shuffled[2]] };
}

// 순수 검강화용 영구 파편 업그레이드 4종
export const SHARD_UPGRADES = {
  sell: {
    name: '황금의 감정안',
    desc: '모든 검 판매가 +5% (최대 +100%)',
    maxLv: 20,
    cost: (lv: number) => Math.floor(10 * Math.pow(1.28, lv)),
    effectPerLv: 0.05,
  },
  discount: {
    name: '숙련된 풀무질',
    desc: '강화 비용 -1.5% (최대 -30%)',
    maxLv: 20,
    cost: (lv: number) => Math.floor(12 * Math.pow(1.3, lv)),
    effectPerLv: 0.015,
  },
  luck: {
    name: '대장장이의 축복',
    desc: '강화 성공 확률 +0.5%p (최대 +5%p)',
    maxLv: 10,
    cost: (lv: number) => Math.floor(25 * Math.pow(1.55, lv)),
    effectPerLv: 0.5,
  },
  shard: {
    name: '파편 연금술',
    desc: '파편 획득량 +10% (최대 +150%)',
    maxLv: 15,
    cost: (lv: number) => Math.floor(15 * Math.pow(1.3, lv)),
    effectPerLv: 0.1,
  },
};

// 업적 20종 (달성 시 즉시 보상 + 1개당 영구 판매가 +2%)
export const ACHIEVEMENTS: AchievementData[] = [
  { id: 'lv10',   title: '대장장이 입문',   desc: '+10강 달성',           rewardText: '2,500G + 방지권 1',    rewardGold: 2500,      rewardShields: 1, check: (s) => s.maxLevel >= 10 },
  { id: 'lv25',   title: '숙련된 망치질',   desc: '+25강 달성',           rewardText: '80K G + 방지권 2',     rewardGold: 80000,     rewardShields: 2, check: (s) => s.maxLevel >= 25 },
  { id: 'lv50',   title: '드래곤 슬레이어', desc: '+50강 달성',           rewardText: '15M G + 방지권 3',     rewardGold: 15000000,  rewardShields: 3, check: (s) => s.maxLevel >= 50 },
  { id: 'lv75',   title: '성좌에 닿은 검',  desc: '+75강 달성',           rewardText: '2B G + 방지권 5',      rewardGold: 2000000000, rewardShields: 5, check: (s) => s.maxLevel >= 75 },
  { id: 'lv100',  title: '절대자의 대장간', desc: '+100강 달성',          rewardText: '파편 500 + 축복 10',   rewardShards: 500, rewardBlessings: 10, check: (s) => s.maxLevel >= 100 },
  { id: 'att30',  title: '손풀기 끝',       desc: '총 30회 강화 시도',    rewardText: '파편 20',              rewardShards: 20,  check: (s) => s.totalAttempts >= 30 },
  { id: 'att150', title: '불꽃 튀는 모루',  desc: '총 150회 강화 시도',   rewardText: '방지권 2 + 축복 1',    rewardShields: 2,  rewardBlessings: 1, check: (s) => s.totalAttempts >= 150 },
  { id: 'att500', title: '강화 장인',       desc: '총 500회 강화 시도',   rewardText: '방지권 5 + 파편 80',   rewardShields: 5,  rewardShards: 80, check: (s) => s.totalAttempts >= 500 },
  { id: 'brk1',   title: '첫 번째 쇳조각',  desc: '검 파괴 1회 경험',     rewardText: '파편 25 + 방지권 1',   rewardShards: 25,  rewardShields: 1, check: (s) => s.totalBreaks >= 1 },
  { id: 'brk10',  title: '멘탈 강철',       desc: '검 파괴 10회 경험',    rewardText: '파편 100 + 방지권 3',  rewardShards: 100, rewardShields: 3, check: (s) => s.totalBreaks >= 10 },
  { id: 'brk30',  title: '파괴의 미학',     desc: '검 파괴 30회 경험',    rewardText: '파편 300 + 축복 4',    rewardShards: 300, rewardBlessings: 4, check: (s) => s.totalBreaks >= 30 },
  { id: 'sell1',  title: '장사의 시작',     desc: '검 판매 1회',          rewardText: '1,000G',               rewardGold: 1000,    check: (s) => s.totalSells >= 1 },
  { id: 'sell15', title: '무기 상인',       desc: '검 판매 15회',         rewardText: '축복 주문서 2',        rewardBlessings: 2, check: (s) => s.totalSells >= 15 },
  { id: 'sell50', title: '거상',            desc: '검 판매 50회',         rewardText: '방지권 5 + 파편 100',  rewardShields: 5,  rewardShards: 100, check: (s) => s.totalSells >= 50 },
  { id: 'res1',   title: '첫 룬 공명',      desc: '3룬 공명 1회 실행',    rewardText: '파편 20',              rewardShards: 20,  check: (s) => s.totalResonances >= 1 },
  { id: 'res10',  title: '룬의 조율사',     desc: '3룬 공명 10회 실행',   rewardText: '축복 2 + 방지권 2',    rewardBlessings: 2, rewardShields: 2, check: (s) => s.totalResonances >= 10 },
  { id: 'res30',  title: '화로의 대현자',   desc: '3룬 공명 30회 실행',   rewardText: '파편 150 + 축복 4',    rewardShards: 150, rewardBlessings: 4, check: (s) => s.totalResonances >= 30 },
  { id: 'rush1',  title: '불타는 화로',     desc: '러시 모드 1회 발동',   rewardText: '방지권 2',             rewardShields: 2,  check: (s) => s.totalRushes >= 1 },
  { id: 'rush5',  title: '꺼지지 않는 불꽃', desc: '러시 모드 5회 발동',  rewardText: '파편 120 + 축복 3',    rewardShards: 120, rewardBlessings: 3, check: (s) => s.totalRushes >= 5 },
  { id: 'hid1',   title: '숨겨진 광채',     desc: '히든 변이 검 획득',    rewardText: '파편 60 + 축복 2',     rewardShards: 60,  rewardBlessings: 2, check: (s) => s.hiddenFoundCount >= 1 },
];
