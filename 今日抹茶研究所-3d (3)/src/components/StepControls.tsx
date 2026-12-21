import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Droplets, Hand, Sparkles } from 'lucide-react';
import { BASE_LIQUIDS, TEA_POWDERS, TOPPINGS } from '../game/data';
import { LOW_SIFT_THRESHOLD, evaluateWaterZone } from '../game/rules';
import type { BaseId, CraftState, CraftStep, TeaPowderId, ToppingId } from '../game/types';

interface StepControlsProps {
  step: CraftStep;
  craft: CraftState;
  isPouringWater: boolean;
  isPouringMatcha: boolean;
  siftSneezeNotice: boolean;
  onSelectTea: (id: TeaPowderId) => void;
  onTapSifter: () => void;
  onStartPourWater: () => void;
  onStopPourWater: () => void;
  onAdvanceStep: () => void;
  onQuickWhiskStroke: () => void;
  onSelectBase: (id: BaseId) => void;
  onToggleTopping: (id: ToppingId) => void;
  onStartPourMatcha: () => void;
  onStopPourMatcha: () => void;
  onFinishDrink: () => void;
}

const STEP_LABELS = [
  { num: 1, title: '篩粉' },
  { num: 2, title: '控溫注水' },
  { num: 3, title: '點茶' },
  { num: 4, title: '特調擺盤' },
];

export const StepControls: React.FC<StepControlsProps> = ({
  step,
  craft,
  isPouringWater,
  isPouringMatcha,
  siftSneezeNotice,
  onSelectTea,
  onTapSifter,
  onStartPourWater,
  onStopPourWater,
  onAdvanceStep,
  onQuickWhiskStroke,
  onSelectBase,
  onToggleTopping,
  onStartPourMatcha,
  onStopPourMatcha,
  onFinishDrink,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const waterEval = evaluateWaterZone(craft.waterLevel);
  const eventBlocking = craft.triggeredEvent !== null && !craft.eventResolved;

  return (
    <div className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(900px,95vw)] pointer-events-none flex flex-col items-center">
      {/* Collapse / Expand Toggle */}
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        aria-expanded={!collapsed}
        className="pointer-events-auto washi-panel px-3.5 py-1 rounded-t-lg border-b-0 text-xs font-medium text-[#4A4136] flex items-center gap-1.5 hover:bg-[#FAF6EC] cursor-pointer"
      >
        {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{collapsed ? '展開操作檯' : '收合操作檯'}</span>
      </button>

      {!collapsed && (
        <div
          className={`pointer-events-auto washi-panel-strong w-full rounded-xl ${
            step === 4 ? 'p-3 sm:p-3.5' : 'p-3.5 sm:p-4'
          }`}
        >
          {/* Step Progress Strip */}
          <div
            className={`flex items-center justify-between gap-2 border-b border-[#5C4B34]/12 text-xs ${
              step === 4 ? 'pb-2 mb-2' : 'pb-2.5 mb-3'
            }`}
          >
            <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto">
              {STEP_LABELS.map((item) => {
                const active = item.num === step;
                const done = item.num < step;
                return (
                  <div
                    key={item.num}
                    className={`flex items-center gap-1.5 whitespace-nowrap ${
                      active
                        ? 'text-[#3A5A2B] font-bold'
                        : done
                          ? 'text-[#6D6252]'
                          : 'text-[#A09483]'
                    }`}
                  >
                    <span className="font-mono-tabular">0{item.num}.</span>
                    <span>{item.title}</span>
                  </div>
                );
              })}
            </div>

            {step === 3 && (
              <div className="flex items-center gap-3 whitespace-nowrap">
                {craft.whiskCombo >= 3 && (
                  <span className="font-mono-tabular text-xs font-bold text-[#3A5A2B]">
                    W 字連擊 ×{craft.whiskCombo}
                  </span>
                )}
                <span
                  className={`font-mono-tabular text-xs font-bold ${
                    craft.whiskTimeLeft <= 6 ? 'text-[#C43B2B] animate-pulse' : 'text-[#C43B2B]'
                  }`}
                >
                  點茶倒數 {Math.ceil(craft.whiskTimeLeft)}s
                </span>
              </div>
            )}
          </div>

          {/* STEP 1: Sifting */}
          {step === 1 && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {TEA_POWDERS.map((tea) => {
                  const selected = craft.teaId === tea.id;
                  return (
                    <button
                      key={tea.id}
                      type="button"
                      onClick={() => onSelectTea(tea.id)}
                      className={`text-left rounded-lg p-2.5 border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#3A5A2B]/12 border-[#3A5A2B] text-[#1E3315]'
                          : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#494035] hover:border-[#5C4B34]/40'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full shrink-0 border border-black/15"
                          style={{ backgroundColor: tea.powderColor }}
                        />
                        <span className="text-xs font-bold truncate">{tea.name}</span>
                      </div>
                      <p className="text-[10px] text-[#6A5E4E] truncate mt-0.5">{tea.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between text-xs mb-1 gap-2">
                    <span
                      className={
                        siftSneezeNotice
                          ? 'text-[#C43B2B] font-bold'
                          : craft.siftProgress < LOW_SIFT_THRESHOLD
                            ? 'text-[#B26B18] font-semibold'
                            : 'text-[#4B4135]'
                      }
                    >
                      {siftSneezeNotice
                        ? '哈啾！篩太多茶粉飄散了，店貓「茶丸」被嗆到打噴嚏 🤧'
                        : craft.siftProgress >= 100
                          ? '已達理想細緻度（再繼續篩粉會飄散嗆到店貓喔！）'
                          : craft.siftProgress < LOW_SIFT_THRESHOLD
                            ? '粉量偏少！現在直接注水將觸發「茶湯嚴重稀釋」事件'
                            : '過篩進度（可直接點擊空白處、輕敲或左右拖曳 3D 茶篩，拖曳過快會產生結塊）'}
                    </span>
                    <span
                      className={`font-mono-tabular font-bold shrink-0 ${
                        craft.siftProgress < LOW_SIFT_THRESHOLD ? 'text-[#B26B18]' : 'text-[#3A5A2B]'
                      }`}
                    >
                      {Math.round(craft.siftProgress)}%
                      {craft.initialClumps > 0 && (
                        <span className="text-[#C43B2B] ml-2">
                          結塊 {craft.initialClumps} 顆
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden relative">
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-[#B26B18]/70 z-10"
                      style={{ left: `${LOW_SIFT_THRESHOLD}%` }}
                    />
                    <div
                      className={`h-full transition-transform duration-100 origin-left ${
                        craft.siftProgress < LOW_SIFT_THRESHOLD ? 'bg-[#C98A2E]' : 'bg-[#5C8A38]'
                      }`}
                      style={{ transform: `scaleX(${craft.siftProgress / 100})` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onTapSifter}
                    className="h-11 px-4 rounded-lg bg-[#D4A94A] hover:bg-[#C39638] text-[#231B0E] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {craft.siftProgress >= 100 ? '繼續抖動茶篩' : '輕敲黃銅茶篩'}
                  </button>
                  <button
                    type="button"
                    onClick={onAdvanceStep}
                    className={`h-11 px-4 rounded-lg font-bold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                      craft.siftProgress < LOW_SIFT_THRESHOLD
                        ? 'bg-[#B26B18] hover:bg-[#955812] text-[#FAF7F0]'
                        : 'bg-[#3A5A2B] hover:bg-[#2E4921] text-[#FAF7F0]'
                    }`}
                  >
                    {craft.siftProgress < LOW_SIFT_THRESHOLD
                      ? '略少粉注水（稀釋）'
                      : '下一步：80°C 注水'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: 80°C Pouring */}
          {step === 2 && (
            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span
                    className={`font-semibold ${
                      waterEval.zone === 'golden'
                        ? 'text-[#3A5A2B]'
                        : waterEval.zone === 'warning' || waterEval.zone === 'overflow'
                          ? 'text-[#C43B2B]'
                          : 'text-[#5A4F40]'
                    }`}
                  >
                    {waterEval.label} — {waterEval.hint}
                  </span>
                  <span className="font-mono-tabular font-bold text-[#1F241D]">
                    水位 {Math.round(craft.waterLevel)}%
                  </span>
                </div>

                {/* Multi-zone Water Gauge */}
                <div className="relative h-3 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
                  {/* Golden Zone Highlight Marker (45% to 70%) */}
                  <div
                    className="absolute top-0 bottom-0 bg-[#3A5A2B]/25 border-x border-[#3A5A2B]/60"
                    style={{ left: '45%', width: '25%' }}
                  />
                  {/* Overflow Threshold Marker (78%) */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-[#C43B2B]"
                    style={{ left: '78%' }}
                  />
                  <div
                    className={`h-full transition-transform duration-75 origin-left ${
                      waterEval.zone === 'overflow' || waterEval.zone === 'warning'
                        ? 'bg-[#C43B2B]'
                        : waterEval.zone === 'golden'
                          ? 'bg-[#3A5A2B]'
                          : 'bg-[#6F8F54]'
                    }`}
                    style={{ transform: `scaleX(${Math.min(1, craft.waterLevel / 100)})` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-[#786B59] font-mono-tabular mt-1">
                  <span>0%</span>
                  <span>45% 黃金區</span>
                  <span>70%</span>
                  <span className="text-[#C43B2B]">78% 失控線</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onPointerDown={onStartPourWater}
                  onPointerUp={onStopPourWater}
                  onPointerLeave={onStopPourWater}
                  onPointerCancel={onStopPourWater}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') onStartPourWater();
                  }}
                  onKeyUp={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') onStopPourWater();
                  }}
                  disabled={eventBlocking || craft.waterLevel >= 98}
                  className={`flex-1 h-12 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    isPouringWater
                      ? 'bg-[#2C4720] text-[#FAF7F0]'
                      : 'bg-[#3A5A2B] hover:bg-[#2F4B22] disabled:opacity-40 text-[#FAF7F0]'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                  <span>
                    {isPouringWater ? '正在注入 80°C 熱水…' : '長按空白處或按鈕注水（80°C 細口壺）'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onAdvanceStep}
                  disabled={craft.waterLevel < 10 || eventBlocking}
                  className="h-12 px-5 rounded-lg bg-[#24211C] hover:bg-[#3A352D] disabled:opacity-40 text-[#FAF7F0] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  進入點茶
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: W-Stroke Whisking Challenge */}
          {step === 3 && (
            <div className="space-y-2.5">
              {/* Wrist Cadence Sweet-Spot Gauge */}
              <div>
                <div className="flex items-center justify-between text-[11px] mb-1">
                  <span
                    className={`font-semibold ${
                      craft.whiskZone === 'sweet'
                        ? 'text-[#3A5A2B]'
                        : craft.whiskZone === 'splash'
                          ? 'text-[#C43B2B]'
                          : 'text-[#5A4F40]'
                    }`}
                  >
                    {craft.whiskFinished
                      ? '點茶時間到！可進入特調擺盤'
                      : craft.whiskZone === 'sweet'
                        ? '黃金 W 節奏！穩定點擊或滑動打出細緻茶沫'
                        : craft.whiskZone === 'splash'
                          ? '力道過猛！稍放慢點擊或滑動速度即可恢復'
                          : craft.whiskZone === 'slow'
                            ? '速度偏慢，輕快點擊或來回滑動進入黃金區'
                            : '點擊空白處、按下按鈕，或在碗內滑動皆可點茶'}
                  </span>
                  <span className="font-mono-tabular text-[#6E6253] hidden sm:inline">
                    目標綿密度 ≥ 45%
                  </span>
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
                  {/* Sweet-spot cadence zone (22% to 86%) */}
                  <div
                    className="absolute top-0 bottom-0 bg-[#3A5A2B]/25 border-x border-[#3A5A2B]/65"
                    style={{ left: '22%', width: '64%' }}
                  />
                  {/* Splash danger threshold */}
                  <div
                    className="absolute top-0 bottom-0 right-0 bg-[#C43B2B]/18 border-l border-[#C43B2B]/60"
                    style={{ width: '14%' }}
                  />
                  {/* Live wrist intensity indicator */}
                  <div
                    className={`absolute top-0 bottom-0 w-2.5 -ml-1.25 rounded-full transition-all duration-100 ${
                      craft.whiskZone === 'sweet'
                        ? 'bg-[#3A5A2B]'
                        : craft.whiskZone === 'splash'
                          ? 'bg-[#C43B2B]'
                          : 'bg-[#8C6B4A]'
                    }`}
                    style={{ left: `${Math.min(98, Math.max(2, craft.whiskIntensity))}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-[#786B59] font-mono-tabular mt-0.5">
                  <span>過慢</span>
                  <span className="text-[#3A5A2B] font-semibold">黃金 W 節奏區</span>
                  <span className="text-[#C43B2B]">過猛易濺湯</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-[#F8F4EA] rounded-lg p-2 border border-[#5C4B34]/12">
                  <div className="text-[10px] text-[#6E6253]">茶沫綿密度</div>
                  <div className="font-mono-tabular text-base font-bold text-[#3A5A2B]">
                    {Math.round(craft.foamDensity)}%
                  </div>
                </div>
                <div className="bg-[#F8F4EA] rounded-lg p-2 border border-[#5C4B34]/12">
                  <div className="text-[10px] text-[#6E6253]">茶湯均勻度</div>
                  <div className="font-mono-tabular text-base font-bold text-[#24211C]">
                    {Math.round(craft.uniformity)}%
                  </div>
                </div>
                <div className="bg-[#F8F4EA] rounded-lg p-2 border border-[#5C4B34]/12">
                  <div className="text-[10px] text-[#6E6253]">剩餘結塊</div>
                  <div
                    className={`font-mono-tabular text-base font-bold ${
                      craft.remainingClumps > 0 ? 'text-[#C43B2B]' : 'text-[#3A5A2B]'
                    }`}
                  >
                    {craft.remainingClumps} 顆
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                <button
                  type="button"
                  onClick={onQuickWhiskStroke}
                  disabled={craft.whiskFinished}
                  className="flex-1 h-11 rounded-lg bg-[#8C6B4A] hover:bg-[#75573B] disabled:opacity-45 text-[#FAF7F0] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Hand className="w-4 h-4" />
                  <span>點擊空白處或此按鈕點茶（亦可於茶碗滑動）</span>
                </button>

                <button
                  type="button"
                  onClick={onAdvanceStep}
                  className={`h-11 px-5 rounded-lg font-bold text-sm transition-colors cursor-pointer whitespace-nowrap ${
                    craft.foamDensity < 45 && !craft.whiskFinished
                      ? 'bg-[#8C5B2B] hover:bg-[#704720] text-[#FAF7F0]'
                      : 'bg-[#3A5A2B] hover:bg-[#2D4721] text-[#FAF7F0]'
                  }`}
                >
                  {craft.foamDensity < 45 && !craft.whiskFinished
                    ? '茶沫不足 → 仍進特調'
                    : '完成點茶 → 特調'}
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Specialty Layered Plating */}
          {step === 4 && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {/* 6 Bases */}
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-[#5C5042] mb-1">
                    點按加入基底液體（6 款）
                  </div>
                  <div className="flex md:grid md:grid-cols-3 gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
                    {BASE_LIQUIDS.map((base) => {
                      const selected = craft.baseId === base.id;
                      return (
                        <button
                          key={base.id}
                          type="button"
                          onClick={() => onSelectBase(base.id)}
                          className={`shrink-0 md:shrink px-2.5 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#3A5A2B]/12 border-[#3A5A2B] text-[#1E3315] font-bold'
                              : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#494035]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                              style={{ backgroundColor: base.color }}
                            />
                            <span className="text-[11px] whitespace-nowrap md:truncate">
                              {base.name}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 8 Toppings (Max 3) */}
                <div className="min-w-0">
                  <div className="flex items-center justify-between text-[11px] text-[#5C5042] mb-1">
                    <span className="font-semibold">點綴 3D 立體配料（最多 3 款）</span>
                    <span className="font-mono-tabular font-bold text-[#3A5A2B]">
                      已選 {craft.toppings.length}/3
                    </span>
                  </div>
                  <div className="flex md:grid md:grid-cols-4 gap-1.5 overflow-x-auto pb-0.5 md:pb-0">
                    {TOPPINGS.map((top) => {
                      const active = craft.toppings.includes(top.id);
                      return (
                        <button
                          key={top.id}
                          type="button"
                          onClick={() => onToggleTopping(top.id)}
                          className={`shrink-0 md:shrink px-2.5 md:px-2 py-1.5 rounded-lg border text-[11px] text-center transition-colors cursor-pointer whitespace-nowrap md:truncate ${
                            active
                              ? 'bg-[#C43B2B]/12 border-[#C43B2B] text-[#541710] font-bold'
                              : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#4E4438]'
                          }`}
                        >
                          {top.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Pour Matcha & Complete */}
              <div className="flex items-center justify-between gap-2.5 pt-0.5">
                <button
                  type="button"
                  onPointerDown={onStartPourMatcha}
                  onPointerUp={onStopPourMatcha}
                  onPointerLeave={onStopPourMatcha}
                  onPointerCancel={onStopPourMatcha}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') onStartPourMatcha();
                  }}
                  onKeyUp={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') onStopPourMatcha();
                  }}
                  disabled={craft.pourProgress >= 100}
                  className={`flex-1 h-11 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    isPouringMatcha
                      ? 'bg-[#2C4720] text-[#FAF7F0]'
                      : 'bg-[#3A5A2B] hover:bg-[#2E4921] disabled:opacity-45 text-[#FAF7F0]'
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {craft.pourProgress >= 100
                      ? '翡翠漸層已傾倒完成'
                      : `長按傾倒茶碗（漸層 ${Math.round(craft.pourProgress)}%）`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onFinishDrink}
                  className="h-11 px-5 rounded-lg bg-[#C43B2B] hover:bg-[#A83022] text-[#FAF7F0] font-bold text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  {craft.pourProgress < 60 ? '提前完成鑑定' : '完成特調鑑定'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
