import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";

export const metadata: Metadata = {
  title: "关于柳林电子交易所",
  description:
    "了解柳林电子交易所（LEE）：面向校园的课程资料、闲置物品、求购需求与代课信息检索平台。",
  keywords: ["柳林电子交易所", "LEE", "校园资料", "课程资料", "校园二手", "代课信息", "西财学生"],
  alternates: { canonical: "/about" },
  openGraph: {
    title: "关于柳林电子交易所 LEE",
    description: "可搜索的校园课程资料、闲置物品、求购需求与代课信息平台。",
    type: "article",
    url: "/about",
  },
};

export default function AboutPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6">
      {/* 顶部标题栏：与全站四个页面完全对齐 */}
      <header className="border-b border-border pb-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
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
              关于柳林电子交易所
            </h1>
            <p className="mt-1.5 text-sm text-foreground-muted">
              把校园里的供给、需求和意向价格整理成可以搜索的公开信息。
            </p>
          </div>
        </div>
      </header>

      <article className="prose-lee mt-8">
        <h2>LLeeX 提供什么</h2>
        <p>
          柳林电子交易所（Liulin Electronic Exchange，简称 LLeeX）是一项校园信息服务。
          用户可以查询和发布课程资料、求资料需求、闲置物品、求购信息，以及按日期和节次组织的代课报价。
          公开挂牌会持续保留，方便后来者通过课程、类别和关键词找到。
        </p>

        <h2>资料、闲置与代课</h2>
        <p>
          课程资料按课程沉淀已有内容和缺失需求；闲置市场以紧凑列表展示出售与求购；
          代课市场按全日第 1–12 节展示求代课与接代课两侧意向报价。三类信息使用不同结构，不把所有需求套进同一种商品模型。
        </p>

        <h2>价格与联系</h2>
        <p>
          页面中的价格、报价、悬赏和数量是用户发布的意向信息，不代表资金已经支付或由平台保管。
          LLeeX 不提供充值、余额、托管、支付、清算或提现服务。双方需要自行核实身份、内容、时间、地点和交付条件，并在线下完成沟通与结算。
        </p>

        <h2>独立说明</h2>
        <p>
          LLeeX 是独立的信息整理与检索项目，不代表学校、学院、教师或其他组织发布官方通知，也不构成任何单位对挂牌内容的认可。
          课程安排、考试要求和校内规定应以学校及任课教师的正式信息为准。
        </p>

        <h2>公开访问</h2>
        <p>
          首页、关于页面、使用说明以及允许公开的挂牌详情可以直接访问；收藏、发布、联系和账户管理等操作需要登录。
          公开页面会提供给搜索引擎抓取，发布者不应填写不希望公开的个人信息。
        </p>

        <h2>问题内容</h2>
        <p>
          如果挂牌涉及侵权、隐私泄露、欺诈、恶意文件或其他明显问题，可以通过对应详情页的举报入口提交信息。
          平台会根据可获得的材料采取隐藏、限制访问或删除等必要措施。
        </p>
      </article>

      <nav aria-label="关于页面相关入口" className="mt-8 flex flex-wrap gap-3 border-t border-border pt-6">
        <Link href={MARKET_PATH} className={buttonVariants({ variant: "primary" })}>浏览市集</Link>
        <Link href="/substitute" className={buttonVariants({ variant: "outline" })}>查看代课行情</Link>
        <Link href="/guidelines" className={buttonVariants({ variant: "ghost" })}>使用说明与责任边界</Link>
      </nav>
    </main>
  );
}
