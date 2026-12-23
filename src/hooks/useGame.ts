import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BOSSES,
  GREAT_SUCCESS_CHANCE,
  HIDDEN_VARIANTS,
  MAX_LEVEL,
  SHARD_UPGRADES,
  SHIELD_GOLD_MULTIPLIER,
  getBaseAttack,
  getBreakShards,
  getEnhanceCost,
  getEnhanceRates,
  getSellPrice,
  getSwordTier,
  type HiddenVariant,
} from '../data/balance';
import { sound } from '../engine/sound';
import { INITIAL_SAVE, clearSave, formatNumber, loadSave, persistSave, type SaveData } from '../engine/storage';

export type ForgeFeedbackType =
  | 'idle'
  | 'forging'
  | 'success'
  | 'great_success'
  | 'hidden'
  | 'keep'
  | 'shield_saved'
  | 'downgrade'
  | 'destroy'
  | 'sell'
  | 'boss_win'
  | 'boss_fail';

export interface ForgeFeedback {
  seq: number;
  type: ForgeFeedbackType;
  title: string;
  subtitle?: string;
}

export interface FloatingText {
  id: number;
  x: number; // 0..100 %
  y: number; // 0..100 %
  text: string;
  tone: 'gold' | 'damage' | 'crit' | 'shard';
}

export interface BossFightState {
  bossId: number;
  hp: number;
  maxHp: number;
  timeLeft: number;
  startedAt: number;
  hitSeq: number;
}

const HIDDEN_POOL: Exclude<HiddenVariant, 'none'>[] = ['flame', 'abyss', 'celestial'];
const BOSS_COOLDOWN_MS = 30_000;
const BASE_STAGE_GPS = 5;

export function useGame() {
  const [save, setSave] = useState<SaveData>(() => {
    const loaded = loadSave();
    sound.setMuted(loaded.muted);
    return loaded;
  });

  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [isForging, setIsForging] = useState(false);
  const isForgingRef = useRef(false);

  const [feedback, setFeedback] = useState<ForgeFeedback>({ seq: 0, type: 'idle', title: '' });
  const feedbackSeqRef = useRef(0);

  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatIdRef = useRef(0);

  const [selectedBossId, setSelectedBossId] = useState<number>(() => {
    const maxCleared = save.clearedBossIds.length > 0 ? Math.max(...save.clearedBossIds) : -1;
    return Math.min(BOSSES.length - 1, maxCleared + 1);
  });

  const [bossFight, setBossFight] = useState<BossFightState | null>(null);
  const bossFightRef = useRef<BossFightState | null>(null);
  bossFightRef.current = bossFight;

  const [nowMs, setNowMs] = useState(() => Date.now());

  const commitSave = useCallback((next: SaveData, immediatePersist = true) => {
    saveRef.current = next;
    setSave(next);
    if (immediatePersist) persistSave(next);
  }, []);

  const pushFeedback = useCallback((type: ForgeFeedbackType, title: string, subtitle?: string) => {
    feedbackSeqRef.current += 1;
    setFeedback({ seq: feedbackSeqRef.current, type, title, subtitle });
  }, []);

  const spawnFloat = useCallback((text: string, tone: FloatingText['tone'], x?: number, y?: number) => {
    floatIdRef.current += 1;
    const id = floatIdRef.current;
    const fx = x ?? 42 + Math.random() * 16;
    const fy = y ?? 42 + Math.random() * 14;
    setFloatingTexts((prev) => [...prev.slice(-14), { id, x: fx, y: fy, text, tone }]);
    window.setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
    }, 780);
  }, []);

  // Derived stats strictly from balance.ts
  const tier = useMemo(() => getSwordTier(save.level), [save.level]);
  const variantInfo = HIDDEN_VARIANTS[save.variant];

  const atkMult = 1 + save.upgrades.atk * SHARD_UPGRADES.atk.effectPerLv;
  const goldMult = 1 + save.upgrades.gold * SHARD_UPGRADES.gold.effectPerLv;
  const luckBonusPct = Number((save.upgrades.luck * SHARD_UPGRADES.luck.effectPerLv).toFixed(1));

  const totalAttack = useMemo(() => {
    const base = getBaseAttack(save.level);
    return Math.floor(base * variantInfo.atkMult * atkMult);
  }, [save.level, variantInfo.atkMult, atkMult]);

  const totalAttackRef = useRef(totalAttack);
  totalAttackRef.current = totalAttack;

  const baseStageGps = useMemo(() => {
    const bossBonus = save.clearedBossIds.reduce((acc, id) => acc + (BOSSES[id]?.unlockBaseGps ?? 0), 0);
    return BASE_STAGE_GPS + bossBonus;
  }, [save.clearedBossIds]);

  const gps = useMemo(() => {
    return Math.max(1, Math.floor((baseStageGps + totalAttack * 0.5) * goldMult));
  }, [baseStageGps, totalAttack, goldMult]);

  const gpsRef = useRef(gps);
  gpsRef.current = gps;

  const clickGold = useMemo(() => {
    return Math.max(10, Math.floor((baseStageGps * 0.5 + totalAttack * 0.4) * goldMult));
  }, [baseStageGps, totalAttack, goldMult]);

  const enhanceCost = useMemo(() => getEnhanceCost(save.level), [save.level]);
  const shieldGoldCost = useMemo(() => Math.floor(enhanceCost * SHIELD_GOLD_MULTIPLIER), [enhanceCost]);
  const rates = useMemo(() => getEnhanceRates(save.level, luckBonusPct), [save.level, luckBonusPct]);
  const sellPrice = useMemo(
    () => Math.floor(getSellPrice(save.level, save.variant) * goldMult),
    [save.level, save.variant, goldMult],
  );

  const isPityReady = save.pity >= 100;
  const shieldApplies = save.useShield && rates.destroy > 0 && !isPityReady;
  const shieldNeedsGold = shieldApplies && save.freeShields <= 0;
  const requiredGoldForEnhance = shieldNeedsGold ? enhanceCost + shieldGoldCost : enhanceCost;

  const maxUnlockedBossId = useMemo(() => {
    const highest = save.clearedBossIds.length > 0 ? Math.max(...save.clearedBossIds) : -1;
    return Math.min(BOSSES.length - 1, highest + 1);
  }, [save.clearedBossIds]);

  // 1-second auto-hunting gold loop + cooldown clock + periodic persistence
  useEffect(() => {
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      setNowMs(Date.now());
      const cur = saveRef.current;
      const next: SaveData = { ...cur, gold: cur.gold + gpsRef.current };
      saveRef.current = next;
      setSave(next);
      if (ticks % 5 === 0) persistSave(next);
    }, 1000);

    const onBeforeUnload = () => persistSave(saveRef.current);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  const finishBossVictory = useCallback(
    (bossId: number) => {
      const boss = BOSSES[bossId];
      if (!boss) return;
      bossFightRef.current = null;
      setBossFight(null);

      const cur = saveRef.current;
      const isFirst = !cur.clearedBossIds.includes(bossId);
      const rewardGold = isFirst ? boss.firstClearGold : boss.repeatGold;
      const rewardShields = isFirst
        ? boss.firstClearShields
        : Math.random() < boss.repeatShieldChance
          ? 1
          : 0;

      const nextCleared = isFirst ? [...cur.clearedBossIds, bossId] : cur.clearedBossIds;
      const nextCooldowns = { ...cur.bossCooldowns, [bossId]: Date.now() + BOSS_COOLDOWN_MS };

      commitSave({
        ...cur,
        gold: cur.gold + rewardGold,
        freeShields: cur.freeShields + rewardShields,
        clearedBossIds: nextCleared,
        bossCooldowns: nextCooldowns,
      });

      sound.playBossClear();
      const parts = [`+${formatNumber(rewardGold)} G`];
      if (rewardShields > 0) parts.push(`방지권 +${rewardShields}`);
      if (isFirst) parts.push(`기본 GPS +${formatNumber(boss.unlockBaseGps)}`);

      pushFeedback('boss_win', `${boss.name} 격파!`, parts.join(' · '));
      spawnFloat(`+${formatNumber(rewardGold)} G`, 'gold', 50, 34);

      if (isFirst && bossId + 1 < BOSSES.length) {
        setSelectedBossId(bossId + 1);
      }
      setNowMs(Date.now());
    },
    [commitSave, pushFeedback, spawnFloat],
  );

  // Boss time-attack loop (50ms timer + 500ms auto-attack)
  const activeBossId = bossFight?.bossId ?? null;
  useEffect(() => {
    if (activeBossId === null) return;
    const boss = BOSSES[activeBossId];
    if (!boss) return;

    const tickTimer = window.setInterval(() => {
      const fight = bossFightRef.current;
      if (!fight) return;
      const elapsed = (Date.now() - fight.startedAt) / 1000;
      const remaining = Math.max(0, boss.timeLimitSec - elapsed);
      if (remaining <= 0) {
        bossFightRef.current = null;
        setBossFight(null);
        sound.playDowngrade();
        pushFeedback('boss_fail', '보스 시간 초과!', '검을 더 강화하거나 빠르게 탭해보세요');
        return;
      }
      const next = { ...fight, timeLeft: remaining };
      bossFightRef.current = next;
      setBossFight(next);
    }, 50);

    const autoAtkTimer = window.setInterval(() => {
      const fight = bossFightRef.current;
      if (!fight) return;
      const dmg = Math.max(1, totalAttackRef.current);
      const nextHp = fight.hp - dmg;
      sound.playBossHit();
      spawnFloat(`-${formatNumber(dmg)}`, 'damage', 45 + Math.random() * 14, 30 + Math.random() * 10);
      if (nextHp <= 0) {
        finishBossVictory(fight.bossId);
        return;
      }
      const next = { ...fight, hp: nextHp, hitSeq: fight.hitSeq + 1 };
      bossFightRef.current = next;
      setBossFight(next);
    }, 500);

    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(autoAtkTimer);
    };
  }, [activeBossId, finishBossVictory, pushFeedback, spawnFloat]);

  const startBoss = useCallback(
    (bossId: number) => {
      if (bossFightRef.current || isForgingRef.current) return;
      const boss = BOSSES[bossId];
      if (!boss) return;
      const cur = saveRef.current;
      const highestCleared = cur.clearedBossIds.length > 0 ? Math.max(...cur.clearedBossIds) : -1;
      if (bossId > highestCleared + 1) return;
      const cdUntil = cur.bossCooldowns[bossId] ?? 0;
      if (cdUntil > Date.now()) return;

      const nextFight: BossFightState = {
        bossId,
        hp: boss.hp,
        maxHp: boss.hp,
        timeLeft: boss.timeLimitSec,
        startedAt: Date.now(),
        hitSeq: 0,
      };
      bossFightRef.current = nextFight;
      setBossFight(nextFight);
      sound.playHammer();
    },
    [],
  );

  const cancelBoss = useCallback(() => {
    if (!bossFightRef.current) return;
    bossFightRef.current = null;
    setBossFight(null);
  }, []);

  const tapForge = useCallback(
    (relX?: number, relY?: number) => {
      const fight = bossFightRef.current;
      if (fight) {
        const dmg = Math.max(1, Math.floor(totalAttackRef.current * 0.5));
        sound.playBossHit();
        spawnFloat(`-${formatNumber(dmg)}`, 'crit', relX, relY);
        const nextHp = fight.hp - dmg;
        if (nextHp <= 0) {
          finishBossVictory(fight.bossId);
          return;
        }
        const next = { ...fight, hp: nextHp, hitSeq: fight.hitSeq + 1 };
        bossFightRef.current = next;
        setBossFight(next);
        return;
      }

      const cur = saveRef.current;
      const gained = clickGold;
      sound.playTap();
      commitSave({ ...cur, gold: cur.gold + gained }, false);
      spawnFloat(`+${formatNumber(gained)} G`, 'gold', relX, relY);
    },
    [clickGold, commitSave, finishBossVictory, spawnFloat],
  );

  const enhance = useCallback(() => {
    if (isForgingRef.current || bossFightRef.current) return;
    const cur = saveRef.current;
    if (cur.level >= MAX_LEVEL) return;

    const cost = getEnhanceCost(cur.level);
    const luckBonus = Number((cur.upgrades.luck * SHARD_UPGRADES.luck.effectPerLv).toFixed(1));
    const curRates = getEnhanceRates(cur.level, luckBonus);
    const pityFull = cur.pity >= 100;
    const extraShieldGold = Math.floor(cost * SHIELD_GOLD_MULTIPLIER);
    const needsGoldShield = cur.useShield && curRates.destroy > 0 && !pityFull && cur.freeShields <= 0;
    const minRequiredGold = needsGoldShield ? cost + extraShieldGold : cost;

    if (cur.gold < minRequiredGold) return;

    isForgingRef.current = true;
    setIsForging(true);
    sound.playHammer();
    pushFeedback('forging', '담금질 중...');

    window.setTimeout(() => {
      const latest = saveRef.current;
      if (latest.level >= MAX_LEVEL || latest.gold < cost) {
        isForgingRef.current = false;
        setIsForging(false);
        return;
      }

      const latestLuck = Number((latest.upgrades.luck * SHARD_UPGRADES.luck.effectPerLv).toFixed(1));
      const r = getEnhanceRates(latest.level, latestLuck);
      const guaranteed = latest.pity >= 100;
      const roll = Math.random() * 100;

      let nextGold = latest.gold - cost;
      let nextLevel = latest.level;
      let nextVariant = latest.variant;
      let nextPity = latest.pity;
      let nextFreeShields = latest.freeShields;
      let nextShards = latest.shards;
      let nextBreaks = latest.totalBreaks;
      const nextDiscoveredTiers = new Set(latest.discoveredTiers);
      const nextDiscoveredVariants = new Set(latest.discoveredVariants);

      let resultType: ForgeFeedbackType = 'keep';
      let resultTitle = '유지';
      let resultSub: string | undefined;

      if (guaranteed || roll < r.success) {
        const isGreat = latest.level <= 98 && Math.random() * 100 < GREAT_SUCCESS_CHANCE;
        const delta = isGreat ? 2 : 1;
        nextLevel = Math.min(MAX_LEVEL, latest.level + delta);
        nextPity = 0;

        for (let lv = latest.level + 1; lv <= nextLevel; lv++) {
          nextDiscoveredTiers.add(getSwordTier(lv).id);
        }

        // Check hidden variant mutation at +20, +50, +80 milestones (3%)
        const hitMilestone =
          (latest.level < 20 && nextLevel >= 20) ||
          (latest.level < 50 && nextLevel >= 50) ||
          (latest.level < 80 && nextLevel >= 80);

        if (hitMilestone && latest.variant === 'none' && Math.random() < 0.03) {
          const rolled = HIDDEN_POOL[Math.floor(Math.random() * HIDDEN_POOL.length)];
          nextVariant = rolled;
          nextDiscoveredVariants.add(rolled);
          resultType = 'hidden';
          resultTitle = `히든 각성! ${HIDDEN_VARIANTS[rolled].label} +${nextLevel}`;
          resultSub = '공격력 +40% · 판매가 +50% 부여!';
          sound.playSuccess(true);
        } else if (nextLevel === MAX_LEVEL) {
          resultType = 'great_success';
          resultTitle = '★ +100강 절대자의 영원검 완성! ★';
          resultSub = '대장장이의 정점에 도달했습니다';
          sound.playBossClear();
        } else if (isGreat) {
          resultType = 'great_success';
          resultTitle = `대성공! +${nextLevel} (+2)`;
          resultSub = guaranteed ? '장인의 기운 + 행운의 대성공!' : '1%의 기적이 일어났습니다!';
          sound.playSuccess(true);
        } else {
          resultType = 'success';
          resultTitle = guaranteed ? `장인의 기운 성공! +${nextLevel}` : `강화 성공! +${nextLevel}`;
          resultSub = getSwordTier(nextLevel).id !== getSwordTier(latest.level).id
            ? `외형 진화: ${getSwordTier(nextLevel).name}`
            : undefined;
          sound.playSuccess(false);
        }
      } else if (roll < r.success + r.keep) {
        nextPity = Math.min(100, Number((latest.pity + r.pityGain).toFixed(1)));
        resultType = 'keep';
        resultTitle = '강화 유지';
        resultSub = `장인의 기운 +${r.pityGain}%`;
        sound.playKeep();
      } else if (roll < r.success + r.keep + r.downgrade) {
        nextLevel = Math.max(0, latest.level - 1);
        nextPity = Math.min(100, Number((latest.pity + r.pityGain).toFixed(1)));
        resultType = 'downgrade';
        resultTitle = `강화 하락 (-1 → +${nextLevel})`;
        resultSub = `장인의 기운 +${r.pityGain}%`;
        sound.playDowngrade();
      } else {
        // Destroy roll
        const shieldGold = Math.floor(cost * SHIELD_GOLD_MULTIPLIER);
        if (latest.useShield && latest.freeShields > 0) {
          nextFreeShields -= 1;
          nextPity = Math.min(100, Number((latest.pity + r.pityGain).toFixed(1)));
          resultType = 'shield_saved';
          resultTitle = '파괴 방어! (유지)';
          resultSub = `무료 방지권 1개 소모 · 기운 +${r.pityGain}%`;
          sound.playShieldSave();
        } else if (latest.useShield && nextGold >= shieldGold) {
          nextGold -= shieldGold;
          nextPity = Math.min(100, Number((latest.pity + r.pityGain).toFixed(1)));
          resultType = 'shield_saved';
          resultTitle = '골드 방어! (유지)';
          resultSub = `방지비 -${formatNumber(shieldGold)} G · 기운 +${r.pityGain}%`;
          sound.playShieldSave();
        } else {
          const gainedShards = getBreakShards(latest.level);
          nextShards += gainedShards;
          nextLevel = 0;
          nextVariant = 'none';
          nextPity = 0;
          nextBreaks += 1;
          resultType = 'destroy';
          resultTitle = '검이 파괴되었습니다!';
          resultSub = `검의 파편 +${formatNumber(gainedShards)} 획득`;
          sound.playDestroy();
          spawnFloat(`+${formatNumber(gainedShards)} 파편`, 'shard', 50, 44);
        }
      }

      commitSave({
        ...latest,
        gold: Math.max(0, nextGold),
        level: nextLevel,
        variant: nextVariant,
        pity: nextPity,
        freeShields: nextFreeShields,
        shards: nextShards,
        discoveredTiers: Array.from(nextDiscoveredTiers).sort((a, b) => a - b),
        discoveredVariants: Array.from(nextDiscoveredVariants),
        maxLevel: Math.max(latest.maxLevel, nextLevel),
        totalEnhances: latest.totalEnhances + 1,
        totalBreaks: nextBreaks,
      });

      pushFeedback(resultType, resultTitle, resultSub);
      isForgingRef.current = false;
      setIsForging(false);
    }, 150);
  }, [commitSave, pushFeedback, spawnFloat]);

  const sellSword = useCallback(() => {
    if (isForgingRef.current || bossFightRef.current) return;
    const cur = saveRef.current;
    if (cur.level <= 0) return;

    const currentGoldMult = 1 + cur.upgrades.gold * SHARD_UPGRADES.gold.effectPerLv;
    const earned = Math.floor(getSellPrice(cur.level, cur.variant) * currentGoldMult);

    commitSave({
      ...cur,
      gold: cur.gold + earned,
      level: 0,
      variant: 'none',
      pity: 0,
      totalSells: cur.totalSells + 1,
    });

    sound.playSell();
    pushFeedback('sell', `+${cur.level}강 검 판매 완료`, `+${formatNumber(earned)} G 획득`);
    spawnFloat(`+${formatNumber(earned)} G`, 'gold', 50, 40);
  }, [commitSave, pushFeedback, spawnFloat]);

  const toggleShield = useCallback(() => {
    const cur = saveRef.current;
    commitSave({ ...cur, useShield: !cur.useShield });
  }, [commitSave]);

  const toggleMute = useCallback(() => {
    const cur = saveRef.current;
    const nextMuted = !cur.muted;
    sound.setMuted(nextMuted);
    commitSave({ ...cur, muted: nextMuted });
  }, [commitSave]);

  const buyShardUpgrade = useCallback(
    (key: keyof typeof SHARD_UPGRADES) => {
      const cur = saveRef.current;
      const spec = SHARD_UPGRADES[key];
      const currentLv = cur.upgrades[key];
      if (currentLv >= spec.maxLv) return;
      const cost = spec.cost(currentLv);
      if (cur.shards < cost) return;

      sound.playUpgrade();
      commitSave({
        ...cur,
        shards: cur.shards - cost,
        upgrades: {
          ...cur.upgrades,
          [key]: currentLv + 1,
        },
      });
    },
    [commitSave],
  );

  const resetProgress = useCallback(() => {
    bossFightRef.current = null;
    setBossFight(null);
    isForgingRef.current = false;
    setIsForging(false);
    clearSave();
    const fresh: SaveData = {
      ...INITIAL_SAVE,
      upgrades: { ...INITIAL_SAVE.upgrades },
      muted: saveRef.current.muted,
    };
    commitSave(fresh);
    setSelectedBossId(0);
    pushFeedback('idle', '');
  }, [commitSave, pushFeedback]);

  return {
    save,
    tier,
    variantInfo,
    totalAttack,
    gps,
    clickGold,
    enhanceCost,
    shieldGoldCost,
    requiredGoldForEnhance,
    shieldApplies,
    shieldNeedsGold,
    isPityReady,
    rates,
    sellPrice,
    luckBonusPct,
    isForging,
    feedback,
    floatingTexts,
    bossFight,
    selectedBossId,
    setSelectedBossId,
    maxUnlockedBossId,
    nowMs,
    enhance,
    sellSword,
    tapForge,
    toggleShield,
    toggleMute,
    startBoss,
    cancelBoss,
    buyShardUpgrade,
    resetProgress,
  };
}
