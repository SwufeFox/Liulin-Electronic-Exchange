"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { TableCell, TableRow } from "@appica/ui-react/table";
import { cn } from "@/lib/cn";
import { formatSubstitutePrice, type SubSide } from "@/lib/substitute";
import { substituteHref } from "@/lib/substitute-query";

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


export function SubstituteMarketRow({
  date,
  side,
  slot,
  seek,
  take,
  selected,
  selectedFilterSide,
  maxSeekDepth,
  maxTakeDepth,
}: {
  date: string;
  side: SubSide;
  slot: SlotSummary;
  seek: SideSummary;
  take: SideSummary;
  selected: boolean;
  selectedFilterSide?: SubSide;
  maxSeekDepth: number;
  maxTakeDepth: number;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = { date, side, ...Object.fromEntries(searchParams) };
  const selectSlot = () => router.push(substituteHref(query, { slot: slot.id }));
  const selectSide = (nextSide: SubSide) => router.push(substituteHref(query, {
    side: nextSide, slot: slot.id, filterSide: nextSide,
  }));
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
        if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          selectSlot();
        }
      }}
      className={cn(
        "cursor-pointer border-b border-border/40 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]",
        empty ? "h-7.5 sm:h-7.5" : "h-9 sm:h-8.5 font-medium",
        isTradable
          ? "bg-success/[0.08] hover:bg-success/[0.14]"
          : isNearMatch
            ? "bg-warning/[0.06] hover:bg-warning/[0.12]"
            : selected
              ? "bg-primary/[0.08] font-medium"
              : "hover:bg-background-muted/40",
      )}
    >
      {/* 移动端紧凑求代课单元格（最高价 + 需求笔数） */}
      <TableCell className="p-0 text-left sm:hidden bg-warning/[0.05]">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            selectSide("SEEK");
          }}
          className="flex h-10 w-full flex-col justify-center px-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单`}
        >
          <span
            className={cn(
              "font-mono text-xs tabular-nums leading-tight",
              seek.best !== null
                ? selected && selectedFilterSide === "SEEK"
                  ? "font-bold text-primary-strong dark:text-primary underline underline-offset-2"
                  : "font-semibold text-warning-emphasis dark:text-warning"
                : "text-foreground-subtle/50 tracking-widest font-normal"
            )}
          >
            {seek.best === null ? "—" : formatSubstitutePrice(seek.best)}
          </span>
          <span className="font-mono text-[9px] tabular-nums text-foreground-subtle/80 leading-tight">
            {seek.count ? `${seek.count} 笔买盘` : "无需求"}
          </span>
        </button>
      </TableCell>

      {/* 桌面端求代课最高价 (BID) */}
      <TableCell className="relative hidden p-0 text-left sm:table-cell bg-warning/[0.05] border-r border-border/30 overflow-hidden">
        {seek.count > 0 ? (
          <div
            className="absolute inset-y-0 left-0 bg-warning/10 pointer-events-none transition-all duration-300"
            style={{ width: `${((seek.count / maxSeekDepth) * 100).toFixed(1)}%` }}
            title={`买盘深度: ${seek.count} 笔`}
          />
        ) : null}
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className={cn(
            "relative z-10 flex h-8.5 w-full items-center px-3 text-left font-mono text-[13px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]",
            seek.best !== null
              ? selected && selectedFilterSide === "SEEK"
                ? "font-bold text-primary-strong dark:text-primary underline underline-offset-2"
                : "font-semibold text-warning-emphasis dark:text-warning"
              : "text-foreground-subtle/50 tracking-widest font-normal",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单`}
        >
          {seek.best === null ? "—" : formatSubstitutePrice(seek.best)}
        </button>
      </TableCell>

      {/* 桌面端求代课需求笔数 */}
      <TableCell className="hidden p-0 text-right sm:table-cell bg-warning/[0.05] border-r border-border/30">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className="flex h-8.5 w-full items-center justify-end px-3 font-mono text-[11px] tabular-nums text-foreground-subtle/80 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单，共 ${seek.count} 笔`}
        >
          {seek.count ? `${seek.count} 笔` : <span className="font-mono text-foreground-subtle/50">—</span>}
        </button>
      </TableCell>

      {/* 居中标的时段（中间中立基准轴） */}
      <TableCell className="relative text-center py-0.5 px-1 sm:px-2 border-x border-border/60 bg-background-muted/70 before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-border-strong/50">
        <span className="relative z-10 inline-flex flex-col items-center bg-background-muted px-2 leading-none">
          <span className="font-mono text-xs font-bold tabular-nums text-foreground-intense">{slot.ticker}</span>
          <span className="font-mono text-[9px] text-foreground-subtle/80 mt-0.5">{slot.sessionLabel} · {slot.periods}节</span>
          {isTradable ? (
            <span className="mt-1 inline-flex items-center gap-1 px-1 py-0.5 rounded-[2px] text-[9px] font-mono font-bold bg-success-subtle text-success-emphasis border border-success/30 dark:text-success">
              <span className="size-1 rounded-full bg-success animate-pulse-subtle" />
              可撮合
            </span>
          ) : isNearMatch ? (
            <span className="mt-0.5 inline-flex items-center px-1 py-0.2 rounded-[2px] text-[9px] font-medium bg-warning-subtle text-warning-emphasis border border-warning/30 font-mono dark:text-warning">
              差 ¥{((take.best! - seek.best!) / 100).toFixed(0)}
            </span>
          ) : null}
        </span>
      </TableCell>

      {/* 移动端紧凑接代课单元格（最低价 + 供给笔数） */}
      <TableCell className="p-0 text-right sm:hidden bg-success/[0.05]">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            selectSide("TAKE");
          }}
          className="flex h-10 w-full flex-col items-end justify-center px-2.5 text-right transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单`}
        >
          <span
            className={cn(
              "font-mono text-xs tabular-nums leading-tight",
              take.best !== null
                ? selected && selectedFilterSide === "TAKE"
                  ? "font-bold text-primary-strong dark:text-primary underline underline-offset-2"
                  : "font-semibold text-success-emphasis dark:text-success"
                : "text-foreground-subtle/50 tracking-widest font-normal"
            )}
          >
            {take.best === null ? "—" : formatSubstitutePrice(take.best)}
          </span>
          <span className="font-mono text-[9px] tabular-nums text-foreground-subtle/80 leading-tight">
            {take.count ? `${take.count} 笔卖盘` : "无供给"}
          </span>
        </button>
      </TableCell>

      {/* 桌面端接代课最低价 (ASK) */}
      <TableCell className="relative hidden p-0 text-right sm:table-cell bg-success/[0.05] border-r border-border/30 overflow-hidden">
        {take.count > 0 ? (
          <div
            className="absolute inset-y-0 right-0 bg-success/10 pointer-events-none transition-all duration-300"
            style={{ width: `${((take.count / maxTakeDepth) * 100).toFixed(1)}%` }}
            title={`卖盘深度: ${take.count} 笔`}
          />
        ) : null}
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className={cn(
            "relative z-10 flex h-8.5 w-full items-center justify-end px-3 font-mono text-[13px] tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]",
            take.best !== null
              ? selected && selectedFilterSide === "TAKE"
                ? "font-bold text-primary-strong dark:text-primary underline underline-offset-2"
                : "font-semibold text-success-emphasis dark:text-success"
              : "text-foreground-subtle/50 tracking-widest font-normal",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单`}
        >
          {take.best === null ? "—" : formatSubstitutePrice(take.best)}
        </button>
      </TableCell>

      {/* 桌面端接代课供给笔数 */}
      <TableCell className="hidden p-0 text-right sm:table-cell bg-success/[0.05]">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className="flex h-8.5 w-full items-center justify-end px-3 font-mono text-[11px] tabular-nums text-foreground-subtle/80 transition-colors focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-[-2px]"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单，共 ${take.count} 笔`}
        >
          {take.count ? `${take.count} 笔` : <span className="font-mono text-foreground-subtle/50">—</span>}
        </button>
      </TableCell>
    </TableRow>
  );
}
