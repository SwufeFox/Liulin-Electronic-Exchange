import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Fragment } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@appica/ui-react/table";
import { getCurrentUser } from "@/lib/auth";
import { formatRelativeTime } from "@/lib/format";
import { rawSearchParams, type RawSearchParams } from "@/lib/search-params";
import { cn } from "@/lib/cn";
import {
  SUB_SIDE_META,
  findSubstituteSlot,
  formatSubstitutePrice,
  getSubstituteSlotSummary,
  getSubstituteTradingDays,
  substituteTotalCents,
  todaySubstituteDate,
  type SubSide,
} from "@/lib/substitute";
import {
  getSubstituteBook,
  getSubstituteIndex,
  listSubstituteQuotesByAuthor,
} from "@/server/substitute";
import { SubstituteMarketRow } from "@/components/substitute-market-row";
import { SubstituteOrderPanel } from "@/components/substitute-order-panel";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "代课市场",
  description: "按连续课节撮合的代课行情盘。",
  robots: { index: false, follow: false },
};

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function resolveDate(raw: string | undefined, tradingDays: string[]): string {
  const today = todaySubstituteDate();
  if (!raw || !DATE_PATTERN.test(raw)) return today;
  return tradingDays.includes(raw) ? raw : today;
}

function resolveSide(raw: string | undefined): SubSide {
  return raw === "TAKE" ? "TAKE" : "SEEK";
}

function tradingDayHref(date: string, side: SubSide): string {
  const params = new URLSearchParams({ date, side });
  return `/substitute?${params.toString()}`;
}


function toneOf(side: SubSide): string {
  return side === "SEEK" ? "text-info" : "text-warning";
}


export default async function SubstitutePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const tradingDays = getSubstituteTradingDays(7);
  const query = rawSearchParams(await searchParams);
  const date = resolveDate(query.date, tradingDays.map((day) => day.key));
  const side = resolveSide(query.side);
  const selectedSlot = findSubstituteSlot(query.slot);
  const filterSide =
    selectedSlot && (query.filterSide === "SEEK" || query.filterSide === "TAKE")
      ? query.filterSide
      : undefined;

  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(tradingDayHref(date, side))}`);
  const [book, index, myQuotes] = await Promise.all([
    getSubstituteBook(date),
    getSubstituteIndex(date),
    listSubstituteQuotesByAuthor(user.id, date),
  ]);

  const sessionSummaries = getSubstituteSlotSummary();
  const bandBySession = Object.fromEntries(
    sessionSummaries.map((summary) => [summary.key, summary]),
  );
  const sessionOrder = sessionSummaries.map((summary) => summary.key);

  const allQuotes = book.rows
    .flatMap((row) => [...row.seek.quotes, ...row.take.quotes])
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const visibleQuotes = allQuotes.filter(
    (quote) =>
      (!selectedSlot || quote.slot.id === selectedSlot.id) &&
      (!filterSide || quote.side === filterSide),
  );

  const stats = [
    { label: "求代课挂单", value: String(book.totals.seek) },
    { label: "接代课挂单", value: String(book.totals.take) },
    { label: "报价有交集时段", value: String(book.totals.tradable) },
    {
      label: "参考均价",
      value: index.value === null ? "—" : formatSubstitutePrice(index.value),
    },
  ] as const;

  const activeDay = tradingDays.find((day) => day.key === date);
  const activeDayLabel = activeDay?.label ?? date;

  function slotHref(slotId?: string): string {
    const params = new URLSearchParams({ date, side });
    if (slotId && slotId !== selectedSlot?.id) {
      params.set("slot", slotId);
    }
    return `/substitute?${params.toString()}`;
  }

  const primarySlots = book.rows.filter(
    (row) => [2, 3].includes(row.slot.periods) && [1, 3, 5, 7, 9].includes(row.slot.start),
  );

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      {/* 顶部标题栏：与主页、市集完全对齐 */}
      <header className="border-b border-border pb-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold tracking-widest text-primary">
              LLeeX
            </span>
            <span className="text-border-strong">/</span>
            <span className="font-mono text-xs text-foreground-subtle">
              SWUFE CAMPUS EXCHANGE
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
            代课互助
          </h1>
        </div>

        {/* 交易日选择 */}
        <section aria-label="交易日" className="mt-6 flex h-8 items-center gap-1 overflow-x-auto scrollbar-none">
          {tradingDays.map((day) => {
            const active = day.key === date;
            return (
              <Link
                key={day.key}
                href={tradingDayHref(day.key, side)}
                className={cn(
                  "flex h-8 shrink-0 items-center rounded-md px-3 text-xs font-medium tabular transition-colors",
                  active
                    ? "bg-foreground-intense text-background-subtle font-semibold"
                    : "text-foreground-muted hover:bg-background-muted hover:text-foreground-intense",
                )}
              >
                {day.label}
              </Link>
            );
          })}
        </section>

        {/* 市场行情看板：四大指标 */}
        <div className="mt-5 grid grid-cols-2 divide-x divide-border/60 rounded-xl border border-border/70 bg-background-subtle sm:grid-cols-4">
          {stats.map((item) => (
            <div key={item.label} className="px-4 py-3">
              <p className="text-[11px] text-foreground-subtle/80">{item.label}</p>
              <p className="mt-1 font-mono text-base font-semibold text-foreground-intense">{item.value}</p>
            </div>
          ))}
        </div>
      </header>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section aria-label="代课报价盘" className="min-w-0">
          {/* 课节可视化导览轴 */}
          <div className="mb-4 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {primarySlots.map((row) => {
              const isSelected = selectedSlot?.id === row.slot.id;
              const hasSeek = row.seek.count > 0;
              const hasTake = row.take.count > 0;
              return (
                <Link
                  key={row.slot.id}
                  href={slotHref(row.slot.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-all",
                    isSelected
                      ? "border-primary bg-primary/10 text-primary font-medium shadow-xs"
                      : "border-border/60 bg-background-subtle text-foreground-muted hover:border-border-emphasis hover:text-foreground-intense"
                  )}
                >
                  <span className="font-mono">{row.slot.ticker}节</span>
                  {hasSeek && hasTake ? (
                    <span className="rounded-full bg-primary/15 px-1.5 py-0.2 text-[10px] font-medium text-primary">供需平衡</span>
                  ) : hasSeek ? (
                    <span className="rounded-full bg-info/10 px-1.5 py-0.2 text-[10px] text-info">求 {row.seek.count}</span>
                  ) : hasTake ? (
                    <span className="rounded-full bg-warning/10 px-1.5 py-0.2 text-[10px] text-warning">接 {row.take.count}</span>
                  ) : (
                    <span className="text-[10px] text-foreground-subtle/50">空闲</span>
                  )}
                </Link>
              );
            })}
            {selectedSlot ? (
              <Link
                href={slotHref(undefined)}
                className="shrink-0 rounded-full px-2.5 py-1 text-xs text-foreground-subtle hover:text-foreground-intense transition-colors"
              >
                全部时段
              </Link>
            ) : null}
          </div>

          <div className="mb-2 flex items-center justify-between gap-3 text-xs text-foreground-subtle">
            <span>{activeDayLabel} · 点击整行选时段，点击左／右报价再筛选方向</span>
            <span className="shrink-0">单位：元／节</span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border bg-background-subtle">
            <Table size="sm" hoverableRows className="min-w-[620px]">
              <TableHeader>
                <TableRow className="h-10 bg-background-muted">
                  <TableHead className="text-left text-info-strong">求代课最高价</TableHead>
                  <TableHead className="text-right">需求</TableHead>
                  <TableHead className="text-center">时段</TableHead>
                  <TableHead className="text-right text-warning-strong">接代课最低价</TableHead>
                  <TableHead className="text-right">供给</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sessionOrder.map((session) => {
                  const band = bandBySession[session];
                  const rows = book.rows.filter((row) => row.slot.session === session);
                  return (
                    <Fragment key={session}>
                      <TableRow className="bg-background-muted/60">
                        <TableCell colSpan={5} className="h-9 py-0">
                          <span className="text-xs font-medium text-foreground-muted">{band?.label ?? session}</span>
                          <span className="ms-2 text-xs text-foreground-subtle">{band?.combinations ?? 0} 个时段组合</span>
                        </TableCell>
                      </TableRow>
                      {rows.map((row) => (
                        <SubstituteMarketRow
                          key={row.slot.id}
                          date={date}
                          side={side}
                          slot={row.slot}
                          seek={{ best: row.seek.best, count: row.seek.count }}
                          take={{ best: row.take.best, count: row.take.count }}
                          selected={selectedSlot?.id === row.slot.id}
                          selectedFilterSide={filterSide}
                        />
                      ))}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </section>

        <aside className="min-w-0 lg:sticky lg:top-20 lg:self-start">
          <SubstituteOrderPanel
            user={user}
            date={date}
            initialSide={side}
            initialSlotId={selectedSlot?.id}
            myQuotes={myQuotes}
          />
        </aside>
      </div>

      <section className="mt-8" aria-label="当日挂单明细">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground-strong">
              {selectedSlot
                ? `${selectedSlot.sessionLabel}第 ${selectedSlot.start}-${selectedSlot.end} 节${filterSide ? ` · ${SUB_SIDE_META[filterSide].label}` : ""}挂单`
                : "当日挂单"}
            </h2>
            <p className="mt-1 text-xs text-foreground-subtle">
              {selectedSlot ? "点击其他时段或另一侧报价即可切换筛选。" : `${activeDayLabel} 的全部报价，按发布时间倒序。`}
            </p>
          </div>
          <span className="text-xs tabular text-foreground-subtle">共 {visibleQuotes.length} 笔</span>
        </div>

        {visibleQuotes.length === 0 ? (
          <p className="border-y border-border bg-background-subtle px-3 py-6 text-sm text-foreground-subtle">
            暂无{filterSide ? SUB_SIDE_META[filterSide].label : ""}挂单。
          </p>
        ) : (
          <div className="divide-y divide-border border-y border-border bg-background-subtle">
            {visibleQuotes.map((quote) => (
              <article key={quote.id} className="flex min-h-20 flex-col justify-between gap-3 px-3 py-3 hover:bg-background-muted sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <Link href={`/post/${quote.slug}`} className="font-medium text-foreground-strong hover:text-primary hover:underline">
                    {quote.slot.sessionLabel}第 {quote.slot.start}-{quote.slot.end} 节
                  </Link>
                  <p className="mt-1 text-xs text-foreground-subtle">
                    {SUB_SIDE_META[quote.side].label} · 共 {quote.periods} 节 · {formatRelativeTime(quote.createdAt)}
                    <span className="ms-2">发布人 {quote.author.displayName}</span>
                  </p>
                </div>
                <div className="shrink-0">
                  <p className={cn("text-xl font-semibold tabular", toneOf(quote.side))}>
                    {formatSubstitutePrice(quote.priceCents)}
                    <span className="ms-1 text-xs font-normal text-foreground-subtle">/ 节</span>
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
