import React from 'react';
import { Check, Clock } from 'lucide-react';
import { getBaseById, getTeaById, getToppingById } from '../game/data';
import { MASTER_ORDER_DURATION, evaluateOrderProgress } from '../game/rules';
import type { CraftState, CustomerOrder } from '../game/types';

interface OrderTrackerProps {
  order: CustomerOrder;
  craft: CraftState;
  timeLeft: number;
  paused: boolean;
  combo: number;
}

export const OrderTracker: React.FC<OrderTrackerProps> = ({
  order,
  craft,
  timeLeft,
  paused,
  combo,
}) => {
  const check = evaluateOrderProgress(order, craft);
  const tea = getTeaById(order.teaId);
  const base = getBaseById(order.baseId);
  const topping = getToppingById(order.toppingId);

  const ratio = Math.max(0, Math.min(1, timeLeft / MASTER_ORDER_DURATION));
  const isUrgent = ratio <= 0.25;

  return (
    <div className="pointer-events-auto washi-panel rounded-xl px-3.5 py-2.5 max-w-xl w-full">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-[#6B5E4E]">
            <span className="font-bold text-sm text-[#1F241D] truncate">
              {order.customer.name}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate hidden sm:inline">{order.customer.role}</span>
            {combo > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular font-bold text-[#C43B2B] whitespace-nowrap">
                  連勝 {combo}
                </span>
              </>
            )}
          </div>
          <p className="text-[11px] text-[#5C5042] truncate mt-0.5">
            「{order.customer.quote}」
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 font-mono-tabular">
          <Clock className={`w-4 h-4 ${isUrgent ? 'text-[#C43B2B]' : 'text-[#3A5A2B]'}`} />
          <span
            className={`text-base font-bold ${
              isUrgent ? 'text-[#C43B2B]' : 'text-[#1F241D]'
            }`}
          >
            {Math.ceil(timeLeft)}s
          </span>
          {paused && (
            <span className="text-[10px] font-semibold text-[#C43B2B] ml-1">暫停</span>
          )}
        </div>
      </div>

      {/* Patience Countdown Bar */}
      <div className="mt-2 h-1.5 w-full rounded-full bg-[#5C4B34]/15 overflow-hidden">
        <div
          className={`h-full transition-transform duration-150 origin-left ${
            isUrgent ? 'bg-[#C43B2B]' : 'bg-[#3A5A2B]'
          }`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>

      {/* 4 Order Requirements Checklist */}
      <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
        <div
          className={`flex items-center gap-1 px-2 py-1 rounded border ${
            check.teaMatched
              ? 'bg-[#3A5A2B]/12 border-[#3A5A2B]/40 text-[#233E18] font-semibold'
              : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#5A5042]'
          }`}
        >
          {check.teaMatched && <Check className="w-3 h-3 shrink-0 text-[#3A5A2B]" />}
          <span className="truncate">{tea.name}</span>
        </div>

        <div
          className={`flex items-center gap-1 px-2 py-1 rounded border ${
            check.baseMatched
              ? 'bg-[#3A5A2B]/12 border-[#3A5A2B]/40 text-[#233E18] font-semibold'
              : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#5A5042]'
          }`}
        >
          {check.baseMatched && <Check className="w-3 h-3 shrink-0 text-[#3A5A2B]" />}
          <span className="truncate">{base.name}</span>
        </div>

        <div
          className={`flex items-center gap-1 px-2 py-1 rounded border ${
            check.toppingMatched
              ? 'bg-[#3A5A2B]/12 border-[#3A5A2B]/40 text-[#233E18] font-semibold'
              : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#5A5042]'
          }`}
        >
          {check.toppingMatched && <Check className="w-3 h-3 shrink-0 text-[#3A5A2B]" />}
          <span className="truncate">{topping.name}</span>
        </div>

        <div
          className={`flex items-center gap-1 px-2 py-1 rounded border font-mono-tabular ${
            check.foamMatched
              ? 'bg-[#3A5A2B]/12 border-[#3A5A2B]/40 text-[#233E18] font-semibold'
              : 'bg-[#F8F4EA] border-[#5C4B34]/15 text-[#5A5042]'
          }`}
        >
          {check.foamMatched && <Check className="w-3 h-3 shrink-0 text-[#3A5A2B]" />}
          <span className="truncate">茶沫 ≥ {order.minFoam}%</span>
        </div>
      </div>
    </div>
  );
};
