import React, { useEffect, useRef } from 'react';
import { HOT_WATER_EVENTS, TEA_POWDERS } from '../game/data';
import type { CraftState, CraftStep } from '../game/types';

interface EventOverlaysProps {
  step: CraftStep;
  craft: CraftState;
  masterScoopStage: 'ready' | 'scooped' | 'pouring';
  onWipeSplashDroplet?: () => void;
  onFogWipeProgress: (pct: number) => void;
  onChooseBlindWhisk: () => void;
  onChooseThinTea: () => void;
  onChooseDilutedRescue: () => void;
  onChooseAcceptDiluted: () => void;
}

export const EventOverlays: React.FC<EventOverlaysProps> = ({
  step,
  craft,
  masterScoopStage,
  onWipeSplashDroplet,
  onFogWipeProgress,
  onChooseBlindWhisk,
  onChooseThinTea,
  onChooseDilutedRescue,
  onChooseAcceptDiluted,
}) => {
  const fogCanvasRef = useRef<HTMLCanvasElement>(null);
  const wipedSamplesRef = useRef<Set<string>>(new Set());
  const dropletWipingRef = useRef(false);
  const fogDrawingRef = useRef(false);

  const activeTea = TEA_POWDERS.find((t) => t.id === craft.teaId) ?? TEA_POWDERS[0];
  const activeEvent =
    craft.triggeredEvent && !craft.eventResolved
      ? HOT_WATER_EVENTS.find((e) => e.id === craft.triggeredEvent) ?? null
      : null;

  // Initialize fullscreen mist canvas for Event 2 (steam_fog)
  useEffect(() => {
    if (!activeEvent || activeEvent.id !== 'steam_fog') return;
    const canvas = fogCanvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    wipedSamplesRef.current.clear();
    ctx.globalCompositeOperation = 'source-over';
    const grad = ctx.createRadialGradient(
      canvas.width * 0.5,
      canvas.height * 0.45,
      60,
      canvas.width * 0.5,
      canvas.height * 0.5,
      Math.max(canvas.width, canvas.height) * 0.7,
    );
    grad.addColorStop(0, 'rgba(246, 244, 236, 0.94)');
    grad.addColorStop(1, 'rgba(229, 233, 224, 0.96)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle soft steam blobs
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.arc(
        Math.random() * canvas.width,
        Math.random() * canvas.height,
        40 + Math.random() * 90,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }, [activeEvent?.id]);

  const wipeFogAtPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = fogCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(x, y, 112, 0, Math.PI * 2);
    ctx.fill();

    // Track 20x20 grid coverage using a wide circular brush matching the 112px swipe radius
    const gx = Math.floor((x / rect.width) * 20);
    const gy = Math.floor((y / rect.height) * 20);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        if (dx * dx + dy * dy > 5) continue;
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx >= 0 && nx < 20 && ny >= 0 && ny < 20) {
          wipedSamplesRef.current.add(`${nx},${ny}`);
        }
      }
    }
    const pct = Math.min(100, Math.round((wipedSamplesRef.current.size / 400) * 100));
    onFogWipeProgress(pct);
  };

  const handleFogPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    fogDrawingRef.current = true;
    wipeFogAtPointer(e);
  };

  const handleFogPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!fogDrawingRef.current && e.buttons === 0) return;
    wipeFogAtPointer(e);
  };

  const handleFogPointerUp = () => {
    fogDrawingRef.current = false;
  };

  return (
    <>
      {/* Natural, softly feathered wet matcha splatters on screen during sifting/pouring/whisking; cleared upon Step 4 plating */}
      {step < 4 && craft.splashedDroplets > 0 && (
        <div
          className="fixed inset-0 z-10 pointer-events-none overflow-hidden"
          onPointerUp={() => {
            dropletWipingRef.current = false;
          }}
        >
          {Array.from({ length: Math.min(12, craft.splashedDroplets) }).map((_, i) => {
            const SPLASH_VARIANTS = [
              // Organic irregular streak splatter
              'M26 14 C35 12 45 19 46 28 C48 39 40 48 30 47 C21 46 15 39 17 29 C18 21 19 15 26 14 Z',
              // Elongated fling splash
              'M18 22 C28 15 44 18 50 27 C54 34 45 43 34 41 C23 40 12 31 18 22 Z',
              // Asymmetric puddle blotch
              'M30 16 C40 16 49 24 47 34 C46 43 36 49 26 46 C17 44 14 35 18 26 C21 20 24 16 30 16 Z',
              // Tapered wet smear droplet
              'M22 15 C31 13 42 20 45 30 C47 39 40 46 31 44 C22 42 15 34 17 24 C18 19 19 16 22 15 Z',
              // Diagonal mist droplet cluster
              'M28 19 C37 18 44 25 43 34 C42 42 33 46 25 43 C18 40 16 31 20 24 C22 21 25 19 28 19 Z',
              // Soft crescent tea splash
              'M24 18 C34 15 46 22 48 31 C49 40 39 47 29 45 C20 43 14 33 18 24 C19 21 21 19 24 18 Z',
            ];
            const splashPath = SPLASH_VARIANTS[i % SPLASH_VARIANTS.length];
            const splashSize = 28 + (i % 4) * 9;
            const leftPct = 14 + ((i * 29 + (i % 3) * 11) % 72);
            const topPct = 16 + ((i * 31 + (i % 2) * 13) % 58);
            const gradId = `naturalTeaSplash_${activeTea.id}_${i}`;
            const blurId = `naturalTeaBlur_${i}`;
            const angleDeg = Math.round(
              (Math.atan2(topPct - 50, leftPct - 50) * 180) / Math.PI + 90 + (i % 3) * 14,
            );

            return (
              <button
                key={i}
                type="button"
                aria-label="擦拭茶滴"
                onPointerDown={() => {
                  dropletWipingRef.current = true;
                  onWipeSplashDroplet?.();
                }}
                onPointerEnter={(e) => {
                  if (e.buttons > 0 || dropletWipingRef.current) {
                    onWipeSplashDroplet?.();
                  }
                }}
                className="pointer-events-auto absolute bg-transparent border-0 p-1 cursor-grab active:cursor-grabbing transition-opacity hover:opacity-75"
                style={{
                  width: `${splashSize}px`,
                  height: `${splashSize}px`,
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  transform: `rotate(${angleDeg}deg) scale(${0.88 + (i % 3) * 0.14}, ${1.05 + (i % 2) * 0.18})`,
                }}
              >
                <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible">
                  <defs>
                    <filter id={blurId} x="-25%" y="-25%" width="150%" height="150%">
                      <feGaussianBlur stdDeviation="0.95" />
                    </filter>
                    {/* Inverted meniscus gradient tinted by selected tea variety */}
                    <radialGradient id={gradId} cx="48%" cy="48%" r="54%">
                      <stop offset="0%" stopColor={activeTea.foamColor} stopOpacity="0.24" />
                      <stop offset="68%" stopColor={activeTea.powderColor} stopOpacity="0.38" />
                      <stop offset="88%" stopColor={activeTea.liquidColor} stopOpacity="0.54" />
                      <stop offset="100%" stopColor={activeTea.liquidColor} stopOpacity="0.0" />
                    </radialGradient>
                  </defs>
                  <g filter={`url(#${blurId})`}>
                    <path d={splashPath} fill={`url(#${gradId})`} />
                    {/* Subtle natural micro-mist specks flung outward */}
                    <circle
                      cx={50 + (i % 5)}
                      cy={17 + (i % 4)}
                      r={1.4 + (i % 2) * 0.6}
                      fill={activeTea.liquidColor}
                      fillOpacity="0.44"
                    />
                    <circle
                      cx={13 + (i % 4)}
                      cy={45 - (i % 5)}
                      r={1.1 + (i % 3) * 0.4}
                      fill={activeTea.liquidColor}
                      fillOpacity="0.38"
                    />
                    <circle
                      cx={44 + (i % 3)}
                      cy={49 + (i % 4)}
                      r={0.9 + (i % 2) * 0.5}
                      fill={activeTea.liquidColor}
                      fillOpacity="0.34"
                    />
                  </g>
                  {/* Tiny soft refracted light glint (no harsh cartoon white stripe) */}
                  <ellipse
                    cx="27"
                    cy="25"
                    rx="2.1"
                    ry="1.2"
                    fill="rgba(255, 255, 255, 0.34)"
                  />
                </svg>
              </button>
            );
          })}
        </div>
      )}

      {!activeEvent ? null : (
        <div className="fixed inset-0 z-30 pointer-events-none flex flex-col items-center justify-between p-4 sm:p-6">
          {/* Event 2 Fullscreen Erasable Mist Canvas */}
          {activeEvent.id === 'steam_fog' && (
            <canvas
              ref={fogCanvasRef}
              onPointerDown={handleFogPointerDown}
              onPointerMove={handleFogPointerMove}
              onPointerUp={handleFogPointerUp}
              onPointerCancel={handleFogPointerUp}
              onPointerLeave={handleFogPointerUp}
              className="fixed inset-0 w-full h-full pointer-events-auto cursor-crosshair touch-none"
            />
          )}

          {/* Top Event Header Card (stays clear of 3D table center; overflow, cat_jump & master_gaze pass pointer events straight to 3D scene) */}
          <div
            className={`relative z-10 washi-panel-strong rounded-xl p-4 sm:p-5 max-w-md w-full mt-14 sm:mt-16 ${
              activeEvent.id === 'overflow' ||
              activeEvent.id === 'cat_jump' ||
              activeEvent.id === 'master_gaze'
                ? 'pointer-events-none'
                : 'pointer-events-auto'
            }`}
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl leading-none" aria-hidden="true">
                {activeEvent.icon}
              </span>
              <div>
                <div className="text-xs font-bold tracking-wider text-[#C43B2B]">
                  {activeEvent.id === 'diluted' ? '篩粉不足突發事件' : '熱水失控突發事件'}
                </div>
                <h2 className="font-serif-editorial text-lg font-bold text-[#1F241D]">
                  {activeEvent.title}
                </h2>
                <p className="text-xs text-[#5E5244] mt-1">{activeEvent.description}</p>
              </div>
            </div>

            {/* Event 1 Progress: Overflow (Manual 3D Cloth Wipe Only — No Shortcut Buttons) */}
            {activeEvent.id === 'overflow' && (
              <div className="mt-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-[#4B4135]">直接在桌面來回拖曳 3D 白麻抹布擦除茶湯（目標 96%）</span>
                  <span className="font-bold text-[#3A5A2B]">
                    {Math.round(craft.wipeProgress)}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#3A5A2B] transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${craft.wipeProgress / 100})` }}
                  />
                </div>
              </div>
            )}

            {/* Event 2 Controls: Steam Fog */}
            {activeEvent.id === 'steam_fog' && (
              <div className="mt-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-[#4B4135]">於螢幕上來回抹除水霧（目標 72%）</span>
                  <span className="font-bold text-[#3A5A2B]">{craft.fogCleared}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#3A5A2B] transition-transform duration-100 origin-left"
                    style={{ transform: `scaleX(${craft.fogCleared / 100})` }}
                  />
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onFogWipeProgress(Math.min(100, craft.fogCleared + 24))}
                    className="flex-1 h-10 rounded-lg bg-[#3A5A2B] hover:bg-[#2D4721] text-[#FAF7F0] text-xs font-bold cursor-pointer"
                  >
                    揮手撥開蒸氣
                  </button>
                  <button
                    type="button"
                    onClick={onChooseBlindWhisk}
                    className="h-10 px-3 rounded-lg bg-[#F5EFE2] hover:bg-[#EAE1CE] border border-[#5C4B34]/20 text-[#3B332A] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    禪意盲刷
                  </button>
                </div>
              </div>
            )}

            {/* Event 3 Controls: Master Gaze (Direct 3D Scoop Action with Chashaku & Natsume) */}
            {activeEvent.id === 'master_gaze' && (
              <div className="mt-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-mono-tabular gap-2">
                  <span className="text-[#3A5A2B] font-bold">
                    {masterScoopStage === 'ready'
                      ? '步驟 1/2：點擊或拖曳左側「茶棗／竹茶杓」挖取一匙茶粉'
                      : masterScoopStage === 'scooped'
                        ? '步驟 2/2：拖曳或點擊「金繼茶碗」上方，親手加入茶粉！'
                        : '輕敲碗沿落粉中…即將解鎖 SSR 濃韻'}
                  </span>
                  <strong className="text-[#3A5A2B] shrink-0">
                    {masterScoopStage === 'ready'
                      ? '0 / 2'
                      : masterScoopStage === 'scooped'
                        ? '1 / 2'
                        : '2 / 2'}
                  </strong>
                </div>
                <div className="h-2 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#3A5A2B] transition-transform duration-150 origin-left"
                    style={{
                      transform: `scaleX(${
                        masterScoopStage === 'ready'
                          ? 0.08
                          : masterScoopStage === 'scooped'
                            ? 0.55
                            : 1
                      })`,
                    }}
                  />
                </div>
                <div className="flex justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={onChooseThinTea}
                    className="pointer-events-auto h-9 px-3 rounded-lg bg-[#F5EFE2] hover:bg-[#EAE1CE] border border-[#5C4B34]/20 text-[#3B332A] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    改走薄茶流派（略過補粉）
                  </button>
                </div>
              </div>
            )}

            {/* Event 4 Controls: Cat Jump (Direct 3D Touch Petting Only — No Shortcut Button) */}
            {activeEvent.id === 'cat_jump' && (
              <div className="mt-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-tabular">
                  <span className="text-[#4B4135]">
                    直接點擊或輕撫桌面上的三花店貓「茶丸」（目標 3 下）
                  </span>
                  <strong className="text-[#C43B2B]">{craft.catPets} / 3</strong>
                </div>
                <div className="h-2 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
                  <div
                    className="h-full bg-[#D97B48] transition-transform duration-150 origin-left"
                    style={{ transform: `scaleX(${craft.catPets / 3})` }}
                  />
                </div>
              </div>
            )}

            {/* Event 5 Controls: Too Diluted (Under-sifted powder) */}
            {activeEvent.id === 'diluted' && (
              <div className="mt-3.5 space-y-2.5">
                <div className="rounded-lg bg-[#DCE8D3]/70 border border-[#7C9A69]/35 px-3 py-2 text-xs text-[#314428] flex items-center justify-between">
                  <span>目前過篩粉量偏低，茶湯色澤明顯淡白稀釋</span>
                  <strong className="font-mono-tabular text-[#B26B18] shrink-0 ml-2">
                    {Math.round(craft.siftProgress)}%
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onChooseDilutedRescue}
                    className="flex-1 h-10 rounded-lg bg-[#3A5A2B] hover:bg-[#2D4721] text-[#FAF7F0] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    返回補篩茶粉
                  </button>
                  <button
                    type="button"
                    onClick={onChooseAcceptDiluted}
                    className="flex-1 h-10 rounded-lg bg-[#EFE7D6] hover:bg-[#E4D9C1] border border-[#5C4B34]/25 text-[#3B332A] text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    就這樣泡（太稀釋）
                  </button>
                </div>
              </div>
            )}
          </div>

          <div />
        </div>
      )}
    </>
  );
};
