"use client";

import { useRouter } from "next/navigation";
import { TableCell, TableRow } from "@appica/ui-react/table";
import { cn } from "@/lib/cn";
import { formatSubstitutePrice, type SubSide } from "@/lib/substitute";

type SideSummary = {
  best: number | null;
  count: number;
};

type SlotSummary = {
  id: string;
  ticker: string;
  sessionLabel: string;
  periods: number;
};

function hrefFor(date: string, side: SubSide, slot: string, filterSide?: SubSide) {
  const params = new URLSearchParams({ date, side, slot });
  if (filterSide) params.set("filterSide", filterSide);
  return `/substitute?${params.toString()}`;
}

export function SubstituteMarketRow({
  date,
  side,
  slot,
  seek,
  take,
  selected,
  selectedFilterSide,
}: {
  date: string;
  side: SubSide;
  slot: SlotSummary;
  seek: SideSummary;
  take: SideSummary;
  selected: boolean;
  selectedFilterSide?: SubSide;
}) {
  const router = useRouter();
  const selectSlot = () => router.push(hrefFor(date, side, slot.id));
  const selectSide = (nextSide: SubSide) => router.push(hrefFor(date, nextSide, slot.id, nextSide));
  const empty = seek.count + take.count === 0;
  const isTradable = seek.best !== null && take.best !== null && seek.best >= take.best;
  const isNearMatch = !isTradable && seek.best !== null && take.best !== null && (take.best - seek.best <= 500);

  return (
    <TableRow
      highlighted={selected}
      tabIndex={0}
      aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节挂单`}
      onClick={selectSlot}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectSlot();
        }
      }}
      className={cn(
        "cursor-pointer border-b border-border/40 transition-colors focus-visible:outline-none",
        empty ? "h-7.5 sm:h-7.5" : "h-9 sm:h-8.5 font-medium",
        isTradable
          ? "bg-emerald-500/[0.08] hover:bg-emerald-500/[0.14] dark:bg-emerald-500/[0.16]"
          : isNearMatch
            ? "bg-amber-500/[0.05] hover:bg-amber-500/[0.1] dark:bg-amber-500/[0.1]"
            : selected
              ? "bg-primary/[0.08] font-medium"
              : "hover:bg-background-muted/40",
      )}
    >
      {/* 移动端紧凑求代课单元格（最高价 + 需求笔数） */}
      <TableCell className="p-0 text-left sm:hidden bg-sky-50/20 dark:bg-sky-950/10">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            selectSide("SEEK");
          }}
          className="flex h-10 w-full flex-col justify-center px-2.5 text-left transition-colors focus-visible:outline-none"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单`}
        >
          <span
            className={cn(
              "font-mono text-xs tabular-nums leading-tight",
              seek.best !== null
                ? selected && selectedFilterSide === "SEEK"
                  ? "font-bold text-sky-700 dark:text-sky-300 underline underline-offset-2"
                  : "font-semibold text-sky-700 dark:text-sky-300"
                : "text-foreground-subtle/30 tracking-widest font-normal"
            )}
          >
            {seek.best === null ? "--.--" : formatSubstitutePrice(seek.best)}
          </span>
          <span className="font-mono text-[9px] tabular-nums text-foreground-subtle/80 leading-tight">
            {seek.count ? `${seek.count} 笔买盘` : "无需求"}
          </span>
        </button>
      </TableCell>

      {/* 桌面端求代课最高价 (BID) */}
      <TableCell className="relative hidden p-0 text-left sm:table-cell bg-sky-50/15 dark:bg-sky-950/10 border-r border-border/30 overflow-hidden">
        {seek.count > 0 ? (
          <div
            className="absolute inset-y-0 left-0 bg-sky-500/10 pointer-events-none transition-all duration-300 dark:bg-sky-400/15"
            style={{ width: `${Math.min(seek.count * 30, 100)}%` }}
            title={`买盘深度: ${seek.count} 笔`}
          />
        ) : null}
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className={cn(
            "relative z-10 flex h-8.5 w-full items-center px-3 text-left font-mono text-[13px] tabular-nums transition-colors focus-visible:outline-none",
            seek.best !== null
              ? selected && selectedFilterSide === "SEEK"
                ? "font-bold text-sky-700 dark:text-sky-300 underline underline-offset-2"
                : "font-semibold text-sky-700 dark:text-sky-300"
              : "text-foreground-subtle/30 tracking-widest font-normal",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单`}
        >
          {seek.best === null ? "--.--" : formatSubstitutePrice(seek.best)}
        </button>
      </TableCell>

      {/* 桌面端求代课需求笔数 */}
      <TableCell className="hidden p-0 text-right sm:table-cell bg-sky-50/15 dark:bg-sky-950/10 border-r border-border/30">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className="flex h-8.5 w-full items-center justify-end px-3 font-mono text-[11px] tabular-nums text-foreground-subtle/80 transition-colors focus-visible:outline-none"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单，共 ${seek.count} 笔`}
        >
          {seek.count ? `${seek.count} 笔` : <span className="font-mono text-foreground-subtle/30">--</span>}
        </button>
      </TableCell>

      {/* 居中标的时段（中间中立基准轴） */}
      <TableCell className="text-center py-0.5 px-1 sm:px-2 border-x border-border/60 bg-slate-50/70 dark:bg-slate-900/50">
        <span className="inline-flex flex-col items-center leading-none">
          <span className="font-mono text-xs font-bold tabular-nums text-foreground-intense">{slot.ticker}</span>
          <span className="font-mono text-[9px] text-foreground-subtle/80 mt-0.5">{slot.sessionLabel} · {slot.periods}节</span>
          {isTradable ? (
            <span className="mt-1 inline-flex items-center gap-1 px-1 py-0.5 rounded-[2px] text-[9px] font-mono font-bold bg-emerald-100 text-emerald-800 border border-emerald-300/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700">
              <span className="size-1 rounded-full bg-emerald-500 animate-pulse" />
              可撮合
            </span>
          ) : isNearMatch ? (
            <span className="mt-0.5 inline-flex items-center px-1 py-0.2 rounded-[2px] text-[9px] font-medium bg-amber-100/90 text-amber-800 border border-amber-300/80 dark:bg-amber-950/60 dark:text-amber-300 font-mono">
              差 ¥{((take.best! - seek.best!) / 100).toFixed(0)}
            </span>
          ) : null}
        </span>
      </TableCell>

      {/* 移动端紧凑接代课单元格（最低价 + 供给笔数） */}
      <TableCell className="p-0 text-right sm:hidden bg-amber-50/20 dark:bg-amber-950/10">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            selectSide("TAKE");
          }}
          className="flex h-10 w-full flex-col items-end justify-center px-2.5 text-right transition-colors focus-visible:outline-none"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单`}
        >
          <span
            className={cn(
              "font-mono text-xs tabular-nums leading-tight",
              take.best !== null
                ? selected && selectedFilterSide === "TAKE"
                  ? "font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2"
                  : "font-semibold text-amber-800 dark:text-amber-300"
                : "text-foreground-subtle/30 tracking-widest font-normal"
            )}
          >
            {take.best === null ? "--.--" : formatSubstitutePrice(take.best)}
          </span>
          <span className="font-mono text-[9px] tabular-nums text-foreground-subtle/80 leading-tight">
            {take.count ? `${take.count} 笔卖盘` : "无供给"}
          </span>
        </button>
      </TableCell>

      {/* 桌面端接代课最低价 (ASK) */}
      <TableCell className="relative hidden p-0 text-right sm:table-cell bg-amber-50/15 dark:bg-amber-950/10 border-r border-border/30 overflow-hidden">
        {take.count > 0 ? (
          <div
            className="absolute inset-y-0 right-0 bg-amber-500/10 pointer-events-none transition-all duration-300 dark:bg-amber-400/15"
            style={{ width: `${Math.min(take.count * 30, 100)}%` }}
            title={`卖盘深度: ${take.count} 笔`}
          />
        ) : null}
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className={cn(
            "relative z-10 flex h-8.5 w-full items-center justify-end px-3 font-mono text-[13px] tabular-nums transition-colors focus-visible:outline-none",
            take.best !== null
              ? selected && selectedFilterSide === "TAKE"
                ? "font-bold text-amber-800 dark:text-amber-300 underline underline-offset-2"
                : "font-semibold text-amber-800 dark:text-amber-300"
              : "text-foreground-subtle/30 tracking-widest font-normal",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单`}
        >
          {take.best === null ? "--.--" : formatSubstitutePrice(take.best)}
        </button>
      </TableCell>

      {/* 桌面端接代课供给笔数 */}
      <TableCell className="hidden p-0 text-right sm:table-cell bg-amber-50/15 dark:bg-amber-950/10">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className="flex h-8.5 w-full items-center justify-end px-3 font-mono text-[11px] tabular-nums text-foreground-subtle/80 transition-colors focus-visible:outline-none"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单，共 ${take.count} 笔`}
        >
          {take.count ? `${take.count} 笔` : <span className="font-mono text-foreground-subtle/30">--</span>}
        </button>
      </TableCell>
    </TableRow>
  );
}
