import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getPostById } from "@/server/posts";
import { postHref } from "@/lib/post-links";
import { toQuery, type RawSearchParams } from "@/lib/search-params";
import { CheckoutForm } from "@/components/checkout-form";
import { Card } from "@appica/ui-react/card";
import { formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "确认订单",
  robots: { index: false },
};

export default async function NewOrderPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/orders");

  const query = toQuery(await searchParams);
  const postId = query.postId;
  if (!postId) notFound();

  const post = await getPostById(postId);
  if (
    !post ||
    post.status !== "PUBLISHED" ||
    !["RESOURCE", "GOODS", "SUBSTITUTE"].includes(post.kind)
  ) {
    notFound();
  }
  if (post.author.id === user.id) redirect(postHref(post));
  if (["GOODS", "SUBSTITUTE"].includes(post.kind) && post.stock <= 0) {
    redirect(postHref(post));
  }

  return (
    <>
      <section className="border-b border-border bg-background-subtle/70">
        <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground-intense">
            确认订单
          </h1>
          <p className="mt-2 text-sm leading-6 text-foreground-muted">
            确认交付方式与金额后提交订单。站内只登记订单，不提供支付通道；实物交易需等待卖家发货或约定面交。
          </p>
        </div>
      </section>

      <div className="mx-auto grid max-w-4xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_260px]">
        <CheckoutForm
          postId={post.id}
          kind={post.kind}
          title={post.title}
          priceCents={post.priceCents}
          shippingFeeCents={post.shippingFeeCents}
          tradeMethod={post.tradeMethod}
          stock={post.stock}
        />

        <aside className="space-y-4">
          <Card>
            <p className="text-xs text-foreground-subtle">挂牌方</p>
            <Link
              href={`/u/${post.author.username}`}
              prefetch={false}
              className="mt-2 block text-sm font-medium text-foreground-strong hover:text-primary"
            >
              {post.author.displayName}
            </Link>
            <p className="mt-1 text-xs text-foreground-subtle">
              {post.course?.name ?? post.category?.name ?? "综合"}
            </p>
            <p className="mt-3 text-xs text-foreground-muted">
              标价：{formatPrice(post.priceCents)}
            </p>
          </Card>

          <Card className="border-warning-soft bg-warning-subtle">
            <p className="text-xs font-semibold text-warning-emphasis">交易提示</p>
            <ul className="mt-2 space-y-1.5 text-xs leading-4 text-foreground-muted">
              <li>站内只登记订单，不提供支付通道，请双方线下结算。</li>
              <li>实物建议校内面交，快递请填写准确地址。</li>
              <li>卖家确认后订单进入交易中，双方确认完成即可。</li>
            </ul>
          </Card>
        </aside>
      </div>
    </>
  );
}