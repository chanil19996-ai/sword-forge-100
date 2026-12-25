import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_SELL_BONUS_PER_CLEAR,
  FREE_ENHANCE_MAX_LEVEL,
  GREAT_SUCCESS_CHANCE,
  HIDDEN_VARIANTS,
  MAX_LEVEL,
  RESONANCE_COST_SHARDS,
  RUSH_CONFIG,
  SCROLL_ITEMS,
  SHARD_UPGRADES,
  SHIELD_GOLD_MULTIPLIER,
  SWORD_PREFIXES,
  getBreakShards,
  getEnhanceCost,
  getEnhanceRates,
  getFailShards,
  getReforgeCost,
  getResonanceGoldReward,
  getSellPrice,
  getSellShards,
  getShopSwordPrice,
  getSwordTier,
  pickDramaType,
  rollRandomPrefix,
  rollResonance,
  type AchievementStats,
  type EnhanceDramaType,
  type HiddenVariant,
  type ResonanceOutcome,
  type RuneSymbol,
  type RushTier,
  type SwordItem,
} from '../data/balance';
import { AD_CONFIG, showRewardedAd, type AdPlacement } from '../engine/ads';
import { sound, triggerHaptic } from '../engine/sound';
import {
  clearSave,
  createEmptySword,
  createInitialSave,
  formatNumber,
  getLocalDateKey,
  loadSave,
  persistSave,
  restoreFromNativeBackup,
  type SaveData,
} from '../engine/storage';

export type ForgeFeedbackType =
  | 'idle'
  | 'success'
  | 'great_success'
  | 'revive'
  | 'hidden'
  | 'keep'
  | 'shield_saved'
  | 'downgrade'
  | 'destroy'
  | 'sell'
  | 'reforge'
  | 'resonance'
  | 'rush';

export interface ForgeFeedback {
  seq: number;
  type: ForgeFeedbackType;
  title: string;
  subtitle?: string;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  tone: 'gold' | 'shard' | 'revive';
}

export type DramaPhase = 'strike' | 'omen_gold' | 'omen_rainbow' | 'crack' | 'silence' | 'revive';

export interface DramaState {
  type: EnhanceDramaType;
  phase: DramaPhase;
  seq: number;
}

export interface PendingResonance {
  outcome: ResonanceOutcome;
  runes: [RuneSymbol, RuneSymbol, RuneSymbol];
  goldAmount: number;
}

const HIDDEN_POOL: Exclude<HiddenVariant, 'none'>[] = ['flame', 'abyss', 'celestial'];

export function useGame() {
  const [save, setSave] = useState<SaveData>(() => {
    const loaded = loadSave();
    sound.setMuted(loaded.muted);
    return loaded;
  });

  const saveRef = useRef<SaveData>(save);
  saveRef.current = save;

  const [isAnimating, setIsAnimating] = useState(false);
  const isAnimatingRef = useRef(false);

  const [drama, setDrama] = useState<DramaState | null>(null);
  const dramaSeqRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const [feedback, setFeedback] = useState<ForgeFeedback>({ seq: 0, type: 'idle', title: '' });
  const feedbackSeqRef = useRef(0);

  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const floatIdRef = useRef(0);

  const [autoTarget, setAutoTarget] = useState<number | null>(null);
  const autoTargetRef = useRef<number | null>(null);
  autoTargetRef.current = autoTarget;

  const [adLoading, setAdLoading] = useState<AdPlacement | null>(null);
  const [adNotice, setAdNotice] = useState<string | null>(null);
  const [adNowMs, setAdNowMs] = useState(() => Date.now());

  const clearPendingTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    let active = true;
    void restoreFromNativeBackup().then((restored) => {
      if (active && restored) {
        sound.setMuted(restored.muted);
        saveRef.current = restored;
        setSave(restored);
      }
    });

    const onBeforeUnload = () => persistSave(saveRef.current);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      active = false;
      window.removeEventListener('beforeunload', onBeforeUnload);
      clearPendingTimers();
    };
  }, [clearPendingTimers]);

  // Tick 1s only while shard-ad cooldown is active
  const hasShardCooldown = save.adShardNextAt > adNowMs;
  useEffect(() => {
    if (!hasShardCooldown) return;
    const timer = window.setInterval(() => setAdNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasShardCooldown]);

  const commitSave = useCallback((next: SaveData) => {
    saveRef.current = next;
    setSave(next);
    persistSave(next);
  }, []);

  const pushFeedback = useCallback((type: ForgeFeedbackType, title: string, subtitle?: string) => {
    feedbackSeqRef.current += 1;
    setFeedback({ seq: feedbackSeqRef.current, type, title, subtitle });
  }, []);

  const spawnFloat = useCallback((text: string, tone: FloatingText['tone'], x?: number, y?: number) => {
    floatIdRef.current += 1;
    const id = floatIdRef.current;
    const fx = x ?? 44 + Math.random() * 12;
    const fy = y ?? 40 + Math.random() * 10;
    setFloatingTexts((prev) => [...prev.slice(-12), { id, x: fx, y: fy, text, tone }]);
    window.setTimeout(() => {
      setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
    }, 780);
  }, []);

  const stopAutoEnhance = useCallback(() => {
    autoTargetRef.current = null;
    setAutoTarget(null);
  }, []);

  const selectedSword: SwordItem = save.inventory[save.selectedSlot] ?? save.inventory[0];
  const tier = useMemo(() => getSwordTier(selectedSword.level), [selectedSword.level]);
  const variantInfo = HIDDEN_VARIANTS[selectedSword.variant];
  const prefixInfo = SWORD_PREFIXES[selectedSword.prefix];

  const activeRushTier: RushTier = save.rushRemaining > 0 ? save.rushTier : 'none';
  const luckBonusPct = Number((save.upgrades.luck * SHARD_UPGRADES.luck.effectPerLv).toFixed(1));

  // Permanent sell multiplier: Shard Upgrade (황금의 감정안) × Achievement bonus (+2% each)
  const sellUpgradeMult = 1 + save.upgrades.sell * SHARD_UPGRADES.sell.effectPerLv;
  const achievementSellMult = 1 + save.claimedAchievements.length * ACHIEVEMENT_SELL_BONUS_PER_CLEAR;
  const globalSellMult = sellUpgradeMult * achievementSellMult;

  const enhanceCost = useMemo(
    () => getEnhanceCost(selectedSword.level, activeRushTier, selectedSword.prefix, save.upgrades.discount),
    [selectedSword.level, activeRushTier, selectedSword.prefix, save.upgrades.discount],
  );
  const baseEnhanceCost = useMemo(
    () => getEnhanceCost(selectedSword.level, 'none', selectedSword.prefix, save.upgrades.discount),
    [selectedSword.level, selectedSword.prefix, save.upgrades.discount],
  );
  const shieldGoldCost = useMemo(() => Math.floor(enhanceCost * SHIELD_GOLD_MULTIPLIER), [enhanceCost]);
  const reforgeCost = useMemo(() => getReforgeCost(selectedSword.level), [selectedSword.level]);

  const rates = useMemo(
    () => getEnhanceRates(selectedSword.level, luckBonusPct, selectedSword.prefix, activeRushTier),
    [selectedSword.level, luckBonusPct, selectedSword.prefix, activeRushTier],
  );

  const sellPrice = useMemo(
    () => getSellPrice(selectedSword, globalSellMult),
    [selectedSword, globalSellMult],
  );

  const isFreeEnhance = selectedSword.level < FREE_ENHANCE_MAX_LEVEL;
  const isPityReady = selectedSword.pity >= 100;
  const shieldApplies = save.useShield && rates.destroy > 0 && !isPityReady;
  const shieldNeedsGold = shieldApplies && save.freeShields <= 0;
  const requiredGoldForEnhance = shieldNeedsGold ? enhanceCost + shieldGoldCost : enhanceCost;

  const achievementStats: AchievementStats = useMemo(
    () => ({
      maxLevel: save.maxLevel,
      totalAttempts: save.totalAttempts,
      totalSuccess: save.totalSuccess,
      totalBreaks: save.totalBreaks,
      totalSells: save.totalSells,
      totalResonances: save.totalResonances,
      totalRushes: save.totalRushes,
      hiddenFoundCount: save.discoveredVariants.length,
    }),
    [save],
  );

  const claimableAchievements = useMemo(
    () =>
      ACHIEVEMENTS.filter(
        (a) => !save.claimedAchievements.includes(a.id) && a.check(achievementStats),
      ),
    [save.claimedAchievements, achievementStats],
  );

  // Core Enhance with Honest Pre-Roll + Drama Presentation State Machine
  const executeEnhance = useCallback(
    (fromAuto = false): boolean => {
      if (isAnimatingRef.current) return false;
      const cur = saveRef.current;
      const slotIdx = cur.selectedSlot;
      const sword = cur.inventory[slotIdx];
      if (!sword || sword.level >= MAX_LEVEL || sword.locked) {
        if (fromAuto) stopAutoEnhance();
        return false;
      }

      const curRushTier: RushTier = cur.rushRemaining > 0 ? cur.rushTier : 'none';
      const cost = getEnhanceCost(sword.level, curRushTier, sword.prefix, cur.upgrades.discount);
      const luckBonus = Number((cur.upgrades.luck * SHARD_UPGRADES.luck.effectPerLv).toFixed(1));
      const r = getEnhanceRates(sword.level, luckBonus, sword.prefix, curRushTier);
      const guaranteed = sword.pity >= 100;
      const extraShieldGold = Math.floor(cost * SHIELD_GOLD_MULTIPLIER);
      const needsGoldShield = cur.useShield && r.destroy > 0 && !guaranteed && cur.freeShields <= 0;
      const minRequiredGold = needsGoldShield ? cost + extraShieldGold : cost;

      if (cur.gold < minRequiredGold) {
        if (fromAuto) {
          stopAutoEnhance();
          pushFeedback('keep', '자동 강화 중단', needsGoldShield ? '방지권 골드 부족' : '골드 부족');
        }
        return false;
      }

      // 1) Determine TRUE outcome strictly from public probability rates first
      const roll = Math.random() * 100;
      let nextGold = cur.gold - cost;
      let nextLevel = sword.level;
      let nextVariant = sword.variant;
      let nextPrefix = sword.prefix;
      let nextPity = sword.pity;
      let nextPurchasedAt = sword.purchasedAtLevel;
      let nextFreeShields = cur.freeShields;
      let nextShards = cur.shards;
      let nextBlessings = cur.blessings;
      let nextUseBlessing = cur.useBlessing;
      let nextBreaks = cur.totalBreaks;
      let nextSuccessCount = cur.totalSuccess;

      const nextRushRemaining = cur.rushRemaining > 0 ? cur.rushRemaining - 1 : 0;
      const nextRushTier: RushTier = nextRushRemaining > 0 ? cur.rushTier : 'none';

      const nextDiscoveredTiers = new Set(cur.discoveredTiers);
      const nextDiscoveredVariants = new Set(cur.discoveredVariants);

      let outcomeKey: 'success' | 'great' | 'keep' | 'downgrade' | 'destroy' | 'shielded' = 'keep';
      let resultType: ForgeFeedbackType = 'keep';
      let resultTitle = '강화 유지';
      let resultSub: string | undefined;
      let shardsGained = 0;

      if (guaranteed || roll < r.success) {
        nextSuccessCount += 1;
        const isGreat = sword.level <= 98 && Math.random() * 100 < GREAT_SUCCESS_CHANCE;
        let delta = isGreat ? 2 : 1;
        let usedBlessing = false;

        if (cur.useBlessing && cur.blessings > 0) {
          usedBlessing = true;
          nextBlessings -= 1;
          if (nextBlessings <= 0) nextUseBlessing = false;
          const blessedJump = 1 + Math.floor(Math.random() * 3); // +1 ~ +3
          delta = isGreat ? Math.max(blessedJump, 2) : blessedJump;
        }

        nextLevel = Math.min(MAX_LEVEL, sword.level + delta);
        const actualDelta = nextLevel - sword.level;
        nextPity = 0;
        if (nextPurchasedAt > 0 && nextLevel > nextPurchasedAt) {
          nextPurchasedAt = 0; // Enhanced past purchase level: unlock full sell value
        }

        for (let lv = sword.level + 1; lv <= nextLevel; lv++) {
          nextDiscoveredTiers.add(getSwordTier(lv).id);
        }

        outcomeKey = actualDelta >= 2 ? 'great' : 'success';

        const hitMilestone =
          (sword.level < 20 && nextLevel >= 20) ||
          (sword.level < 50 && nextLevel >= 50) ||
          (sword.level < 80 && nextLevel >= 80);

        if (hitMilestone && sword.variant === 'none' && Math.random() < 0.03) {
          const rolled = HIDDEN_POOL[Math.floor(Math.random() * HIDDEN_POOL.length)];
          nextVariant = rolled;
          nextDiscoveredVariants.add(rolled);
          resultType = 'hidden';
          resultTitle = `히든 각성! ${HIDDEN_VARIANTS[rolled].label} +${nextLevel}`;
          resultSub = '판매가 +60% · 전용 오라 부여!';
        } else if (nextLevel === MAX_LEVEL) {
          resultType = 'great_success';
          resultTitle = '★ +100강 절대자의 영원검 완성! ★';
          resultSub = '대장장이의 정점에 도달했습니다';
        } else if (usedBlessing) {
          resultType = actualDelta >= 2 ? 'great_success' : 'success';
          resultTitle = `✨ 축복 성공! +${nextLevel} (+${actualDelta})`;
          resultSub = `남은 축복 주문서 ${nextBlessings}장`;
        } else if (isGreat) {
          resultType = 'great_success';
          resultTitle = `대성공! +${nextLevel} (+2)`;
          resultSub = guaranteed ? '장인의 기운 + 행운의 대성공!' : '1.5%의 기적이 일어났습니다!';
        } else {
          resultType = 'success';
          resultTitle = guaranteed ? `장인의 기운 성공! +${nextLevel}` : `강화 성공! +${nextLevel}`;
          resultSub =
            getSwordTier(nextLevel).id !== getSwordTier(sword.level).id
              ? `외형 진화: ${getSwordTier(nextLevel).name}`
              : undefined;
        }
      } else if (roll < r.success + r.keep) {
        outcomeKey = 'keep';
        nextPity = Math.min(100, Number((sword.pity + r.pityGain).toFixed(1)));
        shardsGained = getFailShards(sword.level, sword.prefix, cur.upgrades.shard);
        nextShards += shardsGained;
        resultType = 'keep';
        resultTitle = '강화 유지';
        resultSub =
          shardsGained > 0
            ? `장인의 기운 +${r.pityGain}% · 파편 +${formatNumber(shardsGained)}`
            : `장인의 기운 +${r.pityGain}%`;
      } else if (roll < r.success + r.keep + r.downgrade) {
        outcomeKey = 'downgrade';
        nextLevel = Math.max(0, sword.level - 1);
        nextPity = Math.min(100, Number((sword.pity + r.pityGain).toFixed(1)));
        shardsGained = getFailShards(sword.level, sword.prefix, cur.upgrades.shard);
        nextShards += shardsGained;
        resultType = 'downgrade';
        resultTitle = `강화 하락 (-1 → +${nextLevel})`;
        resultSub =
          shardsGained > 0
            ? `장인의 기운 +${r.pityGain}% · 파편 +${formatNumber(shardsGained)}`
            : `장인의 기운 +${r.pityGain}%`;
      } else {
        const shieldGold = Math.floor(cost * SHIELD_GOLD_MULTIPLIER);
        if (cur.useShield && cur.freeShields > 0) {
          outcomeKey = 'shielded';
          nextFreeShields -= 1;
          nextPity = Math.min(100, Number((sword.pity + r.pityGain).toFixed(1)));
          shardsGained = getFailShards(sword.level, sword.prefix, cur.upgrades.shard);
          nextShards += shardsGained;
          resultType = 'shield_saved';
          resultTitle = '파괴 방어! (유지)';
          resultSub = `무료 방지권 1개 소모 · 기운 +${r.pityGain}%${shardsGained > 0 ? ` · 파편 +${shardsGained}` : ''}`;
        } else if (cur.useShield && nextGold >= shieldGold) {
          outcomeKey = 'shielded';
          nextGold -= shieldGold;
          nextPity = Math.min(100, Number((sword.pity + r.pityGain).toFixed(1)));
          shardsGained = getFailShards(sword.level, sword.prefix, cur.upgrades.shard);
          nextShards += shardsGained;
          resultType = 'shield_saved';
          resultTitle = '골드 방어! (유지)';
          resultSub = `방지비 -${formatNumber(shieldGold)}G · 기운 +${r.pityGain}%${shardsGained > 0 ? ` · 파편 +${shardsGained}` : ''}`;
        } else {
          outcomeKey = 'destroy';
          shardsGained = getBreakShards(sword.level, sword.prefix, cur.upgrades.shard);
          nextShards += shardsGained;
          nextLevel = 0;
          nextVariant = 'none';
          nextPrefix = 'none';
          nextPity = 0;
          nextPurchasedAt = 0;
          nextBreaks += 1;
          resultType = 'destroy';
          resultTitle = '검이 파괴되었습니다!';
          resultSub = `검의 파편 +${formatNumber(shardsGained)} 획득`;
        }
      }

      // 2) Pick visual drama AFTER real roll (100% transparent probability)
      const dramaType = pickDramaType(sword.level, outcomeKey, cur.fastMode, fromAuto);

      const nextInventory = cur.inventory.map((item, idx) =>
        idx === slotIdx
          ? {
              ...item,
              level: nextLevel,
              variant: nextVariant,
              prefix: nextPrefix,
              pity: nextPity,
              purchasedAtLevel: nextPurchasedAt,
            }
          : item,
      );

      const nextSave: SaveData = {
        ...cur,
        gold: Math.max(0, nextGold),
        inventory: nextInventory,
        freeShields: nextFreeShields,
        shards: nextShards,
        blessings: nextBlessings,
        useBlessing: nextUseBlessing,
        rushTier: nextRushTier,
        rushRemaining: nextRushRemaining,
        discoveredTiers: Array.from(nextDiscoveredTiers).sort((a, b) => a - b),
        discoveredVariants: Array.from(nextDiscoveredVariants),
        maxLevel: Math.max(cur.maxLevel, nextLevel),
        totalAttempts: cur.totalAttempts + 1,
        totalSuccess: nextSuccessCount,
        totalBreaks: nextBreaks,
      };

      const finishReveal = (isFakeRevive = false) => {
        commitSave(nextSave);

        if (isFakeRevive) {
          sound.playRevive();
          triggerHaptic('success');
          const reviveTitle =
            resultType === 'hidden'
              ? `⚡ 기적의 부활 & ${resultTitle}`
              : `⚡ 기적의 부활! +${nextLevel}강`;
          pushFeedback('revive', reviveTitle, resultSub ?? '균열을 뚫고 검이 다시 태어났습니다!');
          spawnFloat(`⚡ +${nextLevel}강 부활!`, 'revive', 50, 38);
        } else {
          if (outcomeKey === 'success' || outcomeKey === 'great') {
            sound.playSuccess(outcomeKey === 'great' || resultType === 'hidden');
            triggerHaptic('success');
          } else if (outcomeKey === 'keep') {
            sound.playKeep();
            triggerHaptic('light');
          } else if (outcomeKey === 'shielded') {
            sound.playShieldSave();
            triggerHaptic('medium');
          } else if (outcomeKey === 'downgrade') {
            sound.playDowngrade();
            triggerHaptic('medium');
          } else {
            sound.playDestroy();
            triggerHaptic('error');
          }
          pushFeedback(resultType, resultTitle, resultSub);
          if (shardsGained > 0 && outcomeKey === 'destroy') {
            spawnFloat(`+${formatNumber(shardsGained)} 파편`, 'shard', 50, 44);
          }
        }

        // Auto-enhance stop checks
        const target = autoTargetRef.current;
        if (target !== null) {
          if (outcomeKey === 'destroy') {
            stopAutoEnhance();
          } else if (nextLevel >= target || nextLevel >= MAX_LEVEL) {
            stopAutoEnhance();
            pushFeedback(resultType, resultTitle, `목표 +${Math.min(target, MAX_LEVEL)}강 달성!`);
          }
        }
      };

      // 3) Run choreography timeline
      isAnimatingRef.current = true;
      setIsAnimating(true);
      dramaSeqRef.current += 1;
      const dSeq = dramaSeqRef.current;

      if (dramaType === 'fake_revive') {
        // 0.35s crack -> 0.12s silence -> 0.31s platinum lightning revive (0.78s total)
        setDrama({ type: 'fake_revive', phase: 'crack', seq: dSeq });
        sound.playCrack();
        triggerHaptic('heavy');

        schedule(() => {
          setDrama({ type: 'fake_revive', phase: 'silence', seq: dSeq });
        }, 350);

        schedule(() => {
          setDrama({ type: 'fake_revive', phase: 'revive', seq: dSeq });
          finishReveal(true);
        }, 470);

        schedule(() => {
          setDrama(null);
          isAnimatingRef.current = false;
          setIsAnimating(false);
        }, 780);
      } else if (dramaType === 'omen_gold' || dramaType === 'omen_rainbow') {
        // 0.45s omen buildup -> explosion success
        setDrama({ type: dramaType, phase: dramaType, seq: dSeq });
        sound.playOmen(dramaType === 'omen_rainbow');
        triggerHaptic('medium');

        schedule(() => {
          setDrama(null);
          finishReveal(false);
          isAnimatingRef.current = false;
          setIsAnimating(false);
        }, 450);
      } else {
        // Normal fast strike (0.14s manual / 0.105s auto)
        setDrama({ type: 'normal', phase: 'strike', seq: dSeq });
        sound.playHammer();
        triggerHaptic('light');

        schedule(() => {
          setDrama(null);
          finishReveal(false);
          isAnimatingRef.current = false;
          setIsAnimating(false);
        }, fromAuto ? 105 : 140);
      }

      return true;
    },
    [commitSave, pushFeedback, schedule, spawnFloat, stopAutoEnhance],
  );

  const enhance = useCallback(() => {
    executeEnhance(false);
  }, [executeEnhance]);

  // Auto-enhance 0.22s interval loop
  useEffect(() => {
    if (autoTarget === null) return;
    const step = () => {
      const target = autoTargetRef.current;
      if (target === null) return;
      const cur = saveRef.current;
      const sword = cur.inventory[cur.selectedSlot];
      if (!sword || sword.locked || sword.level >= target || sword.level >= MAX_LEVEL) {
        stopAutoEnhance();
        return;
      }
      if (!isAnimatingRef.current) {
        executeEnhance(true);
      }
    };

    step();
    const timer = window.setInterval(step, 220);
    return () => window.clearInterval(timer);
  }, [autoTarget, executeEnhance, stopAutoEnhance]);

  const startAutoEnhance = useCallback((targetLevel: number) => {
    const clamped = Math.max(1, Math.min(MAX_LEVEL, targetLevel));
    const sword = saveRef.current.inventory[saveRef.current.selectedSlot];
    if (!sword || sword.locked || sword.level >= clamped || sword.level >= MAX_LEVEL) return;
    autoTargetRef.current = clamped;
    setAutoTarget(clamped);
  }, []);

  const selectSlot = useCallback(
    (slotIdx: number) => {
      if (isAnimatingRef.current) return;
      const cur = saveRef.current;
      if (slotIdx < 0 || slotIdx >= cur.inventory.length || slotIdx === cur.selectedSlot) return;
      stopAutoEnhance();
      commitSave({ ...cur, selectedSlot: slotIdx });
    },
    [commitSave, stopAutoEnhance],
  );

  const toggleLock = useCallback(
    (slotIdx: number) => {
      if (isAnimatingRef.current) return;
      const cur = saveRef.current;
      const target = cur.inventory[slotIdx];
      if (!target) return;
      const nextLocked = !target.locked;
      if (nextLocked && slotIdx === cur.selectedSlot) {
        stopAutoEnhance();
      }
      const nextInventory = cur.inventory.map((item, idx) =>
        idx === slotIdx ? { ...item, locked: nextLocked } : item,
      );
      triggerHaptic('light');
      commitSave({ ...cur, inventory: nextInventory });
    },
    [commitSave, stopAutoEnhance],
  );

  const reforgeSword = useCallback(() => {
    if (isAnimatingRef.current) return;
    const cur = saveRef.current;
    const slotIdx = cur.selectedSlot;
    const sword = cur.inventory[slotIdx];
    if (!sword || sword.locked || sword.level < 5) return;
    const cost = getReforgeCost(sword.level);
    if (cur.gold < cost) return;

    stopAutoEnhance();
    const nextPrefix = rollRandomPrefix(sword.prefix);
    const pData = SWORD_PREFIXES[nextPrefix];
    const nextInventory = cur.inventory.map((item, idx) =>
      idx === slotIdx ? { ...item, prefix: nextPrefix } : item,
    );

    commitSave({
      ...cur,
      gold: cur.gold - cost,
      inventory: nextInventory,
    });
    sound.playReforge();
    triggerHaptic('medium');
    pushFeedback('reforge', `옵션 재련: [${pData.label}]`, pData.desc);
  }, [commitSave, pushFeedback, stopAutoEnhance]);

  const sellSword = useCallback(() => {
    if (isAnimatingRef.current) return;
    const cur = saveRef.current;
    const slotIdx = cur.selectedSlot;
    const sword = cur.inventory[slotIdx];
    if (!sword || sword.locked || sword.level <= 0) return;

    stopAutoEnhance();
    const sMult = 1 + cur.upgrades.sell * SHARD_UPGRADES.sell.effectPerLv;
    const aMult = 1 + cur.claimedAchievements.length * ACHIEVEMENT_SELL_BONUS_PER_CLEAR;
    const earnedGold = getSellPrice(sword, sMult * aMult);
    const earnedShards = getSellShards(sword.level, sword.prefix, cur.upgrades.shard);

    const nextInventory = cur.inventory.map((item, idx) =>
      idx === slotIdx ? createEmptySword(idx) : item,
    );

    commitSave({
      ...cur,
      gold: cur.gold + earnedGold,
      shards: cur.shards + earnedShards,
      inventory: nextInventory,
      totalSells: cur.totalSells + 1,
    });

    sound.playSell();
    triggerHaptic('success');
    const subParts = [`+${formatNumber(earnedGold)} G`];
    if (earnedShards > 0) subParts.push(`파편 +${formatNumber(earnedShards)}`);
    pushFeedback('sell', `+${sword.level}강 검 판매 완료`, subParts.join(' · '));
    spawnFloat(`+${formatNumber(earnedGold)} G`, 'gold', 50, 40);
  }, [commitSave, pushFeedback, spawnFloat, stopAutoEnhance]);

  const toggleShield = useCallback(() => {
    const cur = saveRef.current;
    commitSave({ ...cur, useShield: !cur.useShield });
  }, [commitSave]);

  const toggleBlessing = useCallback(() => {
    const cur = saveRef.current;
    if (!cur.useBlessing && cur.blessings <= 0) return;
    commitSave({ ...cur, useBlessing: !cur.useBlessing });
  }, [commitSave]);

  const toggleFastMode = useCallback(() => {
    const cur = saveRef.current;
    commitSave({ ...cur, fastMode: !cur.fastMode });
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
      triggerHaptic('light');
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

  const buyScroll = useCallback(
    (type: 'blessing' | 'shield') => {
      if (isAnimatingRef.current) return;
      const cur = saveRef.current;
      const sword = cur.inventory[cur.selectedSlot];
      if (!sword) return;

      if (type === 'blessing') {
        const spec = SCROLL_ITEMS.blessing;
        if (cur.maxLevel < spec.unlockMaxLevel) return;
        const cost = spec.getCost(sword.level);
        if (cur.gold < cost) return;
        sound.playUpgrade();
        triggerHaptic('light');
        commitSave({
          ...cur,
          gold: cur.gold - cost,
          blessings: cur.blessings + 1,
        });
        pushFeedback('success', '축복의 주문서 구매', `보유 ${cur.blessings + 1}장`);
        return;
      }

      const spec = SCROLL_ITEMS.shield;
      if (cur.maxLevel < spec.unlockMaxLevel) return;
      const cost = spec.getCost(sword.level);
      if (cur.gold < cost) return;
      sound.playUpgrade();
      triggerHaptic('light');
      commitSave({
        ...cur,
        gold: cur.gold - cost,
        freeShields: cur.freeShields + spec.amount,
      });
      pushFeedback('success', `파괴방지권 +${spec.amount}장 구매`, `보유 ${cur.freeShields + spec.amount}장`);
    },
    [commitSave, pushFeedback],
  );

  const buyShopSword = useCallback(
    (targetLevel: number) => {
      if (isAnimatingRef.current) return;
      const cur = saveRef.current;
      const slotIdx = cur.selectedSlot;
      const sword = cur.inventory[slotIdx];
      if (!sword || sword.locked) return;
      if (cur.maxLevel < targetLevel) return;

      const price = getShopSwordPrice(targetLevel);
      if (cur.gold < price) return;

      stopAutoEnhance();
      const nextDiscovered = new Set(cur.discoveredTiers);
      nextDiscovered.add(getSwordTier(targetLevel).id);

      const nextInventory = cur.inventory.map((item, idx) =>
        idx === slotIdx
          ? {
              id: item.id,
              level: targetLevel,
              variant: 'none' as const,
              prefix: 'none' as const,
              pity: 0,
              locked: false,
              purchasedAtLevel: targetLevel,
            }
          : item,
      );

      sound.playSuccess(false);
      triggerHaptic('success');
      commitSave({
        ...cur,
        gold: cur.gold - price,
        inventory: nextInventory,
        discoveredTiers: Array.from(nextDiscovered).sort((a, b) => a - b),
      });
      pushFeedback(
        'success',
        `+${targetLevel}강 ${getSwordTier(targetLevel).name} 구매`,
        `+${targetLevel + 1}강 이상 강화 시 제값 판매`,
      );
    },
    [commitSave, pushFeedback, stopAutoEnhance],
  );

  // 3-Rune Resonance: Step 1 deduct shards & roll; Step 2 apply reward at ignition end
  const startResonance = useCallback((): PendingResonance | null => {
    if (isAnimatingRef.current) return null;
    const cur = saveRef.current;
    if (cur.shards < RESONANCE_COST_SHARDS) return null;

    stopAutoEnhance();
    const { outcome, runes } = rollResonance();
    const goldAmount = outcome.goldMult
      ? Math.floor(getResonanceGoldReward(cur.maxLevel) * outcome.goldMult)
      : 0;

    commitSave({
      ...cur,
      shards: cur.shards - RESONANCE_COST_SHARDS,
    });

    return { outcome, runes, goldAmount };
  }, [commitSave, stopAutoEnhance]);

  const applyResonanceResult = useCallback(
    (pending: PendingResonance): string => {
      const cur = saveRef.current;
      const { outcome, goldAmount } = pending;

      let nextRushTier: RushTier = cur.rushTier;
      let nextRushRemaining = cur.rushRemaining;
      let triggeredRush = false;

      if (outcome.rushTier && outcome.rushTier !== 'none' && outcome.rushClicks) {
        triggeredRush = true;
        // Preserve/upgrade existing rush tier and stack remaining clicks
        if (nextRushRemaining > 0) {
          nextRushTier =
            nextRushTier === 'mythic' || outcome.rushTier === 'mythic' ? 'mythic' : 'flame';
          nextRushRemaining += outcome.rushClicks;
        } else {
          nextRushTier = outcome.rushTier;
          nextRushRemaining = outcome.rushClicks;
        }
      }

      const nextInventory = cur.inventory.map((item, idx) => {
        if (idx !== cur.selectedSlot || !outcome.pityCharge) return item;
        return {
          ...item,
          pity: Math.min(100, Number((item.pity + outcome.pityCharge).toFixed(1))),
        };
      });

      commitSave({
        ...cur,
        gold: cur.gold + goldAmount,
        freeShields: cur.freeShields + (outcome.shields ?? 0),
        blessings: cur.blessings + (outcome.blessings ?? 0),
        rushTier: nextRushTier,
        rushRemaining: nextRushRemaining,
        inventory: nextInventory,
        totalResonances: cur.totalResonances + 1,
        totalRushes: cur.totalRushes + (triggeredRush ? 1 : 0),
      });

      const parts: string[] = [];
      if (triggeredRush && outcome.rushTier && outcome.rushTier !== 'none' && outcome.rushClicks) {
        parts.push(`${RUSH_CONFIG[outcome.rushTier].name} +${outcome.rushClicks}회`);
      }
      if (outcome.blessings) parts.push(`축복 +${outcome.blessings}장`);
      if (outcome.shields) parts.push(`방지권 +${outcome.shields}장`);
      if (goldAmount > 0) parts.push(`+${formatNumber(goldAmount)}G`);
      if (outcome.pityCharge) parts.push(`장인의 기운 +${outcome.pityCharge}%`);

      const summary = parts.join(' · ');
      pushFeedback(triggeredRush ? 'rush' : 'resonance', `✨ ${outcome.title}`, summary);
      return summary;
    },
    [commitSave, pushFeedback],
  );

  const claimAchievement = useCallback(
    (id: string) => {
      const cur = saveRef.current;
      if (cur.claimedAchievements.includes(id)) return;
      const ach = ACHIEVEMENTS.find((a) => a.id === id);
      if (!ach) return;

      const stats: AchievementStats = {
        maxLevel: cur.maxLevel,
        totalAttempts: cur.totalAttempts,
        totalSuccess: cur.totalSuccess,
        totalBreaks: cur.totalBreaks,
        totalSells: cur.totalSells,
        totalResonances: cur.totalResonances,
        totalRushes: cur.totalRushes,
        hiddenFoundCount: cur.discoveredVariants.length,
      };
      if (!ach.check(stats)) return;

      sound.playResonanceResult(true);
      triggerHaptic('success');
      commitSave({
        ...cur,
        gold: cur.gold + (ach.rewardGold ?? 0),
        freeShields: cur.freeShields + (ach.rewardShields ?? 0),
        shards: cur.shards + (ach.rewardShards ?? 0),
        blessings: cur.blessings + (ach.rewardBlessings ?? 0),
        claimedAchievements: [...cur.claimedAchievements, ach.id],
      });
      pushFeedback('success', `🏆 업적 달성: ${ach.title}`, `${ach.rewardText} · 판매가 +2%`);
    },
    [commitSave, pushFeedback],
  );

  const claimAllAchievements = useCallback(() => {
    const cur = saveRef.current;
    const stats: AchievementStats = {
      maxLevel: cur.maxLevel,
      totalAttempts: cur.totalAttempts,
      totalSuccess: cur.totalSuccess,
      totalBreaks: cur.totalBreaks,
      totalSells: cur.totalSells,
      totalResonances: cur.totalResonances,
      totalRushes: cur.totalRushes,
      hiddenFoundCount: cur.discoveredVariants.length,
    };
    const ready = ACHIEVEMENTS.filter(
      (a) => !cur.claimedAchievements.includes(a.id) && a.check(stats),
    );
    if (ready.length === 0) return;

    let addGold = 0;
    let addShields = 0;
    let addShards = 0;
    let addBlessings = 0;
    for (const a of ready) {
      addGold += a.rewardGold ?? 0;
      addShields += a.rewardShields ?? 0;
      addShards += a.rewardShards ?? 0;
      addBlessings += a.rewardBlessings ?? 0;
    }

    sound.playResonanceResult(true);
    triggerHaptic('success');
    commitSave({
      ...cur,
      gold: cur.gold + addGold,
      freeShields: cur.freeShields + addShields,
      shards: cur.shards + addShards,
      blessings: cur.blessings + addBlessings,
      claimedAchievements: [...cur.claimedAchievements, ...ready.map((a) => a.id)],
    });
    pushFeedback('success', `🏆 업적 ${ready.length}개 일괄 수령!`, `영구 판매가 +${ready.length * 2}%`);
  }, [commitSave, pushFeedback]);

  const showAdNoticeMsg = useCallback((msg: string) => {
    setAdNotice(msg);
    window.setTimeout(() => {
      setAdNotice((cur) => (cur === msg ? null : cur));
    }, 2800);
  }, []);

  const todayKey = getLocalDateKey();
  const usedShieldAdsToday = save.adShieldDate === todayKey ? save.adShieldCount : 0;
  const adShieldRemainingToday = Math.max(0, AD_CONFIG.shieldDailyLimit - usedShieldAdsToday);
  const adShardCooldownSec = Math.max(0, Math.ceil((save.adShardNextAt - adNowMs) / 1000));

  const watchAdForShards = useCallback(async () => {
    if (adLoading !== null) return;
    const now = Date.now();
    if (saveRef.current.adShardNextAt > now) return;

    setAdLoading('shards');
    setAdNotice(null);
    const res = await showRewardedAd('shards');
    setAdLoading(null);

    if (!res.rewarded) {
      showAdNoticeMsg(res.errorMessage ?? '현재 광고를 불러올 수 없습니다');
      return;
    }

    const cur = saveRef.current;
    const nextAt = Date.now() + AD_CONFIG.shardCooldownMs;
    setAdNowMs(Date.now());
    commitSave({
      ...cur,
      shards: cur.shards + RESONANCE_COST_SHARDS,
      adShardNextAt: nextAt,
    });
    sound.playUpgrade();
    triggerHaptic('success');
    showAdNoticeMsg(`검의 파편 +${RESONANCE_COST_SHARDS} 지급 완료!`);
    pushFeedback('resonance', `🎬 광고 보상 지급`, `검의 파편 +${RESONANCE_COST_SHARDS} 획득`);
  }, [adLoading, commitSave, pushFeedback, showAdNoticeMsg]);

  const watchAdForShields = useCallback(async () => {
    if (adLoading !== null) return;
    const curDate = getLocalDateKey();
    const curCount = saveRef.current.adShieldDate === curDate ? saveRef.current.adShieldCount : 0;
    if (curCount >= AD_CONFIG.shieldDailyLimit) return;

    setAdLoading('shields');
    setAdNotice(null);
    const res = await showRewardedAd('shields');
    setAdLoading(null);

    if (!res.rewarded) {
      showAdNoticeMsg(res.errorMessage ?? '현재 광고를 불러올 수 없습니다');
      return;
    }

    const cur = saveRef.current;
    const latestDate = getLocalDateKey();
    const latestCount = cur.adShieldDate === latestDate ? cur.adShieldCount : 0;
    commitSave({
      ...cur,
      freeShields: cur.freeShields + 2,
      adShieldDate: latestDate,
      adShieldCount: latestCount + 1,
    });
    sound.playUpgrade();
    triggerHaptic('success');
    showAdNoticeMsg('파괴방지권 +2장 지급 완료!');
    pushFeedback('success', '🎬 광고 보상 지급', '파괴방지권 +2장 획득');
  }, [adLoading, commitSave, pushFeedback, showAdNoticeMsg]);

  const resetProgress = useCallback(() => {
    clearPendingTimers();
    stopAutoEnhance();
    setDrama(null);
    isAnimatingRef.current = false;
    setIsAnimating(false);
    clearSave();
    const fresh: SaveData = {
      ...createInitialSave(),
      muted: saveRef.current.muted,
    };
    commitSave(fresh);
    pushFeedback('idle', '');
  }, [clearPendingTimers, commitSave, pushFeedback, stopAutoEnhance]);

  return {
    save,
    selectedSword,
    tier,
    variantInfo,
    prefixInfo,
    activeRushTier,
    enhanceCost,
    baseEnhanceCost,
    shieldGoldCost,
    reforgeCost,
    requiredGoldForEnhance,
    isFreeEnhance,
    shieldApplies,
    shieldNeedsGold,
    isPityReady,
    rates,
    sellPrice,
    globalSellMult,
    luckBonusPct,
    achievementStats,
    claimableAchievements,
    isAnimating,
    drama,
    autoTarget,
    feedback,
    floatingTexts,
    adShardCooldownSec,
    adShieldRemainingToday,
    adLoading,
    adNotice,
    enhance,
    startAutoEnhance,
    stopAutoEnhance,
    selectSlot,
    toggleLock,
    reforgeSword,
    sellSword,
    toggleShield,
    toggleBlessing,
    toggleFastMode,
    toggleMute,
    buyShardUpgrade,
    buyScroll,
    buyShopSword,
    startResonance,
    applyResonanceResult,
    watchAdForShards,
    watchAdForShields,
    claimAchievement,
    claimAllAchievements,
    resetProgress,
  };
}
