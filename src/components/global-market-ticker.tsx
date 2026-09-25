"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRightIcon } from "@appica/icons-react";

export function GlobalMarketTicker() {
  const [showDetail, setShowDetail] = useState(false);

  const tickerItems = [
    { label: "LLeeX 3000", value: "3,482.50", change: "+2.4%", up: true },
    { label: "SWUFE COMPOSITE", value: "1,894.20", change: "+1.1%", up: true },
    { label: "代课期权 VWAP", value: "¥35.00/节", change: "撮合均价", up: true },
    { label: "高数真题指数", value: "982.00", change: "-0.8%", up: false },
    { label: "24H 撮合成交", value: "128 笔", change: "连续交易", up: true },
    { label: "流动性深度", value: "TIER 1", change: "充足", up: true },
    { label: "交割区域", value: "腾飞楼 · 格致楼 · 经世楼", change: "活跃", up: true },
  ];

  return (
    <aside aria-label="全校行情大盘指数" className="relative z-50 border-b border-white/[0.08] bg-[#050b16] text-slate-300 select-none overflow-hidden">
      <div className="mx-auto flex h-7 max-w-5xl items-center justify-between px-3 sm:px-6 font-mono text-[11px]">
        {/* 左侧主要指数（固定常驻锚点） */}
        <button
          type="button"
          onClick={() => setShowDetail((prev) => !prev)}
          className="group flex shrink-0 items-center gap-2 pr-4 border-r border-white/10 hover:text-white transition-colors cursor-pointer"
          title="点击查阅柳林大盘指数走势与撮合明细"
        >
          <span className="flex items-center gap-1 font-bold text-white">
            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="tracking-wider">LLeeX 3000</span>
          </span>
          <span className="font-extrabold text-white">3,482.50</span>
          <span className="font-semibold text-emerald-400 tracking-tight">▲ +2.4%</span>
          <span className="hidden sm:inline text-[9px] text-blue-300/60 uppercase">
            [大盘]
          </span>
        </button>

        {/* 中间：横向滚动或横向展开的金融行情磁带 (Ticker Tape) */}
        <div className="flex-1 overflow-hidden px-4 hidden md:flex items-center gap-6 text-[11px] text-slate-400">
          <div className="flex items-center gap-6 whitespace-nowrap animate-in fade-in duration-300">
            {tickerItems.slice(1).map((item) => (
              <div key={item.label} className="inline-flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">{item.label}</span>
                <span className="font-bold text-slate-200">{item.value}</span>
                <span
                  className={
                    item.up ? "text-emerald-400 font-semibold" : "text-rose-400 font-semibold"
                  }
                >
                  {item.change}
                </span>
                <span className="text-white/15">/</span>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧：状态指示器与快捷盘口直达 */}
        <div className="flex shrink-0 items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1 text-slate-300">
            <span className="inline-block size-1 rounded-full bg-emerald-500" />
            <span className="hidden sm:inline">连续撮合中</span>
          </span>
          <Link
            href="/substitute"
            className="hidden sm:inline-flex items-center gap-0.5 text-blue-400 hover:text-blue-300 transition-colors"
          >
            <span>期权盘口</span>
            <ArrowRightIcon className="size-2.5" />
          </Link>
        </div>
      </div>

      {/* 弹出的详细走势浮层 (保留原有 Sparkline) */}
      {showDetail ? (
        <div className="absolute left-4 top-8 z-50 w-72 rounded-[6px] border border-slate-700/80 bg-[#0d1527] p-3.5 shadow-2xl text-slate-200 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-mono text-xs font-bold text-blue-400">
              柳林大盘指数 (LLeeX Index)
            </span>
            <span className="font-mono text-[10px] text-emerald-400 font-semibold">
              BULLISH
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5 text-[11px] font-mono">
            <div className="flex justify-between">
              <span className="text-slate-400">基准点位 (BASE)</span>
              <span className="font-semibold text-white">3,000.00</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">当日 VWAP 均价</span>
              <span className="font-semibold text-emerald-400">¥ 32.50 / 节</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">市场流动性深度</span>
              <span className="font-semibold text-emerald-400">充足 (TIER 1)</span>
            </div>
          </div>

          <div className="mt-3 rounded border border-white/10 bg-white/[0.03] p-2">
            <div className="flex items-center justify-between font-mono text-[9px] text-slate-400 mb-1">
              <span>08:00 开盘</span>
              <span>12:00</span>
              <span>21:00 收盘</span>
            </div>
            <svg className="w-full h-7 stroke-emerald-400 fill-none" viewBox="0 0 100 24">
              <polyline
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="0,20 15,18 30,19 45,13 60,15 75,9 90,7 100,5"
              />
            </svg>
          </div>

          <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span>按 ⌘K 打开指令终端</span>
            <button
              type="button"
              onClick={() => setShowDetail(false)}
              className="text-slate-400 hover:text-white"
            >
              关闭 [ESC]
            </button>
          </div>
        </div>
      ) : null}
    </aside>
  );
}
