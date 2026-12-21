import {
  CUSTOMERS,
  ENCYCLOPEDIA_DRINKS,
  HOT_WATER_EVENTS,
  getBaseById,
  getTeaById,
} from './data';
import type {
  AppraisalResult,
  CraftState,
  CustomerOrder,
  CustomerProfile,
  DrinkEntry,
  HotWaterEventId,
  OrderRequirementCheck,
  OrderSettlement,
  StampGrade,
  TeaPowderId,
} from './types';

export const MASTER_ORDER_DURATION = 80; // seconds
export const WHISK_DURATION = 24; // seconds
export const MAX_CLUMPS = 8;
export const STROKES_PER_CLUMP = 9;
export const LOW_SIFT_THRESHOLD = 45;

const OVERFLOW_EVENT_IDS: readonly HotWaterEventId[] = [
  'overflow',
  'steam_fog',
  'master_gaze',
  'cat_jump',
];

export function createInitialCraftState(teaId: TeaPowderId = 'uji_ichibancha'): CraftState {
  return {
    teaId,
    siftProgress: 0,
    initialClumps: 0,
    remainingClumps: 0,
    waterLevel: 0,
    triggeredEvent: null,
    eventResolved: false,
    eventOutcome: 'none',
    wipeProgress: 0,
    fogCleared: 0,
    catPets: 0,
    whiskStrokes: 0,
    foamDensity: 0,
    uniformity: 0,
    whiskTimeLeft: WHISK_DURATION,
    whiskFinished: false,
    whiskCombo: 0,
    whiskIntensity: 0,
    whiskZone: 'idle',
    whiskPenalty: 0,
    baseId: 'hokkaido_milk',
    toppings: ['crystal_ice'],
    pourProgress: 0,
    splashedDroplets: 0,
  };
}

export type WaterZone = 'concentrated' | 'golden' | 'warning' | 'overflow';

export function evaluateWaterZone(waterLevel: number): {
  zone: WaterZone;
  label: string;
  hint: string;
} {
  if (waterLevel < 45) {
    return {
      zone: 'concentrated',
      label: '水量偏少（濃茶）',
      hint: '茶粉濃度高，繼續注水至 45% 以上可達黃金比例',
    };
  }
  if (waterLevel <= 70) {
    return {
      zone: 'golden',
      label: '黃金比例（滿分區間）',
      hint: '80°C 溫水與茶粉比例完美契合，隨時可進入點茶',
    };
  }
  if (waterLevel <= 78) {
    return {
      zone: 'warning',
      label: '接近滿水位警告',
      hint: '水面逼近碗沿！再注水將觸發茶室突發狀況',
    };
  }
  return {
    zone: 'overflow',
    label: '熱水失控臨界',
    hint: '超出安全水位，突發茶室事件觸發！',
  };
}

export function pickRandomHotWaterEvent(rng: () => number = Math.random): HotWaterEventId {
  const pool = HOT_WATER_EVENTS.filter((e) => OVERFLOW_EVENT_IDS.includes(e.id));
  const idx = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[idx].id;
}

export function computeRemainingClumps(initialClumps: number, whiskStrokes: number): number {
  const cleared = Math.floor(Math.max(0, whiskStrokes) / STROKES_PER_CLUMP);
  return Math.max(0, initialClumps - cleared);
}

export function computeUniformity(
  whiskStrokes: number,
  remainingClumps: number,
  initialClumps: number,
  whiskPenalty = 0,
): number {
  const strokeScore = Math.min(100, (whiskStrokes / 52) * 85 + 15);
  const clumpPenalty = remainingClumps * 10 + (initialClumps > 4 ? 4 : 0);
  return Math.round(Math.max(15, Math.min(100, strokeScore - clumpPenalty - whiskPenalty)));
}

export type WhiskZone = 'slow' | 'sweet' | 'splash';

export interface WhiskStrokeInput {
  foamDensity: number;
  whiskStrokes: number;
  initialClumps: number;
  splashedDroplets: number;
  waterLevel: number;
  eventOutcome: CraftState['eventOutcome'];
  whiskCombo: number;
  whiskPenalty: number;
  intensity: number;
  wPatternMatched: boolean;
  rngValue?: number;
}

export interface WhiskStrokeOutcome {
  zone: WhiskZone;
  whiskIntensity: number;
  whiskStrokes: number;
  foamDensity: number;
  uniformity: number;
  remainingClumps: number;
  splashedDroplets: number;
  whiskCombo: number;
  whiskPenalty: number;
}

export function evaluateWhiskStroke(input: WhiskStrokeInput): WhiskStrokeOutcome {
  const clampedIntensity = Math.max(0.1, Math.min(2.2, input.intensity));
  const normalizedGauge = Math.round(Math.min(100, (clampedIntensity / 2.0) * 100));
  const rng = input.rngValue ?? Math.random();

  let zone: WhiskZone = 'sweet';
  if (clampedIntensity < 0.45) {
    zone = 'slow';
  } else if (clampedIntensity > 1.75) {
    zone = 'splash';
  }

  // Sweet-spot alternating W-strokes clear clumps faster (+1.5 strokes credit)
  const strokeCredit = zone === 'sweet' && input.wPatternMatched ? 1.5 : 1;
  const nextStrokes = input.whiskStrokes + strokeCredit;
  const nextRemaining = computeRemainingClumps(input.initialClumps, Math.floor(nextStrokes));

  let nextCombo = input.whiskCombo;
  let nextPenalty = input.whiskPenalty;
  let foamDelta = 0;
  let nextSplashed = input.splashedDroplets;

  if (zone === 'sweet') {
    nextCombo = input.whiskCombo + 1;
    const wBonus = input.wPatternMatched ? 0.55 : 0;
    const comboBonus = Math.min(0.55, nextCombo * 0.04);
    const baseGain = 1.65 + wBonus + comboBonus;
    // Fine micro-foam polishing above 75% requires sustained steady rhythm
    const highFoamFactor = input.foamDensity >= 75 ? 0.78 : 1.0;
    foamDelta = baseGain * highFoamFactor;
    nextPenalty = Math.max(0, input.whiskPenalty - 0.45);
  } else if (zone === 'slow') {
    nextCombo = 0;
    foamDelta = 0.75 + clampedIntensity * 0.45;
  } else {
    // Over-force splash: breaks rhythm, splashes tea droplets, and disturbs delicate crema
    nextCombo = 0;
    nextPenalty = Math.min(24, input.whiskPenalty + 1.5);
    foamDelta = input.foamDensity > 25 ? -0.7 : 0.25;

    const splashChance =
      input.waterLevel > 78 && input.eventOutcome !== 'master_scoop' ? 0.52 : 0.3;
    if (input.splashedDroplets < 12 && rng < splashChance) {
      nextSplashed = input.splashedDroplets + 1;
    }
  }

  const nextFoam = Math.max(0, Math.min(100, input.foamDensity + foamDelta));
  const nextUniformity = computeUniformity(
    nextStrokes,
    nextRemaining,
    input.initialClumps,
    nextPenalty,
  );

  return {
    zone,
    whiskIntensity: normalizedGauge,
    whiskStrokes: nextStrokes,
    foamDensity: nextFoam,
    uniformity: nextUniformity,
    remainingClumps: nextRemaining,
    splashedDroplets: nextSplashed,
    whiskCombo: nextCombo,
    whiskPenalty: nextPenalty,
  };
}

export function identifyDrink(craft: CraftState): DrinkEntry {
  // 1. Check special event SSR / SP drinks first
  if (craft.eventOutcome === 'cat_calmed') {
    const found = ENCYCLOPEDIA_DRINKS.find((d) => d.id === 'sp_cat_lucky');
    if (found) return found;
  }
  if (craft.eventOutcome === 'master_scoop') {
    const found = ENCYCLOPEDIA_DRINKS.find((d) => d.id === 'ssr_master_triple');
    if (found) return found;
  }
  if (craft.eventOutcome === 'broth_style') {
    const found = ENCYCLOPEDIA_DRINKS.find((d) => d.id === 'sp_avant_broth');
    if (found) return found;
  }
  if (craft.eventOutcome === 'blind_whisk') {
    const found = ENCYCLOPEDIA_DRINKS.find((d) => d.id === 'sp_zen_blind');
    if (found) return found;
  }
  if (craft.eventOutcome === 'diluted_tea') {
    const found = ENCYCLOPEDIA_DRINKS.find((d) => d.id === 'sp_diluted_water');
    if (found) return found;
  }

  // 2. Check SR signature combinations (tea + topping, or base + topping, or specific base/topping)
  const srExact = ENCYCLOPEDIA_DRINKS.find(
    (d) =>
      d.rarity === 'SR' &&
      (!d.teaId || d.teaId === craft.teaId) &&
      (!d.baseId || d.baseId === craft.baseId) &&
      (!d.requiredTopping || craft.toppings.includes(d.requiredTopping)),
  );
  if (srExact) return srExact;

  // 3. Check R craft combinations
  const rExact = ENCYCLOPEDIA_DRINKS.find(
    (d) =>
      d.rarity === 'R' &&
      (!d.teaId || d.teaId === craft.teaId) &&
      (!d.baseId || d.baseId === craft.baseId) &&
      (!d.requiredTopping || craft.toppings.includes(d.requiredTopping)),
  );
  if (rExact) return rExact;

  // 4. Fallback to N classic by teaId
  const classic = ENCYCLOPEDIA_DRINKS.find(
    (d) => d.rarity === 'N' && d.teaId === craft.teaId,
  );
  return classic ?? ENCYCLOPEDIA_DRINKS[ENCYCLOPEDIA_DRINKS.length - 1];
}

export function calculateAppraisal(craft: CraftState): AppraisalResult {
  const isDiluted =
    craft.eventOutcome === 'diluted_tea' || craft.siftProgress < LOW_SIFT_THRESHOLD;

  // 1. Powder Fineness (粉質細緻度): scales down sharply when under-sifted or diluted
  const siftRatio = Math.min(1, craft.siftProgress / 100);
  const clumpPenalty = craft.remainingClumps * 9;
  const masterBonus = craft.eventOutcome === 'master_scoop' ? 8 : 0;
  const underSiftPenalty = craft.siftProgress < LOW_SIFT_THRESHOLD ? 22 : 0;
  const powderFineness = Math.round(
    Math.max(
      10,
      Math.min(100, 34 + siftRatio * 66 - clumpPenalty - underSiftPenalty + masterBonus),
    ),
  );

  // 2. Water Ratio (水溫比例): golden zone 45..70 gives 94-100 unless diluted by under-sifting
  const waterEval = evaluateWaterZone(craft.waterLevel);
  let waterRatio = 85;
  if (waterEval.zone === 'golden') {
    const distFromCenter = Math.abs(craft.waterLevel - 57.5);
    waterRatio = Math.round(100 - distFromCenter * 0.5);
  } else if (waterEval.zone === 'concentrated') {
    waterRatio = Math.round(24 + (craft.waterLevel / 45) * 62);
  } else if (waterEval.zone === 'warning') {
    waterRatio = Math.round(90 - (craft.waterLevel - 70) * 1.4);
  } else {
    // Overflow zone (>78)
    if (craft.eventOutcome === 'master_scoop' || craft.eventOutcome === 'cat_calmed') {
      waterRatio = 94;
    } else if (craft.eventOutcome === 'clean_wipe' || craft.eventOutcome === 'fog_wiped') {
      waterRatio = 82;
    } else if (craft.eventOutcome === 'blind_whisk') {
      waterRatio = 86;
    } else {
      waterRatio = 62;
    }
  }
  if (isDiluted) {
    waterRatio = Math.max(18, waterRatio - (craft.eventOutcome === 'diluted_tea' ? 38 : 28));
  }

  // 3. Foam Density (茶沫綿密)
  const foamBase = Math.min(100, craft.foamDensity * 0.92 + craft.uniformity * 0.14);
  const catFoamBonus = craft.eventOutcome === 'cat_calmed' ? 7 : 0;
  const dilutedFoamPenalty = isDiluted ? 14 : 0;
  const foamDensity = Math.round(
    Math.max(8, Math.min(100, foamBase + catFoamBonus - dilutedFoamPenalty)),
  );

  // 4. Layer Aesthetics (漸層美學): based on pour completion, toppings balance, and base synergy
  const pourRatio = Math.min(1, craft.pourProgress / 100);
  const toppingHarmony =
    craft.toppings.length === 0 ? 68 : craft.toppings.length <= 2 ? 92 : 97;
  const baseSpec = getBaseById(craft.baseId);
  const teaSpec = getTeaById(craft.teaId);
  const contrastBonus = baseSpec.sparkling && teaSpec.id === 'koyamaen_koicha' ? 3 : 5;
  const dilutedColorPenalty = isDiluted ? 18 : 0;
  const layerAesthetics = Math.round(
    Math.max(
      18,
      Math.min(
        100,
        toppingHarmony * (0.28 + 0.72 * pourRatio) + contrastBonus - 4 - dilutedColorPenalty,
      ),
    ),
  );

  const totalScore = Math.round(
    powderFineness * 0.24 +
      waterRatio * 0.26 +
      foamDensity * 0.28 +
      layerAesthetics * 0.22,
  );

  let grade: StampGrade = 'C';
  let title = '茶室災難・師傅昏倒';
  if (totalScore >= 92) {
    grade = 'SSS';
    title = '宇治極意・茶道大宗師';
  } else if (totalScore >= 82) {
    grade = 'SS';
    title = '鴨川名匠・特調首席';
  } else if (totalScore >= 70) {
    grade = 'S';
    title = '町家職人・手刷名手';
  } else if (totalScore >= 55) {
    grade = 'A';
    title = '京都見習茶手';
  } else if (totalScore >= 40) {
    grade = 'B';
    title = '手抖學徒・茶湯失衡';
  }

  let drink = identifyDrink(craft);
  const isProtectedSpecial =
    craft.eventOutcome === 'diluted_tea' ||
    craft.eventOutcome === 'cat_calmed' ||
    craft.eventOutcome === 'master_scoop' ||
    craft.eventOutcome === 'broth_style' ||
    craft.eventOutcome === 'blind_whisk';

  if (totalScore < 48 && !isProtectedSpecial) {
    const disaster = ENCYCLOPEDIA_DRINKS.find((d) => d.id === 'sp_tea_disaster');
    if (disaster) drink = disaster;
  }

  const lowScoreEvent =
    totalScore < 55
      ? totalScore < 40
        ? {
            icon: '😱',
            title: '低分事件：茶道宗師當場沉默',
            subtitle: `評分 ${totalScore} 分 · C 級災難現場`,
            description:
              isDiluted
                ? '茶粉少得可憐又缺乏茶沫，障子門後傳來長長的嘆息，店貓「茶丸」默默轉身背對你。'
                : '水量、茶沫與漸層全面翻車！宗師把竹茶筅輕輕收進懷裡，示意你「再多練一百年」。',
          }
        : {
            icon: '🫠',
            title: '低分事件：手抖學徒翻車記',
            subtitle: `評分 ${totalScore} 分 · B 級待加強`,
            description:
              isDiluted
                ? '這碗茶湯偏淡稀釋，距離京都町家職人的標準還差一大截，再試一次多篩些粉吧！'
                : '茶湯比例與茶沫綿密度略顯失衡，茶丸歪頭盯著杯子三秒後嘆了口氣。',
          }
      : undefined;

  return {
    powderFineness,
    waterRatio,
    foamDensity,
    layerAesthetics,
    totalScore,
    grade,
    title,
    drink,
    waterZoneLabel: isDiluted
      ? waterEval.zone === 'overflow'
        ? '水量偏多 · 嚴重稀釋'
        : '茶粉不足 · 嚴重稀釋'
      : waterEval.label,
    lowScoreEvent,
  };
}

export function generateCustomerOrder(
  rng: () => number = Math.random,
  previousCustomerId?: string,
): CustomerOrder {
  const pool =
    previousCustomerId && CUSTOMERS.length > 1
      ? CUSTOMERS.filter((c) => c.id !== previousCustomerId)
      : CUSTOMERS;
  const customer: CustomerProfile = pool[Math.floor(rng() * pool.length) % pool.length];
  const teaId =
    customer.preferredTeas[Math.floor(rng() * customer.preferredTeas.length) % customer.preferredTeas.length];
  const baseId =
    customer.preferredBases[Math.floor(rng() * customer.preferredBases.length) % customer.preferredBases.length];
  const toppingId =
    customer.preferredToppings[
      Math.floor(rng() * customer.preferredToppings.length) % customer.preferredToppings.length
    ];
  const [minF, maxF] = customer.minFoamRange;
  const minFoam = Math.round(minF + rng() * (maxF - minF));

  return {
    customer,
    teaId,
    baseId,
    toppingId,
    minFoam,
  };
}

export function evaluateOrderProgress(
  order: CustomerOrder,
  craft: CraftState,
): OrderRequirementCheck {
  const teaMatched = craft.teaId === order.teaId;
  const baseMatched = craft.baseId === order.baseId;
  const toppingMatched = craft.toppings.includes(order.toppingId);
  const foamMatched = craft.foamDensity >= order.minFoam;
  const metCount =
    Number(teaMatched) + Number(baseMatched) + Number(toppingMatched) + Number(foamMatched);

  return {
    teaMatched,
    baseMatched,
    toppingMatched,
    foamMatched,
    metCount,
  };
}

export function finalizeOrder(
  order: CustomerOrder,
  craft: CraftState,
  timeRemaining: number,
  currentCombo: number,
): OrderSettlement {
  const check = evaluateOrderProgress(order, craft);
  const timedOut = timeRemaining <= 0;
  const success = !timedOut && check.metCount >= 3;

  if (!success) {
    return {
      success: false,
      metCount: check.metCount,
      coinsEarned: timedOut ? 10 : 25,
      newCombo: 0,
      reason: timedOut
        ? `${order.customer.name} 等太久先行離席了`
        : `僅達成 ${check.metCount}/4 項要求（需至少 3 項）`,
    };
  }

  const newCombo = currentCombo + 1;
  const perfectBonus = check.metCount === 4 ? 60 : 0;
  const speedBonus = Math.round(Math.max(0, timeRemaining) * 1.5);
  const comboMultiplier = 1 + Math.min(1.5, (newCombo - 1) * 0.2);
  const baseCoins = 100 + perfectBonus + speedBonus;
  const coinsEarned = Math.round(baseCoins * comboMultiplier);

  return {
    success: true,
    metCount: check.metCount,
    coinsEarned,
    newCombo,
    reason:
      check.metCount === 4
        ? `${order.customer.name} 滿意極了！四項職人要求全數達成`
        : `${order.customer.name} 露出微笑（達成 ${check.metCount}/4 項）`,
  };
}
