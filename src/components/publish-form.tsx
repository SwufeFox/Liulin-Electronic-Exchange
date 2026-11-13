"use client";

import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useSyncExternalStore, type ChangeEvent } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Form } from "@appica/ui-react/form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@appica/ui-react/select";
import { Textarea } from "@appica/ui-react/textarea";
import { createPostAction, type PublishState } from "@/app/actions/posts";
import { postHref } from "@/lib/post-links";
import {
  GOODS_CONDITIONS,
  GOODS_CONDITION_LABEL,
  LICENSES,
  LICENSE_META,
  POST_KIND_META,
  POST_KINDS,
  RESOURCE_TYPES,
  RESOURCE_TYPE_LABEL,
  TRADE_METHODS,
  TRADE_METHOD_LABEL,
  type PostKind,
} from "@/lib/domain";
import { cn } from "@/lib/cn";
import { clearPublishDraft, emptyPublishDraft, readPublishDraft, savePublishDraft, subscribePublishDraft, type PublishDraft } from "@/lib/publish-draft";

type CategoryOption = { slug: string; name: string; icon: string | null };
type CourseOption = { name: string; code: string | null };

const LICENSE_ITEMS: Record<string, string> = Object.fromEntries(
  LICENSES.map((value) => [value, LICENSE_META[value].label]),
);

/**
 * 挂售表单：一个页面、一次选择类型，只显示该类型需要的字段。
 *
 * 校验靠 Appica 的 Field（原生约束 + validate），服务端错误由 Form 的 errors 回填，
 * 所以这里不需要自己维护一份 clientErrors。
 */
export function PublishForm({
  userId,
  categories,
  courses,
  defaultCourse,
  defaultKind = "GOODS",
}: {
  userId: string;
  categories: CategoryOption[];
  courses: CourseOption[];
  defaultCourse?: string;
  defaultKind?: PostKind;
}) {
  const router = useRouter();
  const initialDraft = useMemo(() => emptyPublishDraft(defaultKind, defaultCourse), [defaultKind, defaultCourse]);
  const savedDraft = useSyncExternalStore(
    useCallback((listener) => subscribePublishDraft(userId, listener), [userId]),
    useCallback(() => readPublishDraft(userId, initialDraft), [userId, initialDraft]),
    () => undefined,
  );
  const draft = savedDraft?.draft ?? initialDraft;
  const draftStatus = savedDraft?.status ?? "empty";
  const { kind, priceMode } = draft;
  const [state, formAction, pending] = useActionState<PublishState, FormData>(createPostAction, {});


  useEffect(() => {
    if (draftStatus !== "memory") return;
    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [draftStatus]);

  function updateDraft(next: PublishDraft) {
    savePublishDraft(userId, next);
  }

  function textField(name: string) {
    return {
      value: draft.fields[name] ?? "",
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        updateDraft({ ...draft, fields: { ...draft.fields, [name]: event.target.value } });
      },
    };
  }

  function selectField(name: string) {
    return {
      value: draft.fields[name] || null,
      onValueChange: (value: unknown) => {
        updateDraft({ ...draft, fields: { ...draft.fields, [name]: typeof value === "string" ? value : "" } });
      },
    };
  }

  const isResource = kind === "RESOURCE";
  const isGoods = kind === "GOODS";
  const isWanted = kind === "WANTED";
  const hasPrice = isResource || isGoods;
  const paid = hasPrice && priceMode === "paid";

  useEffect(() => {
    if (state.ok && state.slug) {
      clearPublishDraft(userId);
      router.push(postHref({ slug: state.slug }));
    }
  }, [state.ok, state.slug, router, userId]);

  if (savedDraft === undefined) return <p role="status" className="text-sm text-foreground-subtle">正在恢复发布表单……</p>;
  return (
    <Form action={formAction} errors={state.fieldErrors} onReset={(event) => event.preventDefault()} className="lee-surface space-y-7 rounded-2xl p-5 sm:p-7">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="priceMode" value={paid ? "paid" : "free"} />
      <p role="status" className="text-xs leading-5 text-foreground-subtle">
        {draftStatus === "saved"
          ? "草稿已自动保存到当前标签页，离开后返回可继续编辑。成功发布后自动清除。"
          : draftStatus === "memory"
            ? "浏览器无法保存会话草稿，内容暂存在当前页面会话。站内离开后可返回继续，刷新或关闭标签页可能丢失，请先发布或复制备份。"
            : "填写后会自动保存当前账号的草稿；在同一标签页离开后返回可继续编辑。关闭标签页后草稿不再保留。"}
      </p>
      {isResource ? null : (
        <input type="hidden" name="license" value={isWanted ? "UNKNOWN" : "ORIGINAL"} />
      )}

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <div className="rounded-2xl border border-border/70 bg-background-muted/55 p-4 sm:p-5">
        <p className="mb-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-foreground-subtle">选择挂牌类型</p>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {POST_KINDS.map((value) => {
            const meta = POST_KIND_META[value];
            const active = kind === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => updateDraft({ ...draft, kind: value })}
                className={cn(
                  "flex min-h-28 flex-col items-start gap-2 rounded-2xl border p-4 text-left transition-all duration-200 cursor-pointer",
                  active
                    ? "border-primary/60 bg-background-subtle text-foreground-intense shadow-md shadow-primary/8 ring-1 ring-primary/30"
                    : "border-border/80 bg-background-subtle/70 text-foreground-muted hover:-translate-y-0.5 hover:border-primary/35 hover:bg-background-subtle",
                )}
              >
                <div className="flex items-center justify-between w-full">
                  <span
                    className={cn(
                      "text-sm font-bold",
                      active ? "text-primary" : "text-foreground-strong",
                    )}
                  >
                    {meta.label}
                  </span>
                  {active ? (
                    <span className="size-2 rounded-full bg-primary animate-pulse" />
                  ) : null}
                </div>
                <span className="text-xs text-foreground-subtle leading-relaxed">
                  {meta.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Field
        name="title"
        validate={(value) => (String(value).trim().length >= 4 ? null : "标题至少 4 个字")}
      >
        <FieldLabel>标题</FieldLabel>
        <Input name="title" {...textField("title")} placeholder="例如：伍德里奇《计量经济学导论》九成新" />
        <FieldError />
      </Field>

      <Field
        name="summary"
        validate={(value) =>
          String(value).trim().length >= 10 ? null : "用一两句话说明是什么、适合谁（至少 10 个字）"
        }
      >
        <FieldLabel>一句话描述</FieldLabel>
        <Textarea
          name="summary"
          {...textField("summary")}
          rows={2}
          placeholder="书角有轻微折痕，内页干净，附赠我的章节框架打印稿。"
        />
        <FieldError />
      </Field>

      <Field name="body">
        <FieldLabel>详细说明</FieldLabel>
        <Textarea
          name="body"
          {...textField("body")}
          rows={6}
          placeholder={"可以写使用情况、成色细节、交易方式。\n\n## 小标题\n- 列表项"}
        />
        <FieldDescription>支持 Markdown 子集，可以不填。</FieldDescription>
      </Field>

      {isResource ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="resourceType">
            <FieldLabel>资料类型</FieldLabel>
            <Input
              name="resourceType"
              {...textField("resourceType")}
              list="lee-resource-type-list"
              placeholder="手动输入，例如：历年题"
            />
            <datalist id="lee-resource-type-list">
              {RESOURCE_TYPES.map((value) => (
                <option key={value} value={RESOURCE_TYPE_LABEL[value]} />
              ))}
            </datalist>
            <FieldDescription>可以直接输入新类型；已有类型会自动提示。</FieldDescription>
          </Field>

          <Field name="license">
            <FieldLabel>授权声明</FieldLabel>
            <Select name="license" items={LICENSE_ITEMS} {...selectField("license")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LICENSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {LICENSE_META[value].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FieldDescription>只分享你原创、已授权、开源或公共领域的内容。</FieldDescription>
          </Field>
        </div>
      ) : null}

      {isGoods ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="goodsCondition">
            <FieldLabel>成色</FieldLabel>
            <Select name="goodsCondition" items={GOODS_CONDITION_LABEL} {...selectField("goodsCondition")}>
              <SelectTrigger>
                <SelectValue placeholder="请选择" />
              </SelectTrigger>
              <SelectContent>
                {GOODS_CONDITIONS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {GOODS_CONDITION_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field name="tradeMethod">
            <FieldLabel>交易方式</FieldLabel>
            <Select name="tradeMethod" items={TRADE_METHOD_LABEL} {...selectField("tradeMethod")}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TRADE_METHODS.map((value) => (
                  <SelectItem key={value} value={value}>
                    {TRADE_METHOD_LABEL[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>

          <Field name="location">
            <FieldLabel>自提 / 发货地点</FieldLabel>
            <Input name="location" {...textField("location")} placeholder="例如：柳林校区西门 / 图书馆门口" />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field name="stock">
              <FieldLabel>库存</FieldLabel>
              <Input name="stock" {...textField("stock")} type="number" min={1} max={99} />
            </Field>

            <Field name="shippingFeeYuan">
              <FieldLabel>运费（元）</FieldLabel>
              <Input name="shippingFeeYuan" {...textField("shippingFeeYuan")} type="number" min={0} max={100} />
            </Field>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="categoryName">
          <FieldLabel>分类（可选）</FieldLabel>
          <Input
            name="categoryName"
            {...textField("categoryName")}
            list="lee-category-list"
            placeholder="手动输入，例如：教材"
          />
          <datalist id="lee-category-list">
            {categories.map((category) => (
              <option key={category.slug} value={category.name} />
            ))}
          </datalist>
          <FieldDescription>输入新分类，或从已有分类提示中选择。</FieldDescription>
        </Field>

        <Field name="courseName">
          <FieldLabel>科目（可选）</FieldLabel>
          <Input
            name="courseName"
            list="lee-course-list"
            {...textField("courseName")}
            placeholder="手动输入，例如：计量经济学"
          />
          <datalist id="lee-course-list">
            {courses.map((course) => (
              <option key={course.name} value={course.name}>
                {course.code ?? ""}
              </option>
            ))}
          </datalist>
          <FieldDescription>输入新科目，或从已有科目提示中选择。</FieldDescription>
        </Field>
      </div>

      <Field name="tags">
        <FieldLabel>标签</FieldLabel>
        <Input name="tags" {...textField("tags")} placeholder="用逗号分隔，例如：计量经济学, 二手书, 期末复习" />
        <FieldDescription>最多 8 个，方便别人搜到你。</FieldDescription>
      </Field>

      {hasPrice ? (
        <Card contentProps={{ className: "gap-3" }}>
          <p className="text-xs font-semibold text-foreground-strong">
            {isGoods ? "价格" : "获取方式"}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant={priceMode === "free" ? "soft" : "outline"}
              onClick={() => updateDraft({ ...draft, priceMode: "free" })}
              className={cn(
                "h-auto justify-start py-2.5",
                priceMode === "free" && "ring-1 ring-primary",
              )}
            >
              {isGoods ? "免费送出" : "免费分享"}
            </Button>
            <Button
              type="button"
              variant={priceMode === "paid" ? "soft" : "outline"}
              onClick={() => updateDraft({ ...draft, priceMode: "paid" })}
              className={cn(
                "h-auto justify-start py-2.5",
                priceMode === "paid" && "ring-1 ring-primary",
              )}
            >
              标价（线下结算）
            </Button>
          </div>

          {paid ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="priceYuan">
                <FieldLabel>价格（元）</FieldLabel>
                <Input name="priceYuan" {...textField("priceYuan")} type="number" min={1} max={200} placeholder="1 - 200" />
              </Field>
              <Field name="contact">
                <FieldLabel>联系方式</FieldLabel>
                <Input name="contact" {...textField("contact")} placeholder="微信号 / 手机号，登录用户可见" />
              </Field>
            </div>
          ) : null}

          <p className="text-xs leading-4 text-foreground-subtle">
            {paid
              ? "标价只作参考；双方可在订单留言中协商最终金额并线下结算，站内不提供支付通道。"
              : isGoods
                ? "免费送出不收取挂牌价格；如需确认交付细节，可在订单留言中沟通。"
                : "免费分享的资料可直接获取；请确认你拥有分享权限。"}
          </p>
        </Card>
      ) : null}

      {isResource ? (
        <Field name="externalUrl">
          <FieldLabel>资料外链</FieldLabel>
          <Input name="externalUrl" {...textField("externalUrl")} type="url" placeholder="https://..." />
          <FieldDescription>目前仅支持通过外部链接分享资料，请填写可访问的链接；站内不接收或保存文件。</FieldDescription>
        </Field>
      ) : (
        <Field name="externalUrl">
          <FieldLabel>外部链接（可选）</FieldLabel>
          <Input name="externalUrl" {...textField("externalUrl")} type="url" placeholder="https://..." />
        </Field>
      )}

      <Field name="coverImageUrl">
        <FieldLabel>封面图（可选）</FieldLabel>
        <Input
          name="coverImageUrl"
          {...textField("coverImageUrl")}
          type="url"
          placeholder="https://... 一张图片链接，会显示在卡片和详情页顶部"
        />
        <FieldDescription>
          建议使用与挂牌内容一致的真实图片；实物挂牌可展示整体、成色和瑕疵。封面图会显示在卡片和详情页顶部。
        </FieldDescription>
      </Field>

      <div className="flex flex-col gap-3 border-t border-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs leading-4 text-foreground-subtle">
          发布即表示你拥有这份内容的权利，或已获得作者授权。
        </p>
        <Button type="submit" size="lg" disabled={pending} className="sm:min-w-40">
          {pending ? "正在发布……" : "发布"}
        </Button>
      </div>
    </Form>
  );
}
