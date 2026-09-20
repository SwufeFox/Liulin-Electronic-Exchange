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
        "h-12 cursor-pointer border-b border-border/40 transition-colors focus-visible:outline-none",
        selected
          ? "bg-primary/[0.04] font-medium"
          : "hover:bg-background-muted/40",
        empty && "text-foreground-subtle/70"
      )}
    >
      <TableCell className="p-0 text-left">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className={cn(
            "flex h-12 w-full items-center px-3.5 text-left font-mono text-sm tabular transition-colors focus-visible:outline-none",
            seek.best !== null
              ? selected && selectedFilterSide === "SEEK"
                ? "font-semibold text-info underline underline-offset-4 decoration-info"
                : "font-medium text-info"
              : "text-foreground-subtle/40",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单`}
        >
          {seek.best === null ? "—" : formatSubstitutePrice(seek.best)}
        </button>
      </TableCell>
      <TableCell className="p-0 text-right">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className="flex h-12 w-full items-center justify-end px-3.5 font-mono text-xs tabular text-foreground-subtle transition-colors focus-visible:outline-none"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单，共 ${seek.count} 笔`}
        >
          {seek.count || "—"}
        </button>
      </TableCell>
      <TableCell className="text-center py-1">
        <span className="inline-flex flex-col items-center">
          <span className="font-mono text-sm font-semibold tabular text-foreground-intense">{slot.ticker}</span>
          <span className="text-[11px] text-foreground-subtle">{slot.sessionLabel} · {slot.periods}节</span>
        </span>
      </TableCell>
      <TableCell className="p-0 text-right">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className={cn(
            "flex h-12 w-full items-center justify-end px-3.5 font-mono text-sm tabular transition-colors focus-visible:outline-none",
            take.best !== null
              ? selected && selectedFilterSide === "TAKE"
                ? "font-semibold text-warning underline underline-offset-4 decoration-warning"
                : "font-medium text-warning"
              : "text-foreground-subtle/40",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单`}
        >
          {take.best === null ? "—" : formatSubstitutePrice(take.best)}
        </button>
      </TableCell>
      <TableCell className="p-0 text-right">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className="flex h-12 w-full items-center justify-end px-3.5 font-mono text-xs tabular text-foreground-subtle transition-colors focus-visible:outline-none"
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单，共 ${take.count} 笔`}
        >
          {take.count || "—"}
        </button>
      </TableCell>
    </TableRow>
  );
}
