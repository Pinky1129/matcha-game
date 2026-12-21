import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WHISK_DURATION,
  calculateAppraisal,
  computeRemainingClumps,
  createInitialCraftState,
  evaluateOrderProgress,
  evaluateWaterZone,
  evaluateWhiskStroke,
  finalizeOrder,
  generateCustomerOrder,
  identifyDrink,
  pickRandomHotWaterEvent,
} from './rules';
import { CUSTOMERS, ENCYCLOPEDIA_DRINKS, HOT_WATER_EVENTS } from './data';

test('water zone thresholds classify all 4 ranges accurately', () => {
  assert.equal(evaluateWaterZone(20).zone, 'concentrated');
  assert.equal(evaluateWaterZone(44).zone, 'concentrated');
  assert.equal(evaluateWaterZone(45).zone, 'golden');
  assert.equal(evaluateWaterZone(60).zone, 'golden');
  assert.equal(evaluateWaterZone(70).zone, 'golden');
  assert.equal(evaluateWaterZone(75).zone, 'warning');
  assert.equal(evaluateWaterZone(78).zone, 'warning');
  assert.equal(evaluateWaterZone(79).zone, 'overflow');
});

test('every 9 whisk strokes clears 1 tea clump down to 0', () => {
  assert.equal(computeRemainingClumps(5, 0), 5);
  assert.equal(computeRemainingClumps(5, 8), 5);
  assert.equal(computeRemainingClumps(5, 9), 4);
  assert.equal(computeRemainingClumps(5, 27), 2);
  assert.equal(computeRemainingClumps(5, 50), 0);
});

test('whisk duration is extended and evaluateWhiskStroke rewards sweet W-strokes while penalizing over-force splashes', () => {
  assert.ok(WHISK_DURATION >= 20);

  const sweet = evaluateWhiskStroke({
    foamDensity: 30,
    whiskStrokes: 10,
    initialClumps: 2,
    splashedDroplets: 0,
    waterLevel: 58,
    eventOutcome: 'none',
    whiskCombo: 4,
    whiskPenalty: 0,
    intensity: 1.05,
    wPatternMatched: true,
    rngValue: 0.99,
  });
  assert.equal(sweet.zone, 'sweet');
  assert.equal(sweet.whiskCombo, 5);
  assert.ok(sweet.foamDensity > 31.5);
  assert.equal(sweet.splashedDroplets, 0);

  const slow = evaluateWhiskStroke({
    foamDensity: 30,
    whiskStrokes: 10,
    initialClumps: 2,
    splashedDroplets: 0,
    waterLevel: 58,
    eventOutcome: 'none',
    whiskCombo: 4,
    whiskPenalty: 0,
    intensity: 0.3,
    wPatternMatched: false,
    rngValue: 0.99,
  });
  assert.equal(slow.zone, 'slow');
  assert.equal(slow.whiskCombo, 0);
  assert.ok(slow.foamDensity < sweet.foamDensity);

  const splash = evaluateWhiskStroke({
    foamDensity: 40,
    whiskStrokes: 10,
    initialClumps: 2,
    splashedDroplets: 0,
    waterLevel: 58,
    eventOutcome: 'none',
    whiskCombo: 4,
    whiskPenalty: 0,
    intensity: 1.85,
    wPatternMatched: true,
    rngValue: 0.1,
  });
  assert.equal(splash.zone, 'splash');
  assert.equal(splash.whiskCombo, 0);
  assert.ok(splash.foamDensity < 40);
  assert.equal(splash.splashedDroplets, 1);
  assert.ok(splash.whiskPenalty > 0);
});

test('encyclopedia has 22 drinks and 6 events including diluted and low_score', () => {
  assert.equal(ENCYCLOPEDIA_DRINKS.length, 22);
  assert.equal(HOT_WATER_EVENTS.length, 6);
  assert.equal(CUSTOMERS.length, 7);
});

test('pickRandomHotWaterEvent never picks diluted or low_score events', () => {
  for (let i = 0; i < 40; i++) {
    const picked = pickRandomHotWaterEvent(() => i / 40);
    assert.notEqual(picked, 'diluted');
    assert.notEqual(picked, 'low_score');
  }
});

test('special event outcomes unlock SSR/SP encyclopedia drinks', () => {
  const catCraft = {
    ...createInitialCraftState('uji_ichibancha'),
    eventOutcome: 'cat_calmed' as const,
  };
  assert.equal(identifyDrink(catCraft).id, 'sp_cat_lucky');

  const masterCraft = {
    ...createInitialCraftState('koyamaen_koicha'),
    eventOutcome: 'master_scoop' as const,
  };
  assert.equal(identifyDrink(masterCraft).id, 'ssr_master_triple');

  const brothCraft = {
    ...createInitialCraftState('kyoto_hojicha'),
    eventOutcome: 'broth_style' as const,
  };
  assert.equal(identifyDrink(brothCraft).id, 'sp_avant_broth');

  const blindCraft = {
    ...createInitialCraftState('kagoshima_genmai'),
    eventOutcome: 'blind_whisk' as const,
  };
  assert.equal(identifyDrink(blindCraft).id, 'sp_zen_blind');
});

test('appraisal awards SSS for master-level craft and identifies signature drink', () => {
  const craft = {
    ...createInitialCraftState('uji_ichibancha'),
    siftProgress: 100,
    initialClumps: 1,
    remainingClumps: 0,
    waterLevel: 58,
    whiskStrokes: 55,
    foamDensity: 95,
    uniformity: 98,
    baseId: 'hokkaido_milk' as const,
    toppings: ['strawberry_puree' as const, 'crystal_ice' as const],
    pourProgress: 100,
  };
  const result = calculateAppraisal(craft);
  assert.equal(result.grade, 'SSS');
  assert.ok(result.totalScore >= 92);
  assert.equal(result.drink.id, 'sr_uji_strawberry');
});

test('master order evaluates 4 criteria and rewards combo on 3+ matched before timeout', () => {
  const order = generateCustomerOrder(() => 0.1);
  const craft = {
    ...createInitialCraftState(order.teaId),
    baseId: order.baseId,
    toppings: [order.toppingId],
    foamDensity: order.minFoam + 5,
  };
  const check = evaluateOrderProgress(order, craft);
  assert.equal(check.metCount, 4);

  const win = finalizeOrder(order, craft, 22, 2);
  assert.equal(win.success, true);
  assert.equal(win.newCombo, 3);
  assert.ok(win.coinsEarned > 100);

  const timeoutLoss = finalizeOrder(order, craft, 0, 2);
  assert.equal(timeoutLoss.success, false);
  assert.equal(timeoutLoss.newCombo, 0);
});

test('diluted_tea unlocks sp_diluted_water and triggers low-score event when craft is poor', () => {
  const dilutedCraft = {
    ...createInitialCraftState('uji_ichibancha'),
    siftProgress: 20,
    waterLevel: 50,
    triggeredEvent: 'diluted' as const,
    eventResolved: true,
    eventOutcome: 'diluted_tea' as const,
    foamDensity: 15,
    uniformity: 20,
    toppings: [],
    pourProgress: 30,
  };
  const dilutedResult = calculateAppraisal(dilutedCraft);
  assert.equal(dilutedResult.drink.id, 'sp_diluted_water');
  assert.ok(dilutedResult.totalScore < 55);
  assert.ok(dilutedResult.grade === 'B' || dilutedResult.grade === 'C');
  assert.ok(dilutedResult.lowScoreEvent);
});

test('terrible non-diluted craft produces C grade, lowScoreEvent, and sp_tea_disaster', () => {
  const disasterCraft = {
    ...createInitialCraftState('koyamaen_koicha'),
    siftProgress: 20,
    initialClumps: 5,
    remainingClumps: 5,
    waterLevel: 12,
    foamDensity: 5,
    uniformity: 15,
    toppings: [],
    pourProgress: 10,
  };
  const result = calculateAppraisal(disasterCraft);
  assert.equal(result.grade, 'C');
  assert.equal(result.drink.id, 'sp_tea_disaster');
  assert.ok(result.totalScore < 40);
  assert.ok(result.lowScoreEvent);
});
