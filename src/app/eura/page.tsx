import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { MARKET_PATH } from "@/lib/post-links";

export const metadata: Metadata = {
  title: "LLeeX EURA · 终端用户规则协议",
  description:
    "LLeeX End User Rules Agreement (柳林电子交易所终端用户规则协议)：服务范围、挂牌规范、交割安全、校园认证、知识产权与免责条款。",
  keywords: [
    "LLeeX EURA",
    "LLeeX 柳林电子交易所",
    "用户协议",
    "免责声明",
    "Notice-and-Takedown",
    "避风港原则",
    "校园信息平台",
  ],
  alternates: { canonical: "/eura" },
  openGraph: {
    title: "LLeeX EURA · 终端用户规则协议 - LLeeX 柳林电子交易所",
    description: "平台服务范围、挂牌与交割约定、校园认证边界、资金安全与责任限制。",
    type: "article",
    url: "/eura",
  },
};

export default function EuraPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      {/* 头部区 */}
      <header className="border-b border-border/80 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-primary dark:text-blue-400">
            LLeeX End User Rules Agreement
          </span>
          <span className="rounded-[4px] bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary dark:bg-blue-950/40 dark:text-blue-300">
            v2.4
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
          LLeeX 柳林电子交易所终端用户规则协议
        </h1>
        <p className="mt-2 text-sm text-foreground-muted">
          本协议适用于用户访问、注册及使用 LLeeX（柳林电子交易所）提供的课程资料、二手闲置、校园互助及其他信息服务。
        </p>
      </header>

      {/* 平台免责前言声明 Card */}
      <div className="mt-6 rounded-[6px] border border-amber-500/20 bg-amber-500/[0.04] p-4 text-sm leading-[1.72] text-foreground-intense dark:border-amber-400/25 dark:bg-amber-400/[0.06]">
        <p className="font-medium text-amber-900 dark:text-amber-200">
          核心中立定位提示
        </p>
        <p className="mt-1 text-xs text-foreground-muted sm:text-sm">
          LLeeX 是面向西南财经大学校园场景的学生信息平台，为用户提供信息发布、检索、展示与联系渠道。除平台另有明确说明外，LLeeX 不作为任何交易、资料流转或互助行为的买方、卖方、中介、代理人、保证人或仲裁者，不参与用户之间的定价、付款与实际履约，也不收取或托管交易资金。
        </p>
        <p className="mt-2 text-xs font-semibold text-foreground-intense">
          用户访问、注册或继续使用 LLeeX，即表示已阅读并同意遵守本 EURA。
        </p>
      </div>

      {/* 快速索引目录 */}
      <nav aria-label="规则章节快速导航" className="mt-6 rounded-[6px] border border-border/70 bg-surface-raised/40 p-4">
        <div className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
          INDEX / 条款速览
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs text-foreground-muted sm:grid-cols-2 sm:text-sm">
          <a href="#sec-1" className="hover:text-primary hover:underline">1. 平台服务范围</a>
          <a href="#sec-2" className="hover:text-primary hover:underline">2. 挂牌与信息发布</a>
          <a href="#sec-3" className="hover:text-primary hover:underline">3. 定价、议价与成交</a>
          <a href="#sec-4" className="hover:text-primary hover:underline">4. 交割与线下安全</a>
          <a href="#sec-5" className="hover:text-primary hover:underline">5. 校园身份认证</a>
          <a href="#sec-6" className="hover:text-primary hover:underline">6. 资金与结算</a>
          <a href="#sec-7" className="hover:text-primary hover:underline">7. 课程资料与学术规范</a>
          <a href="#sec-8" className="hover:text-primary hover:underline">8. 用户行为责任</a>
          <a href="#sec-9" className="hover:text-primary hover:underline">9. 禁止内容与行为</a>
          <a href="#sec-10" className="hover:text-primary hover:underline">10. 知识产权与 Notice-and-Takedown</a>
          <a href="#sec-11" className="hover:text-primary hover:underline">11. 举报与平台治理</a>
          <a href="#sec-12" className="hover:text-primary hover:underline">12. 用户争议</a>
          <a href="#sec-13" className="hover:text-primary hover:underline">13. 平台责任边界</a>
          <a href="#sec-14" className="hover:text-primary hover:underline">14. 服务管理与账号限制</a>
          <a href="#sec-15" className="hover:text-primary hover:underline">15. 协议成立与更新</a>
        </div>
      </nav>

      {/* 正文条款 */}
      <div className="mt-10 space-y-10 text-foreground-intense">
        {/* 1 */}
        <section id="sec-1" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            1. 平台服务范围
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 提供以下类型的信息服务：
          </p>
          <ul className="mt-2 list-disc ps-5 space-y-1 text-sm leading-[1.72] text-foreground-muted">
            <li>课程笔记、复习资料与学习经验分享；</li>
            <li>教材、数码产品及其他校园二手闲置挂牌；</li>
            <li>校园互助、物品求购与一般需求发布；</li>
            <li>与上述内容相关的信息检索、展示与用户联系功能。</li>
          </ul>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 仅提供信息基础设施与内容展示能力，不参与用户之间具体交易的磋商、定价、付款、交付或履约。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            平台展示的挂牌、价格、浏览量、点赞、下载量、历史记录及其他信息，仅作为用户自主判断时的参考，不构成 LLeeX 对内容真实性、物品价值、用户信用或履约能力的保证。
          </p>
        </section>

        {/* 2 */}
        <section id="sec-2" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            2. 挂牌与信息发布
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户发布课程资料、二手物品、校园需求或其他内容时，应确保信息真实、准确、完整，并避免故意隐瞒可能影响其他用户判断的重要情况。
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-[4px] border border-border/70 bg-surface-raised/30 p-3">
              <span className="font-mono text-xs font-semibold text-foreground-intense">
                发布二手物品时，尽量说明：
              </span>
              <ul className="mt-2 list-disc ps-4 space-y-0.5 text-xs text-foreground-muted">
                <li>品牌、型号与版本</li>
                <li>新旧程度与实际使用情况</li>
                <li>已知故障、瑕疵或维修记录</li>
                <li>配件、数量及其他重要状态</li>
              </ul>
            </div>
            <div className="rounded-[4px] border border-border/70 bg-surface-raised/30 p-3">
              <span className="font-mono text-xs font-semibold text-foreground-intense">
                发布课程资料时，尽量注明：
              </span>
              <ul className="mt-2 list-disc ps-4 space-y-0.5 text-xs text-foreground-muted">
                <li>课程名称与任课教师</li>
                <li>学期或年份版本</li>
                <li>资料来源与适用范围</li>
                <li>自整理笔记或参考解答说明</li>
              </ul>
            </div>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户仅可发布其有权发布、转让、出售或分享的内容，并应确保对所使用的文字、图片、文件及其他材料具有相应权限。
          </p>
          <div className="mt-3 rounded-[4px] border border-destructive/20 bg-destructive/[0.04] p-3 text-xs leading-relaxed text-foreground-muted dark:border-destructive/30">
            <span className="font-semibold text-destructive">严格禁止的行为：</span>
            <ul className="mt-1 list-disc ps-4 space-y-0.5">
              <li>冒用他人身份；</li>
              <li>伪造校园认证信息；</li>
              <li>虚构成交记录、评价或其他信誉信息；</li>
              <li>隐瞒明显影响交易判断的重大情况；</li>
              <li>以 LLeeX、西南财经大学或其他组织的名义作出未经授权的承诺、担保或背书。</li>
            </ul>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 可根据本协议及平台实际运营需要，对违规挂牌采取限制展示、隐藏、下架、删除或限制账号功能等必要措施。
          </p>
        </section>

        {/* 3 */}
        <section id="sec-3" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            3. 定价、议价与成交
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 不制定统一价格，也不干预用户之间正常的议价行为。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            挂牌价格、实际成交价格、付款方式、自提地点、交付时间、交付形式及其他具体条件，由交易双方直接协商确认。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            用户应在成交前确认重要条件，尤其包括：商品或资料的具体内容、数量、版本及实际状态、实际成交价格、付款方式、交付地点与时间、是否存在其他附加条件。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            双方完成协商并自行决定继续交易后，由用户自行承担相应交易判断与履约责任。
          </p>
        </section>

        {/* 4 */}
        <section id="sec-4" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            4. 交割与线下安全
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            涉及实物闲置时，建议优先采用校内公共区域当面交割。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            可选择教学楼、图书馆附近或其他人流正常、照明充分的公共区域进行交付，并在付款前核验：商品型号、外观与成色、基本功能、数量及配件，以及与挂牌描述是否基本一致。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            涉及电子资料时，应在交付前确认文件格式、内容、版本、可用性及适用范围。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            对于金额较大、状态复杂或难以现场核验的物品，用户应根据实际情况采取更加谨慎的核验方式。LLeeX 不对线下见面环境、物品真实状态或双方履约行为提供担保。
          </p>
        </section>

        {/* 5 */}
        <section id="sec-5" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            5. 校园身份认证
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 可通过西南财经大学校园邮箱或其他方式提供校园身份验证。
          </p>
          <div className="mt-3 rounded-[4px] border border-border/80 bg-surface-raised/40 p-3 text-xs leading-relaxed text-foreground-muted">
            <p className="font-semibold text-foreground-intense">校园认证边界特别说明：</p>
            <p className="mt-1">
              校园认证仅表示对应账号完成了平台设定的验证流程（证明了对指定邮箱域名的访问能力），不代表 LLeeX 对以下事项作出保证：
            </p>
            <ul className="mt-1 list-disc ps-4 space-y-0.5">
              <li>用户真实姓名及现实身份的全部信息；</li>
              <li>用户信用水平与履约能力；</li>
              <li>用户所发布内容的真实性；</li>
              <li>用户所出售、分享或提供内容的合法性。</li>
            </ul>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            即使交易对方已经完成校园认证，用户仍应在交易、资料交换或线下见面前自行确认必要信息。校园认证不得被理解为学校、学院或 LLeeX 对具体用户的信用背书。
          </p>
        </section>

        {/* 6 */}
        <section id="sec-6" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            6. 资金与结算
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 不设置平台资金池、交易余额、用户充值账户、平台担保支付或资金托管服务。用户之间产生的付款、退款、押金或其他资金往来，均由当事双方自行完成。
          </p>
          <div className="mt-3 rounded-[4px] border border-amber-500/20 bg-amber-500/[0.04] p-3 text-xs leading-relaxed text-foreground-muted">
            <span className="font-semibold text-amber-800 dark:text-amber-300">防骗警示：用户应警惕异常资金要求，包括但不限于：</span>
            <ul className="mt-1 list-disc ps-4 space-y-0.5">
              <li>在交付前要求支付明显异常的大额预付款；</li>
              <li>要求支付所谓“保证金”、“认证费”或“解冻资金”；</li>
              <li>以刷单、兼职、返利等理由要求先行转账；</li>
              <li>冒充学校、学院、教师、学生组织或平台工作人员索要资金；</li>
              <li>诱导用户前往来源不明的外部钓鱼平台付款；</li>
              <li>要求提供银行卡密码、短信验证码、支付验证码或其他安全凭据。</li>
            </ul>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 不会以校园交易审核、解冻挂牌、账号认证等理由要求用户向私人账户付款。如发现疑似诈骗或异常挂牌，可通过平台举报渠道反馈。如已发生现实财产损失，应及时保存挂牌记录、聊天记录、支付凭证及其他必要证据，并通过法定渠道报案处理。
          </p>
        </section>

        {/* 7 */}
        <section id="sec-7" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            7. 课程资料与学术规范
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 支持正常的学习资料分享、课程经验交流与同学之间的学习互助，但不得被用于规避课程要求、考试纪律或学术诚信规范。
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-[4px] border border-emerald-500/20 bg-emerald-500/[0.04] p-3 text-xs text-foreground-muted">
              <span className="font-semibold text-emerald-800 dark:text-emerald-300">✓ 鼓励与允许分享：</span>
              <ul className="mt-1 list-disc ps-4 space-y-0.5">
                <li>自行整理的课程笔记与复习总结</li>
                <li>个人学习经验、学习方法与习题整理</li>
                <li>合法公开的教材课后参考</li>
                <li>依法或经授权有权分享的学习资料</li>
              </ul>
            </div>
            <div className="rounded-[4px] border border-rose-500/20 bg-rose-500/[0.04] p-3 text-xs text-foreground-muted">
              <span className="font-semibold text-rose-800 dark:text-rose-300">✗ 严厉禁止的内容或服务：</span>
              <ul className="mt-1 list-disc ps-4 space-y-0.5">
                <li>未经授权公开的未开考题卷、机密材料</li>
                <li>用于正在进行的考试、测验中的作弊资料</li>
                <li>替考、代签到、伪造考勤</li>
                <li>代写、代做课程论文或作业</li>
              </ul>
            </div>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            对于往年试题、课程资料、教师课件及其他教学材料，用户应自行确认其是否允许传播与分享。具体课程安排、考勤要求、考试纪律及教学规范，以西南财经大学、相关学院及任课教师正式公布的要求为准。
          </p>
        </section>

        {/* 8 */}
        <section id="sec-8" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            8. 用户行为责任
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户应对其在 LLeeX 上发布的内容、作出的承诺以及与其他用户之间的交易行为负责。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            用户应确保：所发布的信息真实、内容来源合法、必要授权清楚、不冒用他人身份、不故意误导其他用户，并按照双方已经确认的条件履行约定。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            用户不得借助平台实施欺诈、骚扰、恶意引流、虚假交易或其他明显损害其他用户权益的行为。不得以 LLeeX 名义向他人承诺退款、赔偿、担保、官方认证或其他平台未明确提供的服务。
          </p>
        </section>

        {/* 9 */}
        <section id="sec-9" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            9. 禁止内容与行为
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            不得利用 LLeeX 发布、传输、交易或传播违反法律法规、学校规定或明显侵害他人合法权益的内容，包括但不限于：
          </p>
          <ul className="mt-2 list-disc ps-5 space-y-1 text-sm leading-[1.72] text-foreground-muted">
            <li>恶意代码、病毒、木马、窃密程序及其他危害网络安全的程序；</li>
            <li>国家秘密、商业秘密及其他依法或依约不得公开的信息；</li>
            <li>未经授权披露的他人个人信息、个人隐私；</li>
            <li>侵犯著作权、商标权、肖像权、名誉权等合法权益的内容；</li>
            <li>欺诈、骚扰、威胁、冒充或恶意误导他人的信息；</li>
            <li>违法犯罪相关的商品、服务或信息；</li>
            <li>色情、暴力或其他依法禁止传播的内容；</li>
            <li>法律法规明确禁止传播、交易或提供的其他内容。</li>
          </ul>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            平台可根据相关内容的性质、风险程度及实际情况采取必要的内容管理措施。
          </p>
        </section>

        {/* 10 */}
        <section id="sec-10" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            10. 知识产权与 Notice-and-Takedown
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户应确保其上传、发布或传播的文字、图片、文件及其他内容具有合法来源，并拥有相应权利或已经取得必要授权。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            如权利人或其他利害关系人认为 LLeeX 上的特定内容侵犯其合法权益，可通过对应页面提供的举报入口或平台提供的其他投诉渠道提交以下必要信息：
          </p>
          <ol className="mt-2 list-decimal ps-5 space-y-1 text-sm leading-[1.72] text-foreground-muted">
            <li>涉嫌侵权内容的具体位置（URL 链接或标的编号）；</li>
            <li>权利归属或授权关系的必要证明；</li>
            <li>涉嫌侵权的具体事实与理由；</li>
            <li>用于沟通与处理投诉的必要联系信息。</li>
          </ol>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            平台在收到信息充分且具有合理依据的投诉后，可根据实际情况采取临时隐藏、限制访问、断开链接、移除内容或其他必要技术与管理措施。在适当情况下，平台也可向相关发布者转达投诉信息，以便其进行说明或提交必要材料。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            平台采取上述措施属于中立内容管理行为，不当然代表 LLeeX 对权利归属、侵权事实或相关用户法律责任作出最终认定。
          </p>
        </section>

        {/* 11 */}
        <section id="sec-11" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            11. 举报与平台治理
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户发现虚假挂牌、明显诈骗、侵权内容、恶意软件、学术违规内容、冒用身份、骚扰行为或其他违反本 EURA 的内容时，可通过平台提供的举报功能反馈。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 可根据举报内容、平台记录及实际情况独立决定是否采取进一步措施。平台不保证所有举报均会导致内容删除或账号处罚，也不保证能够对用户之间的事实争议作出完整认定。
          </p>
        </section>

        {/* 12 */}
        <section id="sec-12" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            12. 用户争议
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户应自行核实公开信息，并独立决定是否进行交易、资料交换、校园互助或线下见面。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            用户之间因挂牌描述、商品状态、付款、退款、资料传输、线下交付、履约时间或其他用户之间的约定产生争议时，应优先由当事双方自行协商解决。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            在技术能力及合理范围内，LLeeX 可保存或提供已有的平台记录，但平台不当然承担交易仲裁、强制退款、代为追偿、损失赔偿或履约保证责任。
          </p>
        </section>

        {/* 13 */}
        <section id="sec-13" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            13. 平台责任边界
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 会尽合理努力维护平台正常运行及基本的信息秩序，但由于平台主要依赖用户自行发布信息，无法保证：
          </p>
          <ul className="mt-2 list-disc ps-5 space-y-1 text-sm leading-[1.72] text-foreground-muted">
            <li>所有用户信息均完全真实；</li>
            <li>所有挂牌内容均准确、完整或持续有效；</li>
            <li>商品一定符合描述；</li>
            <li>文件一定满足特定学习目的；</li>
            <li>所有用户都会按照约定履约；</li>
            <li>平台服务始终不中断；</li>
            <li>软件不存在错误、延迟或技术故障；</li>
            <li>第三方链接、文件或服务不存在风险。</li>
          </ul>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户应结合实际情况自行核验信息，并对自身作出的交易、付款、下载、资料交换、线下会面及其他决定承担相应责任。本协议中的风险提示、责任划分与免责说明，不用于排除或限制依法不得排除或限制的责任。
          </p>
        </section>

        {/* 14 */}
        <section id="sec-14" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            14. 服务管理与账号限制
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            为维护平台秩序、信息安全及其他用户的正常使用体验，LLeeX 可在合理必要范围内采取：删除或隐藏违规内容、限制挂牌、限制下载或发布功能、暂停部分账号功能、对明显恶意账号采取限制措施，以及为防止滥用而实施合理的频率限制或技术措施。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            相关措施仅用于平台治理、安全维护与规则执行，不当然构成对相关用户现实身份、主观意图或法律责任的最终判断。
          </p>
        </section>

        {/* 15 */}
        <section id="sec-15" className="scroll-mt-20 pb-4">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            15. 协议成立与更新
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            用户访问、浏览、注册、登录、发布挂牌、下载资料、发送互动信息或继续使用 LLeeX 服务，即表示已经阅读并同意遵守本 EURA。如用户不同意本协议，应停止使用相关服务。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 可因产品功能变化、校园场景变化、平台安全需要、内容治理需要、法律法规变化或其他合理运营需要调整本协议。如规则发生重要变更，平台可通过站内公告、页面提示或其他合理方式进行说明。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            更新后的规则自公布或注明的生效时间起适用于之后的平台使用行为。
          </p>
        </section>
      </div>

      {/* 尾部宣言 */}
      <div className="mt-12 rounded-[6px] border border-border/80 bg-surface-raised/40 p-6 text-center">
        <div className="font-mono text-xs font-bold tracking-wider text-primary dark:text-blue-400">
          LLeeX · 柳林电子交易所
        </div>
        <p className="mt-2 text-xs text-foreground-subtle">
          自主判断，谨慎交割。
        </p>
      </div>

      {/* 底部导航 */}
      <nav aria-label="相关协议与指引入口" className="mt-10 flex flex-wrap gap-3 border-t border-border/70 pt-6">
        <Link href="/help/email" prefetch={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
          西财邮箱认证指南
        </Link>
        <Link href={MARKET_PATH} prefetch={false} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          进入市集大厅
        </Link>
      </nav>
    </main>
  );
}
