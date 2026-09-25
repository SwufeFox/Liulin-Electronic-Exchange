"use client";

import { useState } from "react";

export function LiulinIndexTicker() {
  const [showDetail, setShowDetail] = useState(false);

  return (
    <div className="relative inline-block">
      <div
        onClick={() => setShowDetail((prev) => !prev)}
        className="group inline-flex items-center gap-2 rounded-[4px] border border-slate-200/75 bg-white/90 px-2.5 py-1 text-xs font-mono shadow-none backdrop-blur-xs transition-colors hover:border-primary/50 dark:border-white/[0.08] dark:bg-white/[0.03] cursor-pointer select-none"
        title="点击查看柳林行情指数构成与撮合算法"
      >
        <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-neutral-200">
          <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
          <span>LLeeX 3000</span>
        </span>
        <span className="text-slate-300 dark:text-neutral-700">·</span>
        <span className="font-bold text-slate-900 dark:text-white">3,482.50</span>
        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
          ▲ +2.4%
        </span>
        <span className="hidden sm:inline text-slate-300 dark:text-neutral-700">·</span>
        <span className="hidden sm:inline text-[11px] text-neutral-500 dark:text-neutral-400">
          连续撮合中
        </span>
      </div>

      {showDetail ? (
        <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-[6px] border border-slate-200 bg-white p-3.5 shadow-xl dark:border-white/[0.1] dark:bg-[#12141a] animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-white/[0.06]">
            <span className="font-mono text-xs font-bold text-primary dark:text-blue-400">
              柳林大盘指数 (LLeeX Index)
            </span>
            <span className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
              BULLISH
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5 text-[11px]">
            <div className="flex justify-between font-mono">
              <span className="text-neutral-400">基准点位 (BASE)</span>
              <span className="font-semibold text-neutral-700 dark:text-neutral-200">3,000.00</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-neutral-400">当日 VWAP 均价</span>
              <span className="font-semibold text-neutral-700 dark:text-neutral-200">¥ 32.50 / 节</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-neutral-400">市场流动性深度</span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">充足 (TIER 1)</span>
            </div>
          </div>

          {/* 迷你走势波形 Sparkline */}
          <div className="mt-3 rounded border border-slate-100 bg-slate-50/70 p-2 dark:border-white/[0.05] dark:bg-white/[0.02]">
            <div className="flex items-center justify-between font-mono text-[9px] text-neutral-400 mb-1">
              <span>08:00 开盘</span>
              <span>12:00</span>
              <span>21:00 收盘</span>
            </div>
            <svg className="w-full h-7 stroke-emerald-500 fill-none" viewBox="0 0 100 24">
              <polyline
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="0,20 15,18 30,19 45,13 60,15 75,9 90,7 100,5"
              />
            </svg>
          </div>

          <p className="mt-2.5 font-mono text-[10px] text-neutral-400 text-center">
            按 ⌘K 打开指令终端直达实时盘口
          </p>
        </div>
      ) : null}
    </div>
  );
}
