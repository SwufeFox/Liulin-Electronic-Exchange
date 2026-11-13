"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useMemo, useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@appica/ui-react/alert";
import { Badge } from "@appica/ui-react/badge";
import { Button, buttonVariants } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Field, FieldDescription, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Input } from "@appica/ui-react/input";
import { NumberField } from "@appica/ui-react/number-field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@appica/ui-react/select";
import { Toggle } from "@appica/ui-react/toggle";
import { ToggleGroup } from "@appica/ui-react/toggle-group";
import { Textarea } from "@appica/ui-react/textarea";
import { ArrowRightIcon, TagIcon } from "@appica/icons-react";
import {
  createSubstituteAction,
  withdrawSubstituteAction,
  type SubstituteState,
} from "@/app/actions/substitute";
import {
  SUB_SIDE_META,
  SUB_SIDES,
  canTakeSubstituteOrder,
  formatSubstitutePrice,
  getSubstituteSlots,
  type SubSide,
} from "@/lib/substitute";
import type { SubstituteQuote } from "@/server/substitute";
import { cn } from "@/lib/cn";
import { postHref } from "@/lib/post-links";
import { substituteHref } from "@/lib/substitute-query";

function priceError(value: string): string | undefined {
  if (!value.trim()) return "请输入每节报酬，0 元也可以。";
  if (value.trim().startsWith("-")) return "每节报酬不能为负数，请输入 0–1000 的整数。";
  if (!/^\d+$/.test(value.trim())) return "每节报酬只接受整数元，不支持小数，请输入 0–1000 的整数。";
  if (Number(value) > 1000) return "每节报酬不能超过 1000 元。";
}

type PanelUser = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
} | null;

export type SlotDepthSummary = {
  best: number | null;
  count: number;
  open?: number;
};

export type SubstituteBookDepth = Record<
  string,
  {
    seek: SlotDepthSummary;
    take: SlotDepthSummary;
  }
>;

const SESSION_ORDER = { MORNING: 0, AFTERNOON: 1, EVENING: 2 } as const;
const SLOTS = getSubstituteSlots().sort(
  (a, b) =>
    SESSION_ORDER[a.session] - SESSION_ORDER[b.session] ||
    a.start - b.start ||
    a.end - b.end,
);

const SLOT_ITEMS: Record<string, string> = Object.fromEntries(
  SLOTS.map((slot) => [slot.id, `${slot.sessionLabel}第 ${slot.start}-${slot.end} 节 · ${slot.periods} 节`]),
);

/**
 * 代课下单面板：一个方向的报价单 + 当日自己的挂单。
 *
 * 只登记意向：表单把「每节报酬（元）」换算成分后提交，服务端再落库。
 */
export function SubstituteOrderPanel({
  user,
  date,
  initialSide,
  initialSlotId,
  myQuotes = [],
  bookDepth = {},
}: {
  user: PanelUser;
  date: string;
  initialSide: SubSide;
  initialSlotId?: string;
  myQuotes?: SubstituteQuote[];
  bookDepth?: SubstituteBookDepth;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = { date, ...Object.fromEntries(searchParams) };
  const currentSide = searchParams.get("side") ?? initialSide;
  const side: SubSide = currentSide === "TAKE" ? "TAKE" : "SEEK";
  const currentSlotId = searchParams.get("slot") ?? initialSlotId;
  const slotId = SLOTS.find((slot) => slot.id === currentSlotId)?.id ?? SLOTS[0]?.id ?? "";
  const [priceYuan, setPriceYuan] = useState("0");
  const [priceTouched, setPriceTouched] = useState(false);
  const invalidPrice = priceError(priceYuan);
  const [state, formAction, pending] = useActionState<SubstituteState, FormData>(createSubstituteAction, {});
  const [withdrawState, withdrawAction, withdrawing] = useActionState<SubstituteState, FormData>(withdrawSubstituteAction, {});
  const priceCents = invalidPrice ? null : Number(priceYuan) * 100;
  const selectedSlot = SLOTS.find((slot) => slot.id === slotId);
  const totalYuan = priceCents === null ? null : priceCents / 100 * (selectedSlot?.periods ?? 0);
  const loginReturnTo = substituteHref(query, { side, slot: slotId, view: "order" });
  const meta = SUB_SIDE_META[side];
  const sideTone = side === "SEEK" ? "text-info" : "text-warning";

  const currentSlotDepth = bookDepth[slotId];
  const opposingSide = side === "SEEK" ? currentSlotDepth?.take : currentSlotDepth?.seek;
  const opposingBest = opposingSide?.best ?? null;
  const opposingCount = opposingSide?.count ?? 0;

  const canTakeOrder = useMemo(() => {
    if (priceCents === null || opposingBest === null || opposingCount <= 0) return false;
    return canTakeSubstituteOrder(side, priceCents, opposingBest);
  }, [side, priceCents, opposingBest, opposingCount]);

  const opposingSummary = useMemo(() => {
    if (opposingBest === null) return null;
    return {
      label: side === "SEEK" ? "卖方最优" : "买方最优",
      price: formatSubstitutePrice(opposingBest),
      count: opposingCount,
    };
  }, [side, opposingBest, opposingCount]);

  if (!user) {
    return (
      <Card className="border-border/80 bg-background-subtle p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <TagIcon className={cn("size-4", sideTone)} />
          <h2 className="text-sm font-semibold text-foreground-strong">{meta.label}报价</h2>
        </div>
        <p className="mt-2 text-xs leading-5 text-foreground-muted">
          登录后才能挂单。代课市场与市集完全独立：这里只登记双方意向，不提供支付通道，报酬与交接由双方自行确认。
        </p>
        <div className="mt-4 space-y-1.5 text-xs text-foreground-subtle">
          {SUB_SIDES.map((item) => (
            <p key={item} className="flex gap-2">
              <Badge variant={item === "SEEK" ? "info" : "warning"} size="xs">
                {SUB_SIDE_META[item].label}
              </Badge>
              <span>{SUB_SIDE_META[item].description}</span>
            </p>
          ))}
        </div>
        <Link
          href={`/login?next=${encodeURIComponent(loginReturnTo)}`}
          prefetch={false}
          className={cn(buttonVariants({ variant: "primary", size: "sm" }), "mt-4 w-full")}
        >
          登录后挂单
          <ArrowRightIcon className="size-3.5" />
        </Link>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-border bg-background-subtle p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-foreground-strong">发布报价</h2>
          <span className="text-xs tabular text-foreground-subtle">{date}</span>
        </div>

        <ToggleGroup
          value={[side]}
          onValueChange={(value) => {
            const next = value[0];
            if (next === "SEEK" || next === "TAKE") {
              router.push(substituteHref(query, { side: next }), { scroll: false });
            }
          }}
          className="mt-4 grid w-full grid-cols-2 rounded-lg border border-border bg-background-muted p-1"
        >
          {SUB_SIDES.map((item) => (
            <Toggle
              key={item}
              value={item}
              className={cn(
                "h-9 cursor-pointer rounded-md px-3 text-sm font-medium text-foreground-muted transition-colors",
                "data-[pressed]:bg-background-subtle data-[pressed]:text-foreground-intense",
              )}
            >
              {SUB_SIDE_META[item].label}
            </Toggle>
          ))}
        </ToggleGroup>
 
        <Form
          action={formAction}
          className="mt-4 space-y-4"
          onSubmit={(event) => {
            setPriceTouched(true);
            if (invalidPrice) {
              event.preventDefault();
              event.currentTarget.querySelector<HTMLInputElement>('input[name="priceYuan"]')?.focus();
            }
          }}
        >
          <input type="hidden" name="side" value={side} />
          <input type="hidden" name="date" value={date} />

          <Field name="slotId">
            <FieldLabel>代课时段</FieldLabel>
            <Select items={SLOT_ITEMS} value={slotId} onValueChange={(value) => {
              if (value) router.push(substituteHref(query, { slot: String(value) }), { scroll: false });
            }}>
              <SelectTrigger className="h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SLOTS.map((slot) => (
                  <SelectItem key={slot.id} value={slot.id}>
                    <span className="font-medium tabular">{slot.sessionLabel} {slot.start}-{slot.end}</span>
                    <span className="text-foreground-subtle"> · {slot.periods} 节</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription className="text-[11px] text-foreground-subtle">连续 2–3 节，不跨早/中/晚</FieldDescription>
          </Field>

          <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
            <Field name="priceYuan">
              <FieldLabel>报价</FieldLabel>
              <div className="flex items-stretch gap-2">
                <Input
                  className="h-10 min-w-0"
                  inputProps={{
                    name: "priceYuan",
                    type: "text",
                    inputMode: "decimal",
                    value: priceYuan,
                    "aria-invalid": priceTouched && Boolean(invalidPrice),
                    "aria-describedby": "substitute-price-rule substitute-price-error",
                    onChange: (event) => setPriceYuan(event.target.value),
                    onBlur: () => setPriceTouched(true),
                  }}
                />
                <span className="flex h-10 shrink-0 items-center rounded-lg border border-border bg-background-muted px-3 text-xs text-foreground-muted">元／节</span>
              </div>
              <FieldDescription id="substitute-price-rule" className="text-[11px]">只接受 0–1000 的整数元，允许 0 元。</FieldDescription>
              <p id="substitute-price-error" role="alert" className="text-xs text-error">{priceTouched ? invalidPrice : undefined}</p>
            </Field>

            <Field name="stock">
              <FieldLabel>名额</FieldLabel>
              <NumberField size="sm" min={1} max={99} defaultValue={1} className="h-10 w-full" inputProps={{ name: "stock" }} />
            </Field>
          </div>

          <div className="space-y-2">
            <div className="rounded-lg bg-background-muted px-3 py-2 text-xs text-foreground-muted">
              {selectedSlot && totalYuan !== null ? `${selectedSlot.periods} 节 × ${priceYuan} 元／节` : "请输入有效的整数报价"}
              <span className="float-right font-semibold tabular text-foreground-strong">总报酬 {totalYuan === null ? "—" : `¥${totalYuan}`}</span>
            </div>

            {canTakeOrder && opposingSummary ? (
              <div className="flex items-center justify-between rounded-lg border border-success/25 bg-success-subtle px-3 py-2 text-xs text-success-emphasis">
                <div className="flex items-center gap-1.5 font-medium">
                  <span className="size-1.5 rounded-full bg-success animate-pulse-subtle shrink-0" />
                  <span>当前报价可直接吃单</span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-success-strong dark:text-success">
                  {opposingSummary.label} {opposingSummary.price} · {opposingSummary.count} 笔在场
                </span>
              </div>
            ) : null}
          </div>

          <Field name="title">
            <FieldLabel>课程或服务名称（可选）</FieldLabel>
            <Input className="h-11" name="title" placeholder="例如：计量经济学" />
          </Field>

          <Field name="summary">
            <FieldLabel>要求（可选）</FieldLabel>
            <Input className="h-11" name="summary" placeholder="例如：需要签到并交作业" />
          </Field>

          <Field name="contact">
            <FieldLabel>联系方式（可选）</FieldLabel>
            <Input className="h-11" name="contact" placeholder="仅交易双方可见" />
          </Field>

          <Field name="body">
            <FieldLabel>补充说明（可选）</FieldLabel>
            <Textarea name="body" rows={2} placeholder="地点、教师及其他要求" />
          </Field>

          {state.error ? (
            <Alert variant="error" layout="inline" className="p-3">
              <AlertDescription className="text-xs">{state.error}</AlertDescription>
            </Alert>
          ) : null}

          {state.ok && state.slug ? (
            <Alert variant="success" className="p-3">
              <AlertTitle className="text-xs">报价已登记</AlertTitle>
              <AlertDescription className="text-xs">
                <Link href={`${postHref({ slug: state.slug })}?${new URLSearchParams({ next: loginReturnTo })}`} prefetch={false} className="font-medium text-primary underline">查看挂牌</Link>
              </AlertDescription>
            </Alert>
          ) : null}

          <p className="text-xs leading-5 text-foreground-subtle">仅登记意向；报酬、签到与交接由双方确认。</p>
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending ? "提交中…" : "发布报价"}
          </Button>
        </Form>
      </section>

      <section className="border-y border-border bg-background-subtle px-3 py-3" aria-label="我的当日挂单">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-foreground-strong">我的当日挂单</h3>
            <span className="text-xs tabular text-foreground-subtle">{myQuotes.length} 笔</span>
          </div>
          {withdrawState.ok ? (
            <Alert variant="success" layout="inline" className="mt-3 p-3" role="status">
              <AlertDescription className="text-xs">报价已下架，已从我的当日挂单移除。</AlertDescription>
            </Alert>
          ) : null}
          {withdrawState.error ? (
            <Alert variant="error" layout="inline" className="mt-3 p-3" role="alert">
              <AlertDescription className="text-xs">{withdrawState.error}</AlertDescription>
            </Alert>
          ) : null}
          {myQuotes.length === 0 ? <p className="mt-3 text-xs text-foreground-subtle">当日暂无在场挂单。</p> : null}
          <ul className="mt-2 divide-y divide-border">
            {myQuotes.map((quote) => (
              <li key={quote.id} className="py-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span>{SUB_SIDE_META[quote.side].label} · {quote.slot.sessionLabel}{quote.slot.start}-{quote.slot.end} 节</span>
                  <span className="font-semibold tabular">{formatSubstitutePrice(quote.priceCents)} / 节</span>
                </div>
                <Form
                  action={withdrawAction}
                  className="mt-2"
                  onSubmit={(event) => {
                    if (!window.confirm(`确认下架这条${SUB_SIDE_META[quote.side].label}报价？\n${quote.slot.sessionLabel}第 ${quote.slot.start}-${quote.slot.end} 节 · ${formatSubstitutePrice(quote.priceCents)} / 节`)) {
                      event.preventDefault();
                    }
                  }}
                >
                  <input type="hidden" name="postId" value={quote.id} />
                  <Button type="submit" variant="ghost" size="sm" disabled={withdrawing}>
                    {withdrawing ? "下架中…" : "下架这条报价"}
                  </Button>
                </Form>
              </li>
            ))}
          </ul>
        </section>
    </div>
  );
}

