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
            关于
          </h1>
        </div>
      </header>

      <article className="prose-lee mt-8 space-y-8">
        <section>
          <h2>定位与性质</h2>
          <p>
            柳林电子交易所（Liulin Electronic Exchange，简称 LLeeX）是面向西南财经大学校内同学的去中心化信息检索与发布工具。
            本平台的核心目的在于降低校内知识资料、闲置物品与时间资源的流动壁垒。
            平台仅作为开放、中立的技术信息载体，不作为任何交易的买方、卖方、代理人、居间人或担保方。
          </p>
        </section>

        <section>
          <h2>自由交换原则</h2>
          <p>
            我们尊重在校大学生的民事自主权与独立决策能力。任何同学均可基于真实意愿发布课程资料、闲置物品、求购意向或课表时间互助。
            挂牌的标的、意向价格、交换方式与交付形式均由用户双方自主约定，平台不对任何信息进行强制性干预或主观道德审查。
          </p>
        </section>

        <section>
          <h2>去中介化与责任边界</h2>
          <p>
            LLeeX 坚持纯粹的去中介化架构：不设资金池、不提供充值或余额托管、不经手任何款项，亦不抽取任何手续费。
            页面中出现的一切价格、意向或报酬仅代表用户单方发布的初步意向。所有的实质接触、交付、核实与资金清算，均由当事双方线下自行完成。
            交易风险、资料适用性与行为后果完全由参与双方独立评估并承担。
          </p>
        </section>

        <section>
          <h2>独立项目声明</h2>
          <p>
            LLeeX 是由学生独立构建维护的技术项目，不隶属于任何大学官方机构、学院或外部商业公司，亦不代表任何校方立场。
            校内教学计划、考勤规则、考试纪律及学术规范，均应以学校及任课教师的正式通知为准。
          </p>
        </section>
      </article>

      <nav aria-label="关于页面相关入口" className="mt-10 flex flex-wrap gap-3 border-t border-border pt-6">
        <Link href={MARKET_PATH} className={buttonVariants({ variant: "primary" })}>浏览市集</Link>
        <Link href="/substitute" className={buttonVariants({ variant: "outline" })}>代课互助</Link>
        <Link href="/guidelines" className={buttonVariants({ variant: "ghost" })}>使用协议与免责声明</Link>
      </nav>
    </main>
  );
}
