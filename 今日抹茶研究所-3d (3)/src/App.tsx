import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Home, Volume2, VolumeX } from 'lucide-react';
import { asmrAudio } from './audio/asmrAudio';
import { EncyclopediaModal } from './components/EncyclopediaModal';
import { EventOverlays } from './components/EventOverlays';
import { OrderTracker } from './components/OrderTracker';
import { ResultView } from './components/ResultView';
import { StepControls } from './components/StepControls';
import { TitleOverlay } from './components/TitleOverlay';
import {
  LOW_SIFT_THRESHOLD,
  MASTER_ORDER_DURATION,
  MAX_CLUMPS,
  calculateAppraisal,
  createInitialCraftState,
  evaluateWhiskStroke,
  finalizeOrder,
  generateCustomerOrder,
  pickRandomHotWaterEvent,
} from './game/rules';
import { loadSaveData, persistSaveData } from './game/storage';
import type {
  AppraisalResult,
  BaseId,
  CraftState,
  CraftStep,
  CustomerOrder,
  GameMode,
  GamePhase,
  LightingMood,
  OrderSettlement,
  SaveData,
  TeaPowderId,
  ToppingId,
} from './game/types';
import { TeaRoomCanvas } from './three/TeaRoomCanvas';

export default function App() {
  const [phase, setPhase] = useState<GamePhase>('title');
  const [mode, setMode] = useState<GameMode>('zen');
  const [step, setStep] = useState<CraftStep>(1);
  const [craft, setCraft] = useState<CraftState>(() => createInitialCraftState());
  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [orderTimeLeft, setOrderTimeLeft] = useState<number>(MASTER_ORDER_DURATION);
  const [saveData, setSaveData] = useState<SaveData>(() => loadSaveData());
  const [appraisal, setAppraisal] = useState<AppraisalResult | null>(null);
  const [settlement, setSettlement] = useState<OrderSettlement | null>(null);
  const [lightingMood, setLightingMood] = useState<LightingMood>('morning');
  const [showEncyclopedia, setShowEncyclopedia] = useState(false);
  const [muted, setMuted] = useState(false);

  const [isPouringWater, setIsPouringWater] = useState(false);
  const [isPouringMatcha, setIsPouringMatcha] = useState(false);
  const [siftPulseKey, setSiftPulseKey] = useState(0);
  const [siftSneezeKey, setSiftSneezeKey] = useState(0);
  const [siftSneezeNotice, setSiftSneezeNotice] = useState(false);
  const [masterScoopStage, setMasterScoopStage] = useState<'ready' | 'scooped' | 'pouring'>('ready');
  const [baseAdded, setBaseAdded] = useState(false);
  const [basePulseKey, setBasePulseKey] = useState(0);
  const [toppingPulse, setToppingPulse] = useState<{ id: ToppingId; seq: number } | null>(null);

  const captureSnapshotRef = useRef<() => string | null>(() => null);
  const lastCustomerIdRef = useRef<string | undefined>(undefined);
  const lastSiftSoundRef = useRef<number>(0);
  const lastSiftSneezeRef = useRef<number>(0);
  const sneezeTimerRef = useRef<number>(0);
  const toppingSeqRef = useRef<number>(0);
  const lastWhiskSoundRef = useRef<number>(0);
  const lastWhiskActionRef = useRef<number>(0);
  const lastQuickWhiskTapRef = useRef<number>(0);
  const lastWipeSoundRef = useRef<number>(0);

  // Sync body.dataset.state for predictable game-shell state tracking
  useEffect(() => {
    document.body.dataset.state =
      phase === 'result' ? 'gameover' : phase;
  }, [phase]);

  // Persist saveData automatically
  useEffect(() => {
    persistSaveData(saveData);
  }, [saveData]);

  // Finish drink and compute Appraisal + Master Order settlement
  const finishCraft = useCallback(
    (finalCraft: CraftState, timeLeftSnapshot: number) => {
      asmrAudio.stopPourSound();
      setIsPouringWater(false);
      setIsPouringMatcha(false);

      const appResult = calculateAppraisal(finalCraft);
      setAppraisal(appResult);

      let orderResult: OrderSettlement | null = null;
      if (mode === 'master' && order) {
        orderResult = finalizeOrder(
          order,
          finalCraft,
          timeLeftSnapshot,
          saveData.currentCombo,
        );
      }
      setSettlement(orderResult);

      setSaveData((prev) => {
        const nextDrinks = prev.unlockedDrinks.includes(appResult.drink.id)
          ? prev.unlockedDrinks
          : [...prev.unlockedDrinks, appResult.drink.id];
        const nextEvents =
          appResult.lowScoreEvent && !prev.unlockedEvents.includes('low_score')
            ? [...prev.unlockedEvents, 'low_score' as const]
            : prev.unlockedEvents;
        const nextCoins = prev.coins + (orderResult ? orderResult.coinsEarned : 0);
        const nextCombo = orderResult ? orderResult.newCombo : prev.currentCombo;
        const nextBest = Math.max(prev.bestCombo, nextCombo);
        return {
          ...prev,
          unlockedDrinks: nextDrinks,
          unlockedEvents: nextEvents,
          coins: nextCoins,
          currentCombo: nextCombo,
          bestCombo: nextBest,
          totalServed: prev.totalServed + 1,
        };
      });

      asmrAudio.playStamp();
      setTimeout(() => {
        if (appResult.lowScoreEvent) {
          asmrAudio.playLowScore();
        } else {
          asmrAudio.playCompletionChime();
        }
      }, 160);
      setPhase('result');
    },
    [mode, order, saveData.currentCombo],
  );

  const startSession = useCallback(
    (selectedMode: GameMode) => {
      asmrAudio.playTap();
      setMode(selectedMode);
      setStep(1);
      setCraft(createInitialCraftState('uji_ichibancha'));
      setAppraisal(null);
      setSettlement(null);
      setIsPouringWater(false);
      setIsPouringMatcha(false);
      setSiftSneezeNotice(false);
      setMasterScoopStage('ready');
      setBaseAdded(false);
      window.clearTimeout(sneezeTimerRef.current);

      if (selectedMode === 'master') {
        const nextOrder = generateCustomerOrder(Math.random, lastCustomerIdRef.current);
        lastCustomerIdRef.current = nextOrder.customer.id;
        setOrder(nextOrder);
        setOrderTimeLeft(MASTER_ORDER_DURATION);
      } else {
        setOrder(null);
        setOrderTimeLeft(MASTER_ORDER_DURATION);
      }

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      setPhase('playing');
    },
    [],
  );

  // ?autostart=1 support & Enter/Space on Title Screen
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const m = params.get('mode') === 'master' ? 'master' : 'zen';
      startSession(m);
    }
  }, [startSession]);

  useEffect(() => {
    if (phase !== 'title' || showEncyclopedia) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startSession(mode);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, showEncyclopedia, mode, startSession]);

  // Master Order Countdown (pauses automatically during manual 3D event actions)
  const isManualWipePause =
    craft.triggeredEvent !== null &&
    !craft.eventResolved &&
    (craft.triggeredEvent === 'overflow' ||
      craft.triggeredEvent === 'steam_fog' ||
      craft.triggeredEvent === 'master_gaze' ||
      craft.triggeredEvent === 'diluted');

  useEffect(() => {
    if (phase !== 'playing' || mode !== 'master' || isManualWipePause) return;
    const timer = window.setInterval(() => {
      setOrderTimeLeft((prev) => {
        if (prev <= 0.25) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 0.25;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [phase, mode, isManualWipePause]);

  // Auto-settle Master Order if time runs out
  useEffect(() => {
    if (phase === 'playing' && mode === 'master' && orderTimeLeft <= 0) {
      finishCraft(craft, 0);
    }
  }, [phase, mode, orderTimeLeft, craft, finishCraft]);

  // Step 2: 80°C Continuous Pouring Loop (fires immediately on press + smoothly while held)
  useEffect(() => {
    if (!isPouringWater || phase !== 'playing' || step !== 2) {
      return;
    }
    asmrAudio.startPourSound(craft.waterLevel);
    const stepPour = () => {
      setCraft((prev) => {
        if (prev.triggeredEvent && !prev.eventResolved) return prev;
        const nextLevel = Math.min(98, prev.waterLevel + 2.4);
        asmrAudio.updatePourSound(nextLevel);

        if (nextLevel >= 35 && prev.siftProgress < LOW_SIFT_THRESHOLD && !prev.triggeredEvent) {
          asmrAudio.stopPourSound();
          setIsPouringWater(false);
          asmrAudio.playLowScore();
          setSaveData((s) =>
            s.unlockedEvents.includes('diluted')
              ? s
              : { ...s, unlockedEvents: [...s.unlockedEvents, 'diluted'] },
          );
          return {
            ...prev,
            waterLevel: nextLevel,
            triggeredEvent: 'diluted',
            eventResolved: false,
          };
        }

        if (nextLevel > 78 && !prev.triggeredEvent) {
          const ev = pickRandomHotWaterEvent();
          asmrAudio.stopPourSound();
          setIsPouringWater(false);
          if (ev === 'cat_jump') {
            asmrAudio.playCatMeow();
          } else if (ev === 'master_gaze') {
            setMasterScoopStage('ready');
          }
          setSaveData((s) =>
            s.unlockedEvents.includes(ev)
              ? s
              : { ...s, unlockedEvents: [...s.unlockedEvents, ev] },
          );
          return {
            ...prev,
            waterLevel: nextLevel,
            triggeredEvent: ev,
            eventResolved: false,
          };
        }
        return { ...prev, waterLevel: nextLevel };
      });
    };
    stepPour();
    const id = window.setInterval(stepPour, 55);

    return () => {
      window.clearInterval(id);
      asmrAudio.stopPourSound();
    };
  }, [isPouringWater, phase, step]);

  // Step 3: 24s Whisking Countdown + Gentle Idle Settling
  useEffect(() => {
    if (phase !== 'playing' || step !== 3 || craft.whiskFinished) return;
    lastWhiskActionRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const idleMs = now - lastWhiskActionRef.current;
      setCraft((prev) => {
        if (prev.whiskFinished) return prev;
        const nextT = Math.max(0, prev.whiskTimeLeft - 0.2);
        const idlePenalty = idleMs > 2600;
        const settledFoam =
          idlePenalty && prev.foamDensity > 12 && prev.foamDensity < 82
            ? Math.max(prev.foamDensity >= 45 ? 45 : 8, prev.foamDensity - 0.2)
            : prev.foamDensity;

        if (nextT <= 0) {
          return {
            ...prev,
            whiskTimeLeft: 0,
            whiskFinished: true,
            whiskIntensity: 0,
            whiskZone: 'idle',
            foamDensity: settledFoam,
          };
        }
        return {
          ...prev,
          whiskTimeLeft: nextT,
          foamDensity: settledFoam,
          whiskIntensity: idlePenalty ? Math.max(0, prev.whiskIntensity - 12) : prev.whiskIntensity,
          whiskZone: idlePenalty ? 'idle' : prev.whiskZone,
          whiskCombo: idlePenalty ? 0 : prev.whiskCombo,
        };
      });
    }, 200);
    return () => window.clearInterval(id);
  }, [phase, step, craft.whiskFinished]);

  // Step 4: Pouring Matcha into Kiriko Glass Loop
  useEffect(() => {
    if (!isPouringMatcha || phase !== 'playing' || step !== 4) return;
    asmrAudio.startPourSound(65);
    const id = window.setInterval(() => {
      setCraft((prev) => {
        const nextPour = Math.min(100, prev.pourProgress + 1.65);
        asmrAudio.updatePourSound(nextPour);
        if (nextPour >= 100) {
          asmrAudio.stopPourSound();
          setIsPouringMatcha(false);
        }
        return { ...prev, pourProgress: nextPour };
      });
    }, 55);
    return () => {
      window.clearInterval(id);
      asmrAudio.stopPourSound();
    };
  }, [isPouringMatcha, phase, step]);

  // Handlers
  const handleSelectTea = (teaId: TeaPowderId) => {
    asmrAudio.playTap();
    setCraft((prev) => ({ ...prev, teaId }));
  };

  const triggerOverSiftSneeze = useCallback(() => {
    const now = performance.now();
    if (now - lastSiftSneezeRef.current < 850) return;
    lastSiftSneezeRef.current = now;
    asmrAudio.playCatSneeze();
    setSiftSneezeKey((k) => k + 1);
    setSiftSneezeNotice(true);
    window.clearTimeout(sneezeTimerRef.current);
    sneezeTimerRef.current = window.setTimeout(() => {
      setSiftSneezeNotice(false);
    }, 2600);
  }, []);

  const handleTapSifter = useCallback(() => {
    if (craft.siftProgress >= 100) {
      asmrAudio.playSiftSound(0.95);
      setSiftPulseKey((k) => k + 1);
      triggerOverSiftSneeze();
      return;
    }
    asmrAudio.playSiftSound(0.6);
    setSiftPulseKey((k) => k + 1);
    setCraft((prev) => ({
      ...prev,
      siftProgress: Math.min(100, prev.siftProgress + 20),
    }));
  }, [craft.siftProgress, triggerOverSiftSneeze]);

  const handleSiftDragDelta = useCallback(
    (deltaNorm: number, speed: number) => {
      const now = performance.now();
      if (now - lastSiftSoundRef.current > 110) {
        lastSiftSoundRef.current = now;
        asmrAudio.playSiftSound(Math.min(1.5, speed));
      }
      if (craft.siftProgress >= 100) {
        triggerOverSiftSneeze();
        return;
      }
      setCraft((prev) => {
        if (prev.siftProgress >= 100) return prev;
        // Fast drag (> 1.35 px/ms) can drop clumps up to MAX_CLUMPS (8)
        const shouldClump =
          speed > 1.35 && prev.initialClumps < MAX_CLUMPS && Math.random() < 0.14;
        const nextClumps = shouldClump ? prev.initialClumps + 1 : prev.initialClumps;
        return {
          ...prev,
          siftProgress: Math.min(100, prev.siftProgress + deltaNorm * 165),
          initialClumps: nextClumps,
          remainingClumps: nextClumps,
        };
      });
    },
    [craft.siftProgress, triggerOverSiftSneeze],
  );

  const applyWhiskStroke = useCallback(
    (intensity = 1, doubleCadence = false, wPatternMatched = true) => {
      const now = performance.now();
      lastWhiskActionRef.current = now;
      setCraft((prev) => {
        if (prev.whiskFinished) return prev;
        if (now - lastWhiskSoundRef.current > 85) {
          lastWhiskSoundRef.current = now;
          asmrAudio.playWhiskStroke(prev.foamDensity / 100, intensity, doubleCadence);
        }
        const outcome = evaluateWhiskStroke({
          foamDensity: prev.foamDensity,
          whiskStrokes: prev.whiskStrokes,
          initialClumps: prev.initialClumps,
          splashedDroplets: prev.splashedDroplets,
          waterLevel: prev.waterLevel,
          eventOutcome: prev.eventOutcome,
          whiskCombo: prev.whiskCombo,
          whiskPenalty: prev.whiskPenalty,
          intensity,
          wPatternMatched,
        });

        return {
          ...prev,
          whiskStrokes: outcome.whiskStrokes,
          remainingClumps: outcome.remainingClumps,
          foamDensity: outcome.foamDensity,
          uniformity: outcome.uniformity,
          splashedDroplets: outcome.splashedDroplets,
          whiskCombo: outcome.whiskCombo,
          whiskIntensity: outcome.whiskIntensity,
          whiskZone: outcome.zone,
          whiskPenalty: outcome.whiskPenalty,
        };
      });
    },
    [],
  );

  const handleWhiskDragMove = useCallback(
    (dx: number, dy: number, speedPxMs = 0.75, wReversed = true) => {
      const rawIntensity = speedPxMs * 0.58 + Math.hypot(dx, dy) * 0.006;
      const intensity = Math.max(0.55, Math.min(speedPxMs > 2.45 ? 1.85 : 1.55, rawIntensity));
      applyWhiskStroke(intensity, false, wReversed);
    },
    [applyWhiskStroke],
  );

  const handleQuickWhiskClick = useCallback(() => {
    const now = performance.now();
    const gap = lastQuickWhiskTapRef.current > 0 ? now - lastQuickWhiskTapRef.current : 260;
    lastQuickWhiskTapRef.current = now;
    // Steady clicking anywhere in 75-850ms stays effortlessly in the golden sweet spot
    let intensity = 1.08;
    if (gap < 70) {
      intensity = 1.82;
    } else if (gap > 850) {
      intensity = 0.72;
    }
    applyWhiskStroke(intensity, true, true);
  }, [applyWhiskStroke]);

  const handleClothWipeDelta = useCallback((delta: number) => {
    const now = performance.now();
    if (now - lastWipeSoundRef.current > 130) {
      lastWipeSoundRef.current = now;
      asmrAudio.playClothWipe();
    }
    setCraft((prev) => {
      const nextWipe = Math.min(100, prev.wipeProgress + delta);
      const resolved = nextWipe >= 96;
      return {
        ...prev,
        wipeProgress: nextWipe,
        eventResolved: resolved ? true : prev.eventResolved,
        eventOutcome: resolved ? 'clean_wipe' : prev.eventOutcome,
      };
    });
  }, []);

  const handleCatPet = useCallback(() => {
    asmrAudio.playCatMeow();
    setCraft((prev) => {
      const nextPets = Math.min(3, prev.catPets + 1);
      const resolved = nextPets >= 3;
      return {
        ...prev,
        catPets: nextPets,
        eventResolved: resolved ? true : prev.eventResolved,
        eventOutcome: resolved ? 'cat_calmed' : prev.eventOutcome,
      };
    });
  }, []);

  const handleMasterScoopStageChange = useCallback(
    (nextStage: 'ready' | 'scooped' | 'pouring') => {
      setMasterScoopStage(nextStage);
      if (nextStage === 'scooped') {
        asmrAudio.playBambooScoop(false);
      } else if (nextStage === 'pouring') {
        asmrAudio.playBambooScoop(true);
      }
    },
    [],
  );

  const handleCompleteMasterScoop = useCallback(() => {
    asmrAudio.playSiftSound(1.0);
    setMasterScoopStage('ready');
    setCraft((prev) => ({
      ...prev,
      eventResolved: true,
      eventOutcome: 'master_scoop',
    }));
  }, []);

  const handleToggleTopping = (id: ToppingId) => {
    if (id === 'crystal_ice') {
      asmrAudio.playIceClink();
    } else {
      asmrAudio.playTap();
    }
    const willRemove = craft.toppings.includes(id);
    if (!willRemove) {
      toppingSeqRef.current += 1;
      setToppingPulse({ id, seq: toppingSeqRef.current });
    }
    setCraft((prev) => {
      if (prev.toppings.includes(id)) {
        return { ...prev, toppings: prev.toppings.filter((t) => t !== id) };
      }
      if (prev.toppings.length >= 3) {
        // Replace oldest topping cleanly so user always gets responsive feedback
        const next = [...prev.toppings.slice(1), id];
        return { ...prev, toppings: next };
      }
      return { ...prev, toppings: [...prev.toppings, id] };
    });
  };

  const handleAdvanceStep = () => {
    asmrAudio.playTap();
    setIsPouringWater(false);
    if (step === 3) {
      setCraft((prev) => (prev.splashedDroplets > 0 ? { ...prev, splashedDroplets: 0 } : prev));
    }
    setStep((s) => (s < 4 ? ((s + 1) as CraftStep) : s));
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    asmrAudio.setMuted(next);
  };

  return (
    <main className="relative w-full h-full overflow-hidden select-none">
      {/* Persistent 3D Kyoto Tea Room Viewport */}
      <TeaRoomCanvas
        phase={phase}
        step={step}
        craft={craft}
        lightingMood={lightingMood}
        isPouringWater={isPouringWater}
        isPouringMatcha={isPouringMatcha}
        siftPulseKey={siftPulseKey}
        siftSneezeKey={siftSneezeKey}
        toppingPulse={toppingPulse}
        onTapSifter={handleTapSifter}
        onSiftDragDelta={handleSiftDragDelta}
        onStartPourWater={() => setIsPouringWater(true)}
        onStopPourWater={() => setIsPouringWater(false)}
        onWhiskDragMove={handleWhiskDragMove}
        onQuickWhiskStroke={handleQuickWhiskClick}
        onClothWipeDelta={handleClothWipeDelta}
        onCatPetClick={handleCatPet}
        masterScoopStage={masterScoopStage}
        onMasterScoopStageChange={handleMasterScoopStageChange}
        onCompleteMasterScoop={handleCompleteMasterScoop}
        baseAdded={baseAdded}
        basePulseKey={basePulseKey}
        onWebGLReady={(fn) => {
          captureSnapshotRef.current = fn;
        }}
      />

      {/* TITLE SCREEN */}
      {phase === 'title' && (
        <TitleOverlay
          selectedMode={mode}
          saveData={saveData}
          muted={muted}
          onSelectMode={setMode}
          onStartGame={startSession}
          onOpenEncyclopedia={() => {
            asmrAudio.playTap();
            setShowEncyclopedia(true);
          }}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* PLAYING HUD */}
      {phase === 'playing' && (
        <>
          {/* Top Utility + Master Order Tracker */}
          <div className="fixed top-3 sm:top-5 inset-x-3 sm:inset-x-6 z-20 pointer-events-none flex flex-col-reverse sm:flex-row items-end sm:items-start justify-between gap-2 sm:gap-3">
            {mode === 'master' && order ? (
              <OrderTracker
                order={order}
                craft={craft}
                timeLeft={orderTimeLeft}
                paused={isManualWipePause}
                combo={saveData.currentCombo}
              />
            ) : (
              <div className="pointer-events-auto washi-panel rounded-lg px-3.5 py-2 text-xs text-[#3C342A] font-medium self-start">
                🌿 靜心特調 · {step === 1 && '步驟一：茶粉過篩'}
                {step === 2 && '步驟二：80°C 控溫注水'}
                {step === 3 && '步驟三：W 字手腕點茶'}
                {step === 4 && '步驟四：切子杯漸層特調'}
              </div>
            )}

            <div className="pointer-events-auto flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowEncyclopedia(true)}
                aria-label="開啟圖鑑冊"
                className="washi-panel h-10 w-10 rounded-lg flex items-center justify-center text-[#2A2620] hover:bg-[#FAF6EC] cursor-pointer"
              >
                <BookOpen className="w-4 h-4 text-[#3A5A2B]" />
              </button>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? '開啟音效' : '靜音'}
                className="washi-panel h-10 w-10 rounded-lg flex items-center justify-center text-[#2A2620] hover:bg-[#FAF6EC] cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#3A5A2B]" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  asmrAudio.stopPourSound();
                  setIsPouringWater(false);
                  setIsPouringMatcha(false);
                  setPhase('title');
                }}
                aria-label="返回主選單"
                className="washi-panel h-10 w-10 rounded-lg flex items-center justify-center text-[#2A2620] hover:bg-[#FAF6EC] cursor-pointer"
              >
                <Home className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Hot Water Runaway Event Overlays */}
          <EventOverlays
            step={step}
            craft={craft}
            masterScoopStage={masterScoopStage}
            onWipeSplashDroplet={() => {
              const now = performance.now();
              if (now - lastWipeSoundRef.current > 120) {
                lastWipeSoundRef.current = now;
                asmrAudio.playClothWipe();
              }
              setCraft((prev) => ({
                ...prev,
                splashedDroplets: Math.max(0, prev.splashedDroplets - 1),
              }));
            }}
            onFogWipeProgress={(pct) => {
              setCraft((prev) => {
                const resolved = pct >= 72;
                return {
                  ...prev,
                  fogCleared: pct,
                  eventResolved: resolved ? true : prev.eventResolved,
                  eventOutcome: resolved ? 'fog_wiped' : prev.eventOutcome,
                };
              });
            }}
            onChooseBlindWhisk={() => {
              asmrAudio.playTap();
              setCraft((prev) => ({
                ...prev,
                eventResolved: true,
                eventOutcome: 'blind_whisk',
              }));
            }}
            onChooseThinTea={() => {
              asmrAudio.playTap();
              setMasterScoopStage('ready');
              setCraft((prev) => ({
                ...prev,
                eventResolved: true,
                eventOutcome: 'thin_tea',
              }));
            }}
            onChooseDilutedRescue={() => {
              asmrAudio.playTap();
              setIsPouringWater(false);
              setStep(1);
              setCraft((prev) => ({
                ...prev,
                waterLevel: 0,
                triggeredEvent: null,
                eventResolved: false,
                eventOutcome: 'none',
              }));
            }}
            onChooseAcceptDiluted={() => {
              asmrAudio.playTap();
              setCraft((prev) => ({
                ...prev,
                eventResolved: true,
                eventOutcome: 'diluted_tea',
              }));
            }}
          />

          {/* Bottom Unified Step Control Dock */}
          <StepControls
            step={step}
            craft={craft}
            isPouringWater={isPouringWater}
            isPouringMatcha={isPouringMatcha}
            siftSneezeNotice={siftSneezeNotice}
            onSelectTea={handleSelectTea}
            onTapSifter={handleTapSifter}
            onStartPourWater={() => setIsPouringWater(true)}
            onStopPourWater={() => setIsPouringWater(false)}
            onAdvanceStep={handleAdvanceStep}
            onQuickWhiskStroke={handleQuickWhiskClick}
            onSelectBase={(baseId: BaseId) => {
              asmrAudio.playTap();
              setBaseAdded(true);
              setBasePulseKey((k) => k + 1);
              setCraft((prev) => ({ ...prev, baseId }));
            }}
            onToggleTopping={handleToggleTopping}
            onStartPourMatcha={() => setIsPouringMatcha(true)}
            onStopPourMatcha={() => setIsPouringMatcha(false)}
            onFinishDrink={() => finishCraft(craft, orderTimeLeft)}
          />
        </>
      )}

      {/* RESULT & 360° INSPECTION SCREEN */}
      {phase === 'result' && appraisal && (
        <ResultView
          appraisal={appraisal}
          craft={craft}
          settlement={settlement}
          lightingMood={lightingMood}
          onChangeLighting={(m) => {
            asmrAudio.playTap();
            setLightingMood(m);
          }}
          onPlayAgain={() => startSession(mode)}
          onReturnTitle={() => {
            asmrAudio.playTap();
            setPhase('title');
          }}
          onOpenEncyclopedia={() => {
            asmrAudio.playTap();
            setShowEncyclopedia(true);
          }}
          capture3DSnapshot={() => captureSnapshotRef.current()}
        />
      )}

      {/* ENCYCLOPEDIA & EVENT BOOK MODAL */}
      {showEncyclopedia && (
        <EncyclopediaModal
          saveData={saveData}
          onClose={() => {
            asmrAudio.playTap();
            setShowEncyclopedia(false);
          }}
        />
      )}
    </main>
  );
}
