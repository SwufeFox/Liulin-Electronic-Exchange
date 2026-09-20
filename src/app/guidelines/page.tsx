import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";

export const metadata: Metadata = {
  title: "用户协议与免责声明",
  description:
    "柳林电子交易所（LLeeX）平台服务协议、法律中立声明、免责条款与避风港原则。",
  keywords: ["柳林电子交易所用户协议", "LLeeX 免责声明", "校园信息平台协议", "避风港原则"],
  alternates: { canonical: "/guidelines" },
  openGraph: {
    title: "用户协议与免责声明 - LLeeX",
    description: "平台角色、中立通道声明、完全责任限制与避风港原则。",
    type: "article",
    url: "/guidelines",
  },
};

export default function GuidelinesPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      <header className="border-b border-border pb-8">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold tracking-widest text-primary">
              LLeeX
            </span>
            <span className="text-border-strong">/</span>
            <span className="font-mono text-xs text-foreground-subtle">
              TERMS & DISCLAIMER
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
            用户协议与免责声明
          </h1>
        </div>
      </header>

      <article className="prose-lee mt-8 space-y-8">
        <section>
          <h2>一、平台性质与中立通道声明</h2>
          <p>
            柳林电子交易所（LLeeX）仅作为技术性的信息检索、发布与去中心化展示通道（Information Conduit）。
            平台并非任何具体交易、代课互助或资料流转的参与方，不充当任何用户的买方、卖方、代理人、保证人或仲裁者。
            平台不设资金池、不经手资金托管，不对任何用户发布之内容的真实性、合法性、有效性、完整性进行前置实质审查。
          </p>
        </section>

        <section>
          <h2>二、完全免责与风险自担</h2>
          <p>
            在适用法律允许的最大限度内，LLeeX 按“现状”（AS-IS）及“现有可用”（AS-AVAILABLE）基础提供服务，明示排除任何形式的明示或默示担保。
            无论在任何情况下，对于因使用或无法使用本平台、信赖任何用户挂牌、进行线下会面、传输资料文件、私下资金清算，
            或因参与代课互助而导致的任何教学纪律处分、考勤后果、人身或财产损害，平台均不承担任何直接、间接、连带、附带或惩罚性赔偿责任。
            所有民事行为与交易风险由当事各方独立判断并自行承担。
          </p>
        </section>

        <section>
          <h2>三、用户自主权与自由度</h2>
          <p>
            LLeeX 尊重成年在校学生的完全民事自主权与私权自由。在不违反国家法律法规强制性规范的前提下，
            用户依法享有自由发布学习笔记、二手物品置换意向、需求悬赏及课余时间安排的完整权利。
            平台不设立多余的主观道德规制或干预性条款，充分赋予校园用户自主协商、自由定价与自愿履约的独立空间。
          </p>
        </section>

        <section>
          <h2>四、法定禁止性红线</h2>
          <p>
            用户对自身的挂牌与全部言行独立承担全部法律后果。严禁利用本平台发布、传输或散布下列国家法律法规禁止的内容：
          </p>
          <ul className="list-disc ps-5 space-y-1 text-sm text-foreground-muted">
            <li>包含计算机恶意代码、病毒、木马或危害网络安全的程序；</li>
            <li>涉及国家秘密、他人商业秘密或未公开的绝密考试试卷；</li>
            <li>侵犯他人隐私权、名誉权、肖像权或含有骚扰欺诈性质的信息；</li>
            <li>宣扬违法犯罪、诈骗、色情暴力或违背公序良俗的内容。</li>
          </ul>
        </section>

        <section>
          <h2>五、知识产权与避风港原则</h2>
          <p>
            LLeeX 遵守国际通行的“通知与移除”（Notice-and-Takedown）避风港原则。
            若任何版权方或利害关系人认为本站内特定挂牌侵犯其合法权益，可通过相关详情页提供的举报入口提交权属证明及具体涉嫌侵权信息。
            平台经中立核查后将依法采取断开链接、隐藏或移除等必要措施。采取此类技术措施不构成平台对侵权事实的确认，亦不产生平台连带侵权责任。
          </p>
        </section>

        <section>
          <h2>六、效力与协议成立</h2>
          <p>
            您访问、浏览、注册、发布或使用 LLeeX 的任何服务，即表明您已阅读、完全理解并无条件同意受本协议与免责声明的全部约束。
            如果您不同意本协议的任何条款，请立即停止访问并终止使用本服务。
          </p>
        </section>
      </article>

      <nav aria-label="协议页面相关入口" className="mt-10 flex flex-wrap gap-3 border-t border-border pt-6">
        <Link href="/about" className={buttonVariants({ variant: "outline" })}>返回关于页面</Link>
        <Link href={MARKET_PATH} className={buttonVariants({ variant: "ghost" })}>浏览市集</Link>
      </nav>
    </main>
  );
}
