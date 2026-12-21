import React, { useState } from 'react';
import { BookOpen, Check, Copy, Download, Eye, EyeOff, RotateCcw, Sun } from 'lucide-react';
import { LIGHTING_PRESETS, getBaseById, getTeaById } from '../game/data';
import type {
  AppraisalResult,
  CraftState,
  LightingMood,
  OrderSettlement,
} from '../game/types';

interface ResultViewProps {
  appraisal: AppraisalResult;
  craft: CraftState;
  settlement: OrderSettlement | null;
  lightingMood: LightingMood;
  onChangeLighting: (mood: LightingMood) => void;
  onPlayAgain: () => void;
  onReturnTitle: () => void;
  onOpenEncyclopedia: () => void;
  capture3DSnapshot: () => string | null;
}

export const ResultView: React.FC<ResultViewProps> = ({
  appraisal,
  craft,
  settlement,
  lightingMood,
  onChangeLighting,
  onPlayAgain,
  onReturnTitle,
  onOpenEncyclopedia,
  capture3DSnapshot,
}) => {
  const [pureInspect, setPureInspect] = useState(false);
  const [copied, setCopied] = useState(false);

  const tea = getTeaById(craft.teaId);
  const base = getBaseById(craft.baseId);

  const handleCopyText = async () => {
    const lowNote = appraisal.lowScoreEvent ? `\n突發狀況：${appraisal.lowScoreEvent.title}` : '';
    const text = `【今日抹茶研究所｜茶室鑑定】\n特調名稱：${appraisal.drink.name}（${appraisal.drink.rarity}）\n茶道評級：${appraisal.grade} · ${appraisal.totalScore} 分｜${appraisal.title}${lowNote}\n配方：${tea.name} × ${base.name}\n風味筆記：${appraisal.drink.tastingNote}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleExportPng = () => {
    const snapUrl = capture3DSnapshot();
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Washi magazine paper background
    ctx.fillStyle = '#FAF7F0';
    ctx.fillRect(0, 0, 960, 1200);

    // Outer hairline frame
    ctx.strokeStyle = '#C9BFA9';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, 904, 1144);

    // Header
    ctx.fillStyle = '#6D6252';
    ctx.font = '600 20px sans-serif';
    ctx.fillText('KYOTO MATCHA LAB · 今日抹茶研究所', 58, 84);

    ctx.fillStyle = '#1F241D';
    ctx.font = '700 44px serif';
    ctx.fillText(appraisal.drink.name, 58, 144);

    ctx.fillStyle = '#5C5042';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(`${appraisal.drink.englishTitle} · ${appraisal.drink.rarity} 級特調`, 58, 180);

    // Vermilion Stamp
    ctx.strokeStyle = '#C43B2B';
    ctx.lineWidth = 5;
    ctx.strokeRect(775, 58, 122, 122);
    ctx.fillStyle = '#C43B2B';
    ctx.font = '900 46px serif';
    ctx.textAlign = 'center';
    ctx.fillText(appraisal.grade, 836, 122);
    ctx.font = '700 20px monospace';
    ctx.fillText(`${appraisal.totalScore} PT`, 836, 158);
    ctx.textAlign = 'left';

    const drawFooter = () => {
      // Formula & Tasting Note
      ctx.fillStyle = '#24211C';
      ctx.font = '700 24px serif';
      ctx.fillText(`職人稱號：${appraisal.title}`, 58, 876);

      ctx.fillStyle = '#5C5042';
      ctx.font = '500 20px sans-serif';
      ctx.fillText(`茶粉：${tea.name}   ·   基底：${base.name}`, 58, 916);
      ctx.fillText(appraisal.drink.tastingNote, 58, 954);

      // 4 Score Metrics
      const metrics = [
        ['粉質細緻', `${appraisal.powderFineness}`],
        ['水溫比例', `${appraisal.waterRatio}`],
        ['茶沫綿密', `${appraisal.foamDensity}`],
        ['漸層美學', `${appraisal.layerAesthetics}`],
      ];
      metrics.forEach(([label, val], i) => {
        const x = 58 + i * 218;
        const num = Number(val);
        ctx.fillStyle = '#EFE9DA';
        ctx.fillRect(x, 996, 196, 112);
        ctx.fillStyle = '#6D6252';
        ctx.font = '500 18px sans-serif';
        ctx.fillText(label, x + 20, 1036);
        ctx.fillStyle = num < 55 ? '#C43B2B' : '#3A5A2B';
        ctx.font = '700 38px monospace';
        ctx.fillText(val, x + 20, 1086);
      });

      const link = document.createElement('a');
      link.download = `matcha-lab-${appraisal.drink.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };

    if (snapUrl) {
      const img = new Image();
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(58, 214, 844, 608);
        ctx.clip();
        const scale = Math.max(844 / img.width, 608 / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, 58 + (844 - dw) / 2, 214 + (608 - dh) / 2, dw, dh);
        ctx.restore();
        ctx.strokeStyle = '#D6CEBC';
        ctx.lineWidth = 2;
        ctx.strokeRect(58, 214, 844, 608);
        drawFooter();
      };
      img.onerror = drawFooter;
      img.src = snapUrl;
    } else {
      drawFooter();
    }
  };

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-4 sm:p-6">
      {/* Top Lighting Mood Switcher & Pure Inspection Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto washi-panel rounded-lg p-1 flex items-center gap-1">
          <Sun className="w-4 h-4 text-[#8C6B4A] ml-2 mr-1 shrink-0" />
          {LIGHTING_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangeLighting(preset.id)}
              className={`px-2.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                lightingMood === preset.id
                  ? 'bg-[#3A5A2B] text-[#FAF7F0]'
                  : 'text-[#4A4136] hover:bg-[#EFE9DA]'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPureInspect((v) => !v)}
            className="washi-panel h-10 px-3.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-[#24211C] hover:bg-[#FAF6EC] cursor-pointer whitespace-nowrap"
          >
            {pureInspect ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            <span>{pureInspect ? '顯示鑑定卡' : '純淨鑑賞'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenEncyclopedia}
            className="washi-panel h-10 px-3.5 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-[#24211C] hover:bg-[#FAF6EC] cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4 text-[#3A5A2B]" />
            <span>圖鑑冊</span>
          </button>
        </div>
      </div>

      {/* Pure inspection hint */}
      {pureInspect && (
        <div className="pointer-events-none self-center washi-panel px-4 py-1.5 rounded-lg text-xs text-[#4A4136]">
          拖曳畫面可 360° 旋轉鑑賞切子玻璃杯，滾輪／雙指可縮放檢視
        </div>
      )}

      {/* Magazine Appraisal Card */}
      {!pureInspect && (
        <div className="pointer-events-auto washi-panel-strong rounded-xl p-4 sm:p-5 max-w-xl w-full self-center sm:self-start max-h-[68vh] overflow-y-auto washi-scroll">
          {/* Header + Vermilion Stamp */}
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs text-[#6D6252] flex items-center gap-2">
                <span className="font-mono-tabular font-bold text-[#C43B2B]">
                  {appraisal.drink.rarity}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{appraisal.title}</span>
              </div>
              <h2 className="font-serif-editorial text-xl sm:text-2xl font-black text-[#1F241D] mt-0.5">
                {appraisal.drink.name}
              </h2>
              <p className="text-xs text-[#5C5042] mt-1 leading-relaxed">
                {appraisal.drink.description}
              </p>
            </div>

            <div className="vermilion-seal rounded-md px-3 py-2 text-center shrink-0">
              <div className="font-serif-editorial text-2xl font-black leading-none">
                {appraisal.grade}
              </div>
              <div className="font-mono-tabular text-xs font-bold mt-1">
                {appraisal.totalScore} 分
              </div>
            </div>
          </div>

          {/* Low-Score Event Banner (when totalScore < 55) */}
          {appraisal.lowScoreEvent && (
            <div className="mt-3 rounded-lg px-3.5 py-2.5 bg-[#C43B2B]/12 border border-[#C43B2B]/40 flex items-start gap-2.5">
              <span className="text-xl leading-none shrink-0" aria-hidden="true">
                {appraisal.lowScoreEvent.icon}
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-xs font-bold text-[#8E2418]">
                    {appraisal.lowScoreEvent.title}
                  </span>
                  <span className="font-mono-tabular text-[10px] font-bold text-[#C43B2B]">
                    {appraisal.lowScoreEvent.subtitle}
                  </span>
                </div>
                <p className="text-[11px] text-[#58221B] mt-0.5 leading-relaxed">
                  {appraisal.lowScoreEvent.description}
                </p>
              </div>
            </div>
          )}

          {/* Master Order Settlement Banner (if challenge mode) */}
          {settlement && (
            <div
              className={`mt-3 rounded-lg px-3 py-2 text-xs border flex items-center justify-between gap-2 ${
                settlement.success
                  ? 'bg-[#3A5A2B]/10 border-[#3A5A2B]/35 text-[#1F3715]'
                  : 'bg-[#C43B2B]/10 border-[#C43B2B]/35 text-[#581912]'
              }`}
            >
              <span className="font-semibold">{settlement.reason}</span>
              <span className="font-mono-tabular font-bold whitespace-nowrap">
                +{settlement.coinsEarned} 金幣 · 連勝 {settlement.newCombo}
              </span>
            </div>
          )}

          {/* 4-Dimension Scores */}
          <div className="mt-3.5 grid grid-cols-4 gap-2 text-center">
            {[
              { label: '粉質細緻', val: appraisal.powderFineness },
              { label: '水溫比例', val: appraisal.waterRatio },
              { label: '茶沫綿密', val: appraisal.foamDensity },
              { label: '漸層美學', val: appraisal.layerAesthetics },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-[#F6F1E5] rounded-lg py-2 px-1 border border-[#5C4B34]/12"
              >
                <div className="text-[10px] text-[#6D6252]">{item.label}</div>
                <div
                  className={`font-mono-tabular text-base font-bold mt-0.5 ${
                    item.val < 55 ? 'text-[#C43B2B]' : 'text-[#3A5A2B]'
                  }`}
                >
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-3 text-[11px] text-[#5C5042] border-t border-[#5C4B34]/12 pt-2.5">
            配方：{tea.name} × {base.name} · 水位判定：{appraisal.waterZoneLabel}
          </div>

          {/* Export & Replay Actions */}
          <div className="mt-3.5 grid grid-cols-2 sm:flex sm:items-center gap-2">
            <button
              type="button"
              onClick={handleExportPng}
              className="h-10 px-3 rounded-lg bg-[#F5EFE2] hover:bg-[#EAE1CE] border border-[#5C4B34]/20 text-[#24211C] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>下載雜誌卡 PNG</span>
            </button>

            <button
              type="button"
              onClick={handleCopyText}
              className="h-10 px-3 rounded-lg bg-[#F5EFE2] hover:bg-[#EAE1CE] border border-[#5C4B34]/20 text-[#24211C] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#3A5A2B]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '已複製文案' : '複製分享文案'}</span>
            </button>

            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="h-10 px-4 rounded-lg bg-[#3A5A2B] hover:bg-[#2E4921] text-[#FAF7F0] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap sm:flex-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>再刷一碗</span>
            </button>

            <button
              type="button"
              onClick={onReturnTitle}
              className="h-10 px-3 rounded-lg bg-[#24211C] hover:bg-[#3A352D] text-[#FAF7F0] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              主選單
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
