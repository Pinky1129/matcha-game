import React, { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { ENCYCLOPEDIA_DRINKS, HOT_WATER_EVENTS } from '../game/data';
import type { SaveData } from '../game/types';

interface EncyclopediaModalProps {
  saveData: SaveData;
  onClose: () => void;
}

export const EncyclopediaModal: React.FC<EncyclopediaModalProps> = ({
  saveData,
  onClose,
}) => {
  const [tab, setTab] = useState<'drinks' | 'events'>('drinks');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/45"
      role="dialog"
      aria-modal="true"
      aria-label="今日抹茶研究所圖鑑與事件冊"
    >
      <div className="washi-panel-strong rounded-xl w-full max-w-3xl max-h-[86vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#5C4B34]/15 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-editorial text-xl font-bold text-[#1F241D]">
              茶室手札 · 圖鑑與事件冊
            </h2>
            <p className="text-xs text-[#6D6252] font-mono-tabular mt-0.5">
              已收錄特調 {saveData.unlockedDrinks.length}/{ENCYCLOPEDIA_DRINKS.length} · 突發事件 {saveData.unlockedEvents.length}/{HOT_WATER_EVENTS.length} · 金幣 {saveData.coins} · 最高連勝 {saveData.bestCombo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="關閉圖鑑冊"
            className="h-10 w-10 rounded-lg border border-[#5C4B34]/15 flex items-center justify-center text-[#3E362C] hover:bg-[#EFE9DA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 pt-3 flex items-center gap-2 border-b border-[#5C4B34]/12 pb-3">
          <button
            type="button"
            onClick={() => setTab('drinks')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'drinks'
                ? 'bg-[#3A5A2B] text-[#FAF7F0]'
                : 'bg-[#F4EFE4] text-[#53493C] hover:bg-[#EAE1CE]'
            }`}
          >
            {ENCYCLOPEDIA_DRINKS.length} 款特調圖鑑（{saveData.unlockedDrinks.length}/{ENCYCLOPEDIA_DRINKS.length}）
          </button>
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              tab === 'events'
                ? 'bg-[#C43B2B] text-[#FAF7F0]'
                : 'bg-[#F4EFE4] text-[#53493C] hover:bg-[#EAE1CE]'
            }`}
          >
            {HOT_WATER_EVENTS.length} 大突發事件（{saveData.unlockedEvents.length}/{HOT_WATER_EVENTS.length}）
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto washi-scroll flex-1">
          {tab === 'drinks' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {ENCYCLOPEDIA_DRINKS.map((drink) => {
                const unlocked = saveData.unlockedDrinks.includes(drink.id);
                return (
                  <div
                    key={drink.id}
                    className={`rounded-lg p-3.5 border ${
                      unlocked
                        ? 'bg-[#FAF7F0] border-[#5C4B34]/20'
                        : 'bg-[#EFE9DA]/60 border-[#5C4B34]/10 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-[#C43B2B]">
                        {drink.rarity}
                      </span>
                      {!unlocked && <Lock className="w-3.5 h-3.5 text-[#8A7D6B]" />}
                    </div>
                    <h3 className="font-serif-editorial text-base font-bold text-[#1F241D] mt-1">
                      {unlocked ? drink.name : '未解鎖配方特調'}
                    </h3>
                    <p className="text-xs text-[#5E5244] mt-1 leading-relaxed">
                      {unlocked
                        ? drink.description
                        : '嘗試不同茶粉、基底、配料組合或觸發熱水失控事件來收錄。'}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HOT_WATER_EVENTS.map((ev) => {
                const unlocked = saveData.unlockedEvents.includes(ev.id);
                return (
                  <div
                    key={ev.id}
                    className={`rounded-lg p-4 border ${
                      unlocked
                        ? 'bg-[#FAF7F0] border-[#C43B2B]/30'
                        : 'bg-[#EFE9DA]/60 border-[#5C4B34]/12 opacity-80'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl">{ev.icon}</span>
                      <span className="text-xs font-semibold text-[#6D6252]">
                        {unlocked ? '已遭遇' : '未觸發'}
                      </span>
                    </div>
                    <h3 className="font-serif-editorial text-base font-bold text-[#1F241D] mt-1.5">
                      {unlocked
                        ? ev.title
                        : ev.id === 'diluted'
                          ? '篩粉不足突發事件'
                          : ev.id === 'low_score'
                            ? '低分評價突發事件'
                            : '熱水失控突發事件'}
                    </h3>
                    <p className="text-xs text-[#5E5244] mt-1 leading-relaxed">
                      {unlocked
                        ? ev.description
                        : ev.id === 'diluted'
                          ? '在步驟一過篩低於 45% 時直接進入注水即可觸發。'
                          : ev.id === 'low_score'
                            ? '完成茶飲且最終鑑定總分低於 55 分（B／C 級）時觸發。'
                            : '在步驟二控溫注水時超過 78% 滿水位線即可隨機觸發。'}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
