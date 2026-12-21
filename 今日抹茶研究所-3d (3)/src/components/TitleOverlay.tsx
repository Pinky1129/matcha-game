import React from 'react';
import { BookOpen, Volume2, VolumeX } from 'lucide-react';
import { ENCYCLOPEDIA_DRINKS, HOT_WATER_EVENTS } from '../game/data';
import { MASTER_ORDER_DURATION } from '../game/rules';
import type { GameMode, SaveData } from '../game/types';

interface TitleOverlayProps {
  selectedMode: GameMode;
  saveData: SaveData;
  muted: boolean;
  onSelectMode: (mode: GameMode) => void;
  onStartGame: (mode: GameMode) => void;
  onOpenEncyclopedia: () => void;
  onToggleMute: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({
  selectedMode,
  saveData,
  muted,
  onSelectMode,
  onStartGame,
  onOpenEncyclopedia,
  onToggleMute,
}) => {
  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-8">
      {/* Top Bar: Minimal Editorial Title Lockup & Audio/Book Utilities */}
      <div className="flex flex-col-reverse sm:flex-row sm:items-start justify-between gap-2.5 sm:gap-4">
        <div className="pointer-events-auto washi-panel rounded-xl px-4 py-3 sm:px-6 sm:py-5 max-w-md w-full sm:w-auto">
          <div className="flex items-center gap-3">
            {/* Custom inline SVG Kyoto Vermilion Crest */}
            <svg
              viewBox="0 0 40 40"
              className="w-9 h-9 sm:w-10 sm:h-10 shrink-0"
              aria-hidden="true"
            >
              <rect
                x="2"
                y="2"
                width="36"
                height="36"
                rx="4"
                fill="#C43B2B"
              />
              <rect
                x="5"
                y="5"
                width="30"
                height="30"
                rx="2"
                fill="none"
                stroke="#FAF7F0"
                strokeWidth="1.2"
              />
              <path
                d="M12 24 C12 29, 28 29, 28 24 L26 16 L14 16 Z"
                fill="none"
                stroke="#FAF7F0"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M16 12 Q20 9 24 12"
                fill="none"
                stroke="#FAF7F0"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs tracking-wider text-[#6D6252] font-medium truncate">
                京都職人茶室 · 五感手刷體驗
              </p>
              <h1 className="font-serif-editorial text-xl sm:text-3xl font-black tracking-tight text-[#1F241D] whitespace-nowrap">
                今日抹茶研究所
              </h1>
            </div>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-[#5C4B34]/15 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#594F41] font-mono-tabular">
            <span className="whitespace-nowrap">
              圖鑑 {saveData.unlockedDrinks.length}/{ENCYCLOPEDIA_DRINKS.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">
              事件 {saveData.unlockedEvents.length}/{HOT_WATER_EVENTS.length}
            </span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">金幣 {saveData.coins}</span>
            <span aria-hidden="true">·</span>
            <span className="whitespace-nowrap">最高連勝 {saveData.bestCombo}</span>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenEncyclopedia}
            aria-label="開啟特調圖鑑與事件冊"
            className="washi-panel h-10 sm:h-11 px-3.5 rounded-lg flex items-center gap-2 text-xs sm:text-sm font-medium text-[#2A2620] hover:bg-[#FAF6EC] transition-colors whitespace-nowrap cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-[#3A5A2B]" />
            <span>圖鑑冊</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? '開啟 ASMR 音效' : '靜音'}
            className="washi-panel h-10 w-10 sm:h-11 sm:w-11 rounded-lg flex items-center justify-center text-[#2A2620] hover:bg-[#FAF6EC] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4 text-[#3A5A2B]" />}
          </button>
        </div>
      </div>

      {/* Bottom Left/Center Mode Selector & Start CTA */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="pointer-events-auto washi-panel-strong rounded-xl p-4 sm:p-5 w-full max-w-lg">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectMode('zen')}
              className={`text-left rounded-lg p-3 border transition-colors cursor-pointer ${
                selectedMode === 'zen'
                  ? 'bg-[#3A5A2B]/10 border-[#3A5A2B] text-[#1D3014]'
                  : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#463E34] hover:border-[#5C4B34]/35'
              }`}
            >
              <div className="text-sm font-bold whitespace-nowrap">🌿 靜心特調</div>
              <p className="mt-1 text-xs leading-relaxed text-[#5F5548]">
                自由模式 · 無限時探索 {ENCYCLOPEDIA_DRINKS.length} 款特調與 {HOT_WATER_EVENTS.length} 大突發事件
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectMode('master')}
              className={`text-left rounded-lg p-3 border transition-colors cursor-pointer ${
                selectedMode === 'master'
                  ? 'bg-[#C43B2B]/10 border-[#C43B2B] text-[#4C1610]'
                  : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#463E34] hover:border-[#5C4B34]/35'
              }`}
            >
              <div className="text-sm font-bold whitespace-nowrap">🍵 職人接單</div>
              <p className="mt-1 text-xs leading-relaxed text-[#5F5548]">
                挑戰模式 · 限時 {MASTER_ORDER_DURATION} 秒接待 7 位茶客累積連勝
              </p>
            </button>
          </div>

          <div className="mt-3.5 flex items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartGame(selectedMode)}
              className="flex-1 h-12 rounded-lg bg-[#3A5A2B] hover:bg-[#2F4B22] text-[#FAF7F0] font-bold text-base tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              {selectedMode === 'zen' ? '入席靜心特調' : '開啟職人接單'}
            </button>
          </div>

          <p className="mt-2.5 text-[11px] text-[#6D6252] text-center">
            篩粉過篩 · 80°C 控溫注水 · W 字點茶 · 切子漸層特調（按 Enter 或空白鍵亦可開始）
          </p>
        </div>
      </div>
    </div>
  );
};
