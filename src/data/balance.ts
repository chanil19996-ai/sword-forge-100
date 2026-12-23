export interface EnhanceRates {
  success: number;   // %
  keep: number;      // %
  downgrade: number; // %
  destroy: number;   // %
  pityGain: number;  // 실패(유지/하락) 시 천장 게이지 증가량 (%)
}

export interface SwordVisualTier {
  id: number;        // 0~15 (4x4 스프라이트 시트 인덱스: row = floor(id/4), col = id%4)
  minLevel: number;
  name: string;
  color: string;     // SVG 폴백 및 오라 기본 색상
}

export interface BossData {
  id: number;
  targetLevel: number;
  name: string;
  hp: number;
  timeLimitSec: number;
  firstClearGold: number;
  repeatGold: number;
  firstClearShields: number;
  repeatShieldChance: number; // 0~1
  unlockBaseGps: number;      // 최초 격파 시 영구 초당 기본 골드
}

export type HiddenVariant = 'none' | 'flame' | 'abyss' | 'celestial';

export const MAX_LEVEL = 100;
export const GREAT_SUCCESS_CHANCE = 1; // 1% 확률로 +2강 (98강 이하)
export const SHIELD_GOLD_MULTIPLIER = 2.5;

// 4x4 나노바나나 스프라이트 시트 1장(16칸)을 0~100강에 매핑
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

export const HIDDEN_VARIANTS: Record<HiddenVariant, { label: string; atkMult: number; sellMult: number; aura: string }> = {
  none:      { label: '',      atkMult: 1.0, sellMult: 1.0, aura: '' },
  flame:     { label: '[홍련]', atkMult: 1.4, sellMult: 1.5, aura: '#ff4500' },
  abyss:     { label: '[심연]', atkMult: 1.4, sellMult: 1.5, aura: '#9333ea' },
  celestial: { label: '[성광]', atkMult: 1.4, sellMult: 1.5, aura: '#fde047' },
};

export function getSwordTier(level: number): SwordVisualTier {
  let current = SWORD_TIERS[0];
  for (const tier of SWORD_TIERS) {
    if (level >= tier.minLevel) current = tier;
  }
  return current;
}

// 공격력 (Lv 0: 10 / Lv 20: 634 / Lv 50: 208K / Lv 75: 30M / Lv 100: 4.33B)
export function getBaseAttack(level: number): number {
  return Math.floor(10 * Math.pow(1.22, level) + level * 5);
}

// 1회 강화 비용 (Lv 0: 50 / Lv 20: 1.9K / Lv 50: 455K / Lv 100: 4.14B)
export function getEnhanceCost(level: number): number {
  return Math.floor(50 * Math.pow(1.20, level));
}

// 판매 가격 (고강일수록 강화비 대비 배율 상승)
export function getSellPrice(level: number, variant: HiddenVariant = 'none'): number {
  if (level <= 0) return 0;
  const base = Math.floor(120 * Math.pow(1.23, level));
  return Math.floor(base * HIDDEN_VARIANTS[variant].sellMult);
}

// 파괴 시 획득하는 검의 파편
export function getBreakShards(level: number): number {
  if (level < 10) return 1;
  return Math.floor(level * 2);
}

// 0~99강 확률 계산 (성공 + 유지 + 하락 + 파괴 = 항상 100%)
export function getEnhanceRates(level: number, bonusSuccessPct = 0): EnhanceRates {
  let success = 0;
  let downgrade = 0;
  let destroy = 0;
  let pityGain = 10;

  if (level <= 5) {
    success = 95 - level * 3;
    pityGain = 25;
  } else if (level <= 10) {
    success = 75 - (level - 6) * 3;
    pityGain = 20;
  } else if (level <= 14) {
    success = 58 - (level - 11) * 3;
    downgrade = 15;
    pityGain = 18;
  } else if (level <= 20) {
    success = 46 - (level - 15) * 2;
    downgrade = 18;
    destroy = 5 + (level - 15) * 2;
    pityGain = 15;
  } else if (level <= 35) {
    success = Math.max(25, 35 - Math.floor((level - 21) * 0.7));
    downgrade = 22;
    destroy = 16 + Math.floor((level - 21) * 0.65);
    pityGain = 12;
  } else if (level <= 50) {
    success = Math.max(16, 25 - Math.floor((level - 36) * 0.6));
    downgrade = 25;
    destroy = 26 + Math.floor((level - 36) * 0.65);
    pityGain = 10;
  } else if (level <= 70) {
    success = Math.max(10, 16 - Math.floor((level - 51) * 0.3));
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

  // 파편 업그레이드 확률 보너스 적용 (유지/파괴에서 차감)
  const finalSuccess = Math.min(100, Number((success + bonusSuccessPct).toFixed(1)));
  const rawKeep = Math.max(0, Number((100 - finalSuccess - downgrade - destroy).toFixed(1)));
  const overflow = Math.max(0, Number((finalSuccess + downgrade + destroy - 100).toFixed(1)));
  const finalDestroy = Math.max(0, Number((destroy - overflow).toFixed(1)));

  return {
    success: finalSuccess,
    keep: rawKeep,
    downgrade,
    destroy: finalDestroy,
    pityGain,
  };
}

// 10강 단위 보스 10종 (15초 타임어택: 권장 레벨 자동공격 30타 기준 HP 설계)
const BOSS_NAMES = [
  '고블린 족장',
  '오크 대장장이',
  '암흑 기사단장',
  '빙결의 골렘',
  '화염룡 이프리트',
  '타락한 성기사',
  '심연의 감시자',
  '성좌의 수호자',
  '차원의 포식자',
  '종말의 신룡 바하무트',
];

export const BOSSES: BossData[] = BOSS_NAMES.map((name, idx) => {
  const targetLevel = (idx + 1) * 10;
  const refAtk = getBaseAttack(targetLevel);
  const refCost = getEnhanceCost(targetLevel);
  return {
    id: idx,
    targetLevel,
    name,
    hp: Math.floor(refAtk * 28),
    timeLimitSec: 15,
    firstClearGold: Math.floor(refCost * 12),
    repeatGold: Math.floor(refCost * 3),
    firstClearShields: 2 + Math.floor(idx / 2),
    repeatShieldChance: 0.35,
    unlockBaseGps: Math.floor(refAtk * 0.6),
  };
});

// 검의 파편 영구 업그레이드 정의
export const SHARD_UPGRADES = {
  atk: {
    name: '예리한 벼림',
    desc: '모든 검 공격력 +15% (중첩)',
    maxLv: 50,
    cost: (lv: number) => Math.floor(5 * Math.pow(1.25, lv)),
    effectPerLv: 0.15,
  },
  gold: {
    name: '상인의 안목',
    desc: '사냥·판매 골드 +12% (중첩)',
    maxLv: 50,
    cost: (lv: number) => Math.floor(5 * Math.pow(1.25, lv)),
    effectPerLv: 0.12,
  },
  luck: {
    name: '대장장이의 축복',
    desc: '강화 성공 확률 +0.5%p (최대 +5%p)',
    maxLv: 10,
    cost: (lv: number) => Math.floor(20 * Math.pow(1.6, lv)),
    effectPerLv: 0.5,
  },
};
