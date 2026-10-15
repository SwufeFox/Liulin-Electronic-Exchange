"use client";

import { useState } from "react";

export function LiulinIndexTicker() {
  const [showDetail, setShowDetail] = useState(false);

  return (
    <div className="relative inline-block">
      <div
        onClick={() => setShowDetail((prev) => !prev)}
        className="group inline-flex items-center gap-2 rounded-[4px] border border-border bg-background-subtle px-2.5 py-1 text-xs font-mono tabular-nums shadow-none backdrop-blur-xs transition-colors hover:border-primary/50 cursor-pointer select-none"
        title="点击查看柳林行情指数构成与撮合算法"
      >
        <span className="flex items-center gap-1 font-semibold text-foreground-strong">
          <span className="size-1.5 rounded-full bg-success animate-pulse-subtle" />
          <span>LLeeX 3000</span>
        </span>
        <span className="text-border-emphasis">·</span>
        <span className="font-bold text-foreground-intense">3,482.50</span>
        <span className="font-semibold text-success">
          ▲ +2.4%
        </span>
        <span className="hidden sm:inline text-border-emphasis">·</span>
        <span className="hidden sm:inline text-[11px] text-foreground-subtle">
          连续撮合中
        </span>
      </div>

      {showDetail ? (
        <div className="absolute right-0 top-full z-30 mt-2 w-72 rounded-[6px] border border-border bg-background-subtle p-3.5 shadow-xl animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between border-b border-border-muted pb-2">
            <span className="font-mono text-xs font-bold text-primary">
              柳林大盘指数 (LLeeX Index)
            </span>
            <span className="font-mono text-[10px] text-success font-semibold">
              BULLISH
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5 text-[11px]">
            <div className="flex justify-between font-mono">
              <span className="text-foreground-subtle">基准点位 (BASE)</span>
              <span className="font-semibold tabular-nums text-primary-strong dark:text-primary">3,000.00</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-foreground-subtle">当日 VWAP 均价</span>
              <span className="font-semibold text-foreground-strong">¥ 32.50 / 节</span>
            </div>
            <div className="flex justify-between font-mono">
              <span className="text-foreground-subtle">市场流动性深度</span>
              <span className="font-semibold text-success">充足 (TIER 1)</span>
            </div>
          </div>

          {/* 迷你走势波形 Sparkline */}
          <div className="mt-3 rounded border border-border-muted bg-background-muted/70 p-2">
            <div className="flex items-center justify-between font-mono text-[9px] text-foreground-subtle mb-1">
              <span>08:00 开盘</span>
              <span>12:00</span>
              <span>21:00 收盘</span>
            </div>
            <svg className="w-full h-7 stroke-success fill-none" viewBox="0 0 100 24">
              <polyline
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="0,20 15,18 30,19 45,13 60,15 75,9 90,7 100,5"
              />
            </svg>
          </div>

          <p className="mt-2.5 font-mono text-[10px] text-foreground-subtle text-center">
            按 ⌘K 打开指令终端直达实时盘口
          </p>
        </div>
      ) : null}
    </div>
  );
}
