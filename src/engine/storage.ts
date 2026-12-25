import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import {
  MAX_INVENTORY_SLOTS,
  MAX_LEVEL,
  SHARD_UPGRADES,
  SWORD_PREFIXES,
  type HiddenVariant,
  type RushTier,
  type SwordItem,
  type SwordPrefix,
} from '../data/balance';

export interface UpgradeLevels {
  sell: number;
  discount: number;
  luck: number;
  shard: number;
}

export interface SaveData {
  gold: number;
  inventory: SwordItem[];
  selectedSlot: number;
  freeShields: number;
  shards: number;
  blessings: number;
  useShield: boolean;
  useBlessing: boolean;
  muted: boolean;
  fastMode: boolean;
  rushTier: RushTier;
  rushRemaining: number;
  upgrades: UpgradeLevels;
  discoveredTiers: number[];
  discoveredVariants: Exclude<HiddenVariant, 'none'>[];
  claimedAchievements: string[];
  maxLevel: number;
  totalAttempts: number;
  totalSuccess: number;
  totalBreaks: number;
  totalSells: number;
  totalResonances: number;
  totalRushes: number;
  // Optional rewarded-ad limits
  adShardNextAt: number;
  adShieldDate: string;
  adShieldCount: number;
}

const STORAGE_KEY = 'sword_forge_100_save_v1';

export function getLocalDateKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createEmptySword(slotIdx: number): SwordItem {
  return {
    id: `slot-${slotIdx}`,
    level: 0,
    variant: 'none',
    prefix: 'none',
    pity: 0,
    locked: false,
    purchasedAtLevel: 0,
  };
}

export function createInitialSave(): SaveData {
  return {
    gold: 0,
    inventory: Array.from({ length: MAX_INVENTORY_SLOTS }, (_, i) => createEmptySword(i)),
    selectedSlot: 0,
    freeShields: 1,
    shards: 0,
    blessings: 0,
    useShield: false,
    useBlessing: false,
    muted: false,
    fastMode: false,
    rushTier: 'none',
    rushRemaining: 0,
    upgrades: { sell: 0, discount: 0, luck: 0, shard: 0 },
    discoveredTiers: [0],
    discoveredVariants: [],
    claimedAchievements: [],
    maxLevel: 0,
    totalAttempts: 0,
    totalSuccess: 0,
    totalBreaks: 0,
    totalSells: 0,
    totalResonances: 0,
    totalRushes: 0,
    adShardNextAt: 0,
    adShieldDate: '',
    adShieldCount: 0,
  };
}

function sanitizeVariant(v: unknown): HiddenVariant {
  return v === 'flame' || v === 'abyss' || v === 'celestial' ? v : 'none';
}

function sanitizePrefix(p: unknown): SwordPrefix {
  if (p === 'slayer' || p === 'golden') return 'greedy';
  return typeof p === 'string' && p in SWORD_PREFIXES ? (p as SwordPrefix) : 'none';
}

function sanitizeRushTier(t: unknown): RushTier {
  return t === 'flame' || t === 'mythic' ? t : 'none';
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

function sanitizeSword(raw: Partial<SwordItem> | undefined, idx: number): SwordItem {
  const level = clampInt(raw?.level, 0, MAX_LEVEL, 0);
  const pity =
    typeof raw?.pity === 'number' && Number.isFinite(raw.pity)
      ? Math.max(0, Math.min(100, raw.pity))
      : 0;
  const purchasedAtLevel = clampInt(raw?.purchasedAtLevel, 0, MAX_LEVEL, 0);
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : `slot-${idx}`,
    level,
    variant: sanitizeVariant(raw?.variant),
    prefix: sanitizePrefix(raw?.prefix),
    pity,
    locked: Boolean(raw?.locked),
    purchasedAtLevel: level > purchasedAtLevel ? 0 : purchasedAtLevel,
  };
}

type LegacySaveFields = {
  level?: number;
  variant?: HiddenVariant;
  pity?: number;
  totalEnhances?: number;
  upgrades?: {
    atk?: number;
    gold?: number;
    luck?: number;
    sell?: number;
    discount?: number;
    shard?: number;
  };
};

export function parseSaveJson(raw: string): SaveData {
  const fallback = createInitialSave();
  const parsed = JSON.parse(raw) as Partial<SaveData> & LegacySaveFields;

  let inventory: SwordItem[];
  if (Array.isArray(parsed.inventory) && parsed.inventory.length > 0) {
    inventory = Array.from({ length: MAX_INVENTORY_SLOTS }, (_, i) =>
      sanitizeSword(parsed.inventory?.[i], i),
    );
  } else {
    inventory = Array.from({ length: MAX_INVENTORY_SLOTS }, (_, i) =>
      i === 0
        ? sanitizeSword(
            {
              id: 'slot-0',
              level: parsed.level ?? 0,
              variant: parsed.variant ?? 'none',
              prefix: 'none',
              pity: parsed.pity ?? 0,
              locked: false,
              purchasedAtLevel: 0,
            },
            0,
          )
        : createEmptySword(i),
    );
  }

  const oldUp = parsed.upgrades;
  const hasV3Upgrades =
    oldUp !== undefined &&
    (typeof oldUp.sell === 'number' ||
      typeof oldUp.discount === 'number' ||
      typeof oldUp.shard === 'number');

  const upgrades: UpgradeLevels = hasV3Upgrades
    ? {
        sell: clampInt(oldUp?.sell, 0, SHARD_UPGRADES.sell.maxLv, 0),
        discount: clampInt(oldUp?.discount, 0, SHARD_UPGRADES.discount.maxLv, 0),
        luck: clampInt(oldUp?.luck, 0, SHARD_UPGRADES.luck.maxLv, 0),
        shard: clampInt(oldUp?.shard, 0, SHARD_UPGRADES.shard.maxLv, 0),
      }
    : {
        sell: clampInt(oldUp?.gold, 0, SHARD_UPGRADES.sell.maxLv, 0),
        discount: clampInt(oldUp?.atk, 0, SHARD_UPGRADES.discount.maxLv, 0),
        luck: clampInt(oldUp?.luck, 0, SHARD_UPGRADES.luck.maxLv, 0),
        shard: 0,
      };

  const highestInvLevel = Math.max(...inventory.map((s) => s.level));
  const maxLevel = Math.max(highestInvLevel, clampInt(parsed.maxLevel, 0, MAX_LEVEL, 0));
  const rushRemaining = clampInt(parsed.rushRemaining, 0, 999, 0);
  const rushTier = rushRemaining > 0 ? sanitizeRushTier(parsed.rushTier) : 'none';
  const totalAttemptsRaw = parsed.totalAttempts ?? parsed.totalEnhances ?? 0;

  return {
    gold: clampInt(parsed.gold, 0, Number.MAX_SAFE_INTEGER, fallback.gold),
    inventory,
    selectedSlot: clampInt(parsed.selectedSlot, 0, MAX_INVENTORY_SLOTS - 1, 0),
    freeShields: clampInt(parsed.freeShields, 0, 999999, fallback.freeShields),
    shards: clampInt(parsed.shards, 0, Number.MAX_SAFE_INTEGER, 0),
    blessings: clampInt(parsed.blessings, 0, 999999, 0),
    useShield: Boolean(parsed.useShield),
    useBlessing: Boolean(parsed.useBlessing),
    muted: Boolean(parsed.muted),
    fastMode: Boolean(parsed.fastMode),
    rushTier,
    rushRemaining: rushTier === 'none' ? 0 : rushRemaining,
    upgrades,
    discoveredTiers:
      Array.isArray(parsed.discoveredTiers) && parsed.discoveredTiers.length > 0
        ? Array.from(
            new Set([
              0,
              ...parsed.discoveredTiers.filter(
                (id): id is number => typeof id === 'number' && id >= 0 && id <= 15,
              ),
            ]),
          )
        : [0],
    discoveredVariants: Array.isArray(parsed.discoveredVariants)
      ? parsed.discoveredVariants.filter(
          (v): v is Exclude<HiddenVariant, 'none'> =>
            v === 'flame' || v === 'abyss' || v === 'celestial',
        )
      : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements)
      ? parsed.claimedAchievements.filter((id): id is string => typeof id === 'string')
      : [],
    maxLevel,
    totalAttempts: clampInt(totalAttemptsRaw, 0, Number.MAX_SAFE_INTEGER, 0),
    totalSuccess: clampInt(parsed.totalSuccess, 0, Number.MAX_SAFE_INTEGER, 0),
    totalBreaks: clampInt(parsed.totalBreaks, 0, Number.MAX_SAFE_INTEGER, 0),
    totalSells: clampInt(parsed.totalSells, 0, Number.MAX_SAFE_INTEGER, 0),
    totalResonances: clampInt(parsed.totalResonances, 0, Number.MAX_SAFE_INTEGER, 0),
    totalRushes: clampInt(parsed.totalRushes, 0, Number.MAX_SAFE_INTEGER, 0),
    adShardNextAt: clampInt(parsed.adShardNextAt, 0, Number.MAX_SAFE_INTEGER, 0),
    adShieldDate: typeof parsed.adShieldDate === 'string' ? parsed.adShieldDate : '',
    adShieldCount: clampInt(parsed.adShieldCount, 0, 99, 0),
  };
}

export function loadSave(): SaveData {
  const fallback = createInitialSave();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    return parseSaveJson(raw);
  } catch {
    return fallback;
  }
}

export function persistSave(data: SaveData): void {
  if (typeof window === 'undefined') return;
  const serialized = JSON.stringify(data);
  try {
    window.localStorage.setItem(STORAGE_KEY, serialized);
  } catch {
    // Ignore storage quota or private mode errors
  }

  // Mirror asynchronously to native Preferences on Android/iOS to survive WebView eviction
  if (Capacitor.isNativePlatform()) {
    void Preferences.set({ key: STORAGE_KEY, value: serialized }).catch(() => {});
  }
}

export async function restoreFromNativeBackup(): Promise<SaveData | null> {
  if (!Capacitor.isNativePlatform() || typeof window === 'undefined') return null;
  try {
    const localRaw = window.localStorage.getItem(STORAGE_KEY);
    if (localRaw) return null; // LocalStorage intact
    const { value } = await Preferences.get({ key: STORAGE_KEY });
    if (!value) return null;
    const restored = parseSaveJson(value);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(restored));
    return restored;
  } catch {
    return null;
  }
}

export function clearSave(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  if (Capacitor.isNativePlatform()) {
    void Preferences.remove({ key: STORAGE_KEY }).catch(() => {});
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
