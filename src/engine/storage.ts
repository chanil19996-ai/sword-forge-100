import type { HiddenVariant } from '../data/balance';

export interface UpgradeLevels {
  atk: number;
  gold: number;
  luck: number;
}

export interface SaveData {
  gold: number;
  level: number;
  variant: HiddenVariant;
  pity: number;
  freeShields: number;
  shards: number;
  useShield: boolean;
  muted: boolean;
  upgrades: UpgradeLevels;
  clearedBossIds: number[];
  bossCooldowns: Record<number, number>; // bossId -> unlock timestamp (ms)
  discoveredTiers: number[];
  discoveredVariants: Exclude<HiddenVariant, 'none'>[];
  maxLevel: number;
  totalEnhances: number;
  totalBreaks: number;
  totalSells: number;
}

const STORAGE_KEY = 'sword_forge_100_save_v1';

export const INITIAL_SAVE: SaveData = {
  gold: 150,
  level: 0,
  variant: 'none',
  pity: 0,
  freeShields: 1,
  shards: 0,
  useShield: false,
  muted: false,
  upgrades: { atk: 0, gold: 0, luck: 0 },
  clearedBossIds: [],
  bossCooldowns: {},
  discoveredTiers: [0],
  discoveredVariants: [],
  maxLevel: 0,
  totalEnhances: 0,
  totalBreaks: 0,
  totalSells: 0,
};

export function loadSave(): SaveData {
  if (typeof window === 'undefined') return { ...INITIAL_SAVE, upgrades: { ...INITIAL_SAVE.upgrades } };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...INITIAL_SAVE, upgrades: { ...INITIAL_SAVE.upgrades } };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const validVariant: HiddenVariant =
      parsed.variant === 'flame' || parsed.variant === 'abyss' || parsed.variant === 'celestial'
        ? parsed.variant
        : 'none';
    const level = typeof parsed.level === 'number' && Number.isFinite(parsed.level)
      ? Math.max(0, Math.min(100, Math.floor(parsed.level)))
      : 0;
    return {
      gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold) ? Math.max(0, Math.floor(parsed.gold)) : INITIAL_SAVE.gold,
      level,
      variant: validVariant,
      pity: typeof parsed.pity === 'number' && Number.isFinite(parsed.pity) ? Math.max(0, Math.min(100, parsed.pity)) : 0,
      freeShields: typeof parsed.freeShields === 'number' && Number.isFinite(parsed.freeShields) ? Math.max(0, Math.floor(parsed.freeShields)) : INITIAL_SAVE.freeShields,
      shards: typeof parsed.shards === 'number' && Number.isFinite(parsed.shards) ? Math.max(0, Math.floor(parsed.shards)) : 0,
      useShield: Boolean(parsed.useShield),
      muted: Boolean(parsed.muted),
      upgrades: {
        atk: Math.max(0, Math.min(50, Math.floor(parsed.upgrades?.atk ?? 0))),
        gold: Math.max(0, Math.min(50, Math.floor(parsed.upgrades?.gold ?? 0))),
        luck: Math.max(0, Math.min(10, Math.floor(parsed.upgrades?.luck ?? 0))),
      },
      clearedBossIds: Array.isArray(parsed.clearedBossIds)
        ? parsed.clearedBossIds.filter((id): id is number => typeof id === 'number' && id >= 0 && id < 10)
        : [],
      bossCooldowns: parsed.bossCooldowns && typeof parsed.bossCooldowns === 'object' ? parsed.bossCooldowns : {},
      discoveredTiers: Array.isArray(parsed.discoveredTiers) && parsed.discoveredTiers.length > 0
        ? Array.from(new Set([0, ...parsed.discoveredTiers.filter((id): id is number => typeof id === 'number' && id >= 0 && id <= 15)]))
        : [0],
      discoveredVariants: Array.isArray(parsed.discoveredVariants)
        ? parsed.discoveredVariants.filter(
            (v): v is Exclude<HiddenVariant, 'none'> => v === 'flame' || v === 'abyss' || v === 'celestial',
          )
        : [],
      maxLevel: typeof parsed.maxLevel === 'number' ? Math.max(level, Math.min(100, Math.floor(parsed.maxLevel))) : level,
      totalEnhances: typeof parsed.totalEnhances === 'number' ? Math.max(0, Math.floor(parsed.totalEnhances)) : 0,
      totalBreaks: typeof parsed.totalBreaks === 'number' ? Math.max(0, Math.floor(parsed.totalBreaks)) : 0,
      totalSells: typeof parsed.totalSells === 'number' ? Math.max(0, Math.floor(parsed.totalSells)) : 0,
    };
  } catch {
    return { ...INITIAL_SAVE, upgrades: { ...INITIAL_SAVE.upgrades } };
  }
}

export function persistSave(data: SaveData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function clearSave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

const UNITS = [
  { value: 1e15, suffix: 'Q' },
  { value: 1e12, suffix: 'T' },
  { value: 1e9, suffix: 'B' },
  { value: 1e6, suffix: 'M' },
  { value: 1e3, suffix: 'K' },
];

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs < 1000) return `${sign}${Math.floor(abs).toLocaleString('en-US')}`;

  for (const unit of UNITS) {
    if (abs >= unit.value) {
      const scaled = abs / unit.value;
      const decimals = scaled >= 100 ? 1 : 2;
      const formatted = scaled.toFixed(decimals).replace(/\.0+$|(\.\d*[1-9])0+$/, '$1');
      return `${sign}${formatted}${unit.suffix}`;
    }
  }
  return `${sign}${Math.floor(abs)}`;
}
