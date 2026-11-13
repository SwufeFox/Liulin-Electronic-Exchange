import type { Metadata } from "next";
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
  todaySubstituteDate,
  type SubSide,
} from "@/lib/substitute";
import {
  getSubstituteBook,
  SUBSTITUTE_CARD_LIMIT,
  getSubstituteIndex,
  listSubstituteQuotesByAuthor,
} from "@/server/substitute";
import { SubstituteMarketRow } from "@/components/substitute-market-row";
import { SubstituteOrderPanel } from "@/components/substitute-order-panel";
import { SubstituteViewSwitcher } from "@/components/substitute-view-switcher";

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

function toneOf(side: SubSide): string {
  return side === "SEEK" ? "text-warning" : "text-success";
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
  const onlyQuoted = query.onlyQuoted === "1";

  const user = await getCurrentUser();
  const loginReturnTo = `/substitute?${new URLSearchParams({
    date,
    side,
    ...(selectedSlot ? { slot: selectedSlot.id } : {}),
    ...(filterSide ? { filterSide } : {}),
    ...(onlyQuoted ? { onlyQuoted: "1" } : {}),
  }).toString()}`;
  const [book, index, myQuotes] = await Promise.all([
    getSubstituteBook(date),
    getSubstituteIndex(date),
    user ? listSubstituteQuotesByAuthor(user.id, date) : Promise.resolve([]),
  ]);

  const sessionSummaries = getSubstituteSlotSummary();
  const bandBySession = Object.fromEntries(
    sessionSummaries.map((summary) => [summary.key, summary]),
  );
  const sessionOrder = sessionSummaries.map((summary) => summary.key);

  const bookDepth = Object.fromEntries(
    book.rows.map((row) => [
      row.slot.id,
      {
        seek: { best: row.seek.best, count: row.seek.count, open: row.seek.open },
        take: { best: row.take.best, count: row.take.count, open: row.take.open },
      },
    ]),
  );

  const maxDepthBySession = Object.fromEntries(
    sessionSummaries.map(({ key }) => {
      const rows = book.rows.filter((row) => row.slot.session === key);
      return [
        key,
        {
          seek: Math.max(1, ...rows.map((row) => row.seek.count)),
          take: Math.max(1, ...rows.map((row) => row.take.count)),
        },
      ];
    }),
  );

  const allQuotes = book.rows
    .flatMap((row) => [...row.seek.quotes, ...row.take.quotes])
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const visibleQuotes = allQuotes.filter(
    (quote) =>
      (!selectedSlot || quote.slot.id === selectedSlot.id) &&
      (!filterSide || quote.side === filterSide),
  );

  const activeDay = tradingDays.find((day) => day.key === date);
  const activeDayLabel = activeDay?.label ?? date;
  const selectedSlotLabel = selectedSlot
    ? `${selectedSlot.sessionLabel}第 ${selectedSlot.start}-${selectedSlot.end} 节`
    : undefined;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-6 sm:px-6">
      {/* 紧凑标题栏与数据摘要：去仪表盘化 */}
      <header className="border-b border-border pb-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-foreground-intense">
            代课互助
          </h1>

          {/* 单行紧凑摘要 */}
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-foreground-subtle">
            <span>求代课 <strong className="font-mono text-foreground-intense">{book.totals.seek}</strong></span>
            <span>·</span>
            <span>接代课 <strong className="font-mono text-foreground-intense">{book.totals.take}</strong></span>
            <span>·</span>
            <span>双向有报价 <strong className="font-mono text-foreground-intense">{book.totals.tradable}</strong> 时段</span>
            {index.value !== null ? (
              <>
                <span>·</span>
                <span>参考均价 <strong className="font-mono tabular-nums text-primary-strong dark:text-primary">{formatSubstitutePrice(index.value)}</strong></span>
              </>
            ) : null}
          </div>
        </div>

        {/* 交易日选择：紧凑水平排列 */}
        <section
          aria-label="交易日"
          className="mt-3 flex h-8 items-center gap-1 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {tradingDays.map((day) => {
            const active = day.key === date;
            const dayUrl = `/substitute?${new URLSearchParams({
              date: day.key,
              side,
              ...(selectedSlot ? { slot: selectedSlot.id } : {}),
              ...(onlyQuoted ? { onlyQuoted: "1" } : {}),
            }).toString()}`;
            return (
              <Link
                key={day.key}
                href={dayUrl}
                prefetch={false}
                className={cn(
                  "flex h-7.5 shrink-0 items-center rounded-md px-3 text-xs font-medium tabular transition-colors",
                  active
                    ? "bg-primary-subtle text-primary-strong ring-1 ring-inset ring-primary/20 font-semibold"
                    : "text-foreground-muted hover:bg-background-muted hover:text-foreground-intense",
                )}
              >
                {day.label}
              </Link>
            );
          })}
        </section>
      </header>

      {/* 核心市场交易区：移动端支持分段切换，桌面端并排展示 */}
      <div className="mt-6">
        <SubstituteViewSwitcher
          myQuotesCount={myQuotes.length}
          selectedSlotLabel={selectedSlotLabel}
          matrix={
            <div className="space-y-8">
              <section aria-label="代课报价盘" className="min-w-0">
                <div className="mb-2 flex items-center justify-between gap-3 text-xs text-foreground-subtle">
                  <div className="flex items-center gap-2">
                    <span>{activeDayLabel}</span>
                    <span>·</span>
                    <Link
                      href={`/substitute?${new URLSearchParams({
                        date,
                        side,
                        ...(selectedSlot ? { slot: selectedSlot.id } : {}),
                        ...(onlyQuoted ? {} : { onlyQuoted: "1" }),
                      }).toString()}`}
                      prefetch={false}
                      className={cn(
                        "rounded px-2 py-0.5 text-xs transition-colors",
                        onlyQuoted
                          ? "bg-primary-subtle text-primary-strong ring-1 ring-inset ring-primary/20 font-medium"
                          : "text-foreground-muted hover:text-foreground-intense hover:bg-background-muted",
                      )}
                    >
                      {onlyQuoted ? "显示全部时段" : "仅看有报价"}
                    </Link>
                  </div>
                  <span className="shrink-0 font-mono text-[11px]">元／节</span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-border/70 bg-background-subtle shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
                  <Table size="sm" hoverableRows className="w-full min-w-full sm:min-w-[620px]">
                    <TableHeader>
                      <TableRow className="h-9.5 bg-background-muted/40 border-b border-border/60">
                        {/* 移动端 3 列表头 */}
                        <TableHead className="text-left text-xs font-medium text-foreground-muted sm:hidden">
                          求代课 (最高/需求)
                        </TableHead>
                        <TableHead className="text-center text-xs font-medium text-foreground-muted sm:hidden">
                          时段
                        </TableHead>
                        <TableHead className="text-right text-xs font-medium text-foreground-muted sm:hidden">
                          接代课 (最低/供给)
                        </TableHead>

                        {/* 桌面端 5 列展开表头 */}
                        <TableHead className="hidden text-left text-xs font-medium text-foreground-muted sm:table-cell">
                          求代课最高价
                        </TableHead>
                        <TableHead className="hidden text-right text-xs font-medium text-foreground-muted sm:table-cell">
                          需求
                        </TableHead>
                        <TableHead className="hidden text-center text-xs font-medium text-foreground-muted sm:table-cell">
                          时段
                        </TableHead>
                        <TableHead className="hidden text-right text-xs font-medium text-foreground-muted sm:table-cell">
                          接代课最低价
                        </TableHead>
                        <TableHead className="hidden text-right text-xs font-medium text-foreground-muted sm:table-cell">
                          供给
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sessionOrder.map((session) => {
                        const band = bandBySession[session];
                        const rows = book.rows.filter((row) => row.slot.session === session);
                        const displayRows = onlyQuoted
                          ? rows.filter((row) => row.seek.count + row.take.count > 0)
                          : rows;
                        if (onlyQuoted && displayRows.length === 0) return null;
                        return (
                          <Fragment key={session}>
                            <TableRow className="bg-background-muted/25 border-y border-border/40">
                              <TableCell colSpan={3} className="h-7 py-0 sm:hidden">
                                <span className="text-xs font-medium text-foreground-strong">{band?.label ?? session}</span>
                              </TableCell>
                              <TableCell colSpan={5} className="hidden h-7 py-0 sm:table-cell">
                                <span className="text-xs font-medium text-foreground-strong">{band?.label ?? session}</span>
                              </TableCell>
                            </TableRow>
                            {displayRows.map((row) => (
                              <SubstituteMarketRow
                                key={row.slot.id}
                                date={date}
                                side={side}
                                slot={row.slot}
                                seek={{ best: row.seek.best, count: row.seek.count }}
                                take={{ best: row.take.best, count: row.take.count }}
                                selected={selectedSlot?.id === row.slot.id}
                                selectedFilterSide={filterSide}
                                maxSeekDepth={maxDepthBySession[row.slot.session].seek}
                                maxTakeDepth={maxDepthBySession[row.slot.session].take}
                              />
                            ))}
                          </Fragment>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </section>

              {/* 当日挂单明细 */}
              <section aria-label="当日挂单明细">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h2 className="text-base sm:text-lg font-semibold text-foreground-strong">
                      {selectedSlot
                        ? `${selectedSlot.sessionLabel}第 ${selectedSlot.start}-${selectedSlot.end} 节${filterSide ? ` · ${SUB_SIDE_META[filterSide].label}` : ""}挂单`
                        : "当日挂单"}
                    </h2>
                    <p className="mt-0.5 text-xs text-foreground-subtle">
                      {activeDayLabel}：仅展示当日最新 {SUBSTITUTE_CARD_LIMIT} 条报价中的匹配项，行情和指数统计全部报价。
                    </p>
                  </div>
                  <span className="text-xs tabular text-foreground-subtle">共 {visibleQuotes.length} 笔</span>
                </div>

                {visibleQuotes.length === 0 ? (
                  <p className="rounded-xl border border-border bg-background-subtle px-4 py-8 text-center text-sm text-foreground-subtle">
                    最新报价范围内暂无{filterSide ? SUB_SIDE_META[filterSide].label : ""}匹配挂单。
                  </p>
                ) : (
                  <div className="divide-y divide-border rounded-xl border border-border bg-background-subtle overflow-hidden">
                    {visibleQuotes.map((quote) => (
                      <article key={quote.id} className="flex min-h-16 flex-col justify-between gap-2.5 p-3.5 hover:bg-background-muted/60 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <Link href={`/post/${quote.slug}`} prefetch={false} className="font-semibold text-sm text-foreground-strong hover:text-primary hover:underline">
                            {quote.slot.sessionLabel}第 {quote.slot.start}-{quote.slot.end} 节
                          </Link>
                          <p className="mt-1 text-xs text-foreground-subtle">
                            {SUB_SIDE_META[quote.side].label} · 共 {quote.periods} 节 · {formatRelativeTime(quote.createdAt)}
                            <span className="ms-2">发布人 {quote.author.displayName}</span>
                          </p>
                        </div>
                        <div className="shrink-0 flex items-center justify-between sm:justify-end gap-3">
                          <p className={cn("text-lg font-bold tabular", toneOf(quote.side))}>
                            {formatSubstitutePrice(quote.priceCents)}
                            <span className="ms-1 text-xs font-normal text-foreground-subtle">/ 节</span>
                          </p>
                          <Link
                            href={`/post/${quote.slug}`}
                            prefetch={false}
                            className="text-xs font-medium text-primary hover:underline sm:hidden"
                          >
                            查看详情 →
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>
            </div>
          }
          orderPanel={
            <SubstituteOrderPanel
              user={user}
              date={date}
              initialSide={side}
              initialSlotId={selectedSlot?.id}
              myQuotes={myQuotes}
              loginReturnTo={loginReturnTo}
              bookDepth={bookDepth}
            />
          }
        />
      </div>
    </main>
  );
}
