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
      className={cn("h-14 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary", empty && "text-foreground-subtle")}
    >
      <TableCell className="p-0 text-left">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("SEEK"); }}
          className={cn(
            "flex h-14 w-full items-center px-3 text-left font-semibold tabular hover:bg-info-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-info",
            seek.best === null ? "text-foreground-subtle" : "text-info",
            selected && selectedFilterSide === "SEEK" && "bg-info-subtle",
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
          className={cn(
            "flex h-14 w-full items-center justify-end px-3 tabular hover:bg-info-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-info",
            seek.count > 0 ? "text-foreground-muted" : "text-foreground-subtle",
            selected && selectedFilterSide === "SEEK" && "bg-info-subtle",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节求代课挂单，共 ${seek.count} 笔`}
        >
          {seek.count || "—"}
        </button>
      </TableCell>
      <TableCell className="text-center">
        <span className="inline-flex min-w-28 flex-col rounded-md px-2 py-1">
          <span className="font-semibold tabular text-foreground-intense">{slot.ticker}</span>
          <span className="text-xs text-foreground-subtle">{slot.sessionLabel} · {slot.periods} 节</span>
        </span>
      </TableCell>
      <TableCell className="p-0 text-right">
        <button
          type="button"
          onClick={(event) => { event.stopPropagation(); selectSide("TAKE"); }}
          className={cn(
            "flex h-14 w-full items-center justify-end px-3 font-semibold tabular hover:bg-warning-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-warning",
            take.best === null ? "text-foreground-subtle" : "text-warning",
            selected && selectedFilterSide === "TAKE" && "bg-warning-subtle",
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
          className={cn(
            "flex h-14 w-full items-center justify-end px-3 tabular hover:bg-warning-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-warning",
            take.count > 0 ? "text-foreground-muted" : "text-foreground-subtle",
            selected && selectedFilterSide === "TAKE" && "bg-warning-subtle",
          )}
          aria-label={`筛选${slot.sessionLabel}第 ${slot.ticker} 节接代课挂单，共 ${take.count} 笔`}
        >
          {take.count || "—"}
        </button>
      </TableCell>
    </TableRow>
  );
}
