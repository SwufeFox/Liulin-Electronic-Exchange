import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@appica/ui-react/button";
import { ArrowUpRightIcon } from "@appica/icons-react";

export const metadata: Metadata = {
  title: "西财学生邮箱使用教程 · 校园认证指南",
  description:
    "西南财经大学 @smail.swufe.edu.cn 学生云邮箱登录、双因子认证、客户端配置与 LLeeX 校园认证完整指引，结合学校官方说明与 Coremail 帮助文档。",
  keywords: [
    "西财学生邮箱",
    "swufe smail",
    "西财邮箱认证",
    "西南财经大学邮箱",
    "LLeeX 校园认证",
    "Coremail 客户端配置",
    "双因子认证",
  ],
  alternates: { canonical: "/help/email" },
  openGraph: {
    title: "西财学生邮箱使用教程 · 校园认证指南 - LLeeX 柳林电子交易所",
    description: "Smail 登录流程、双因子认证、密码找回、客户端 993/995 端口说明与 LLeeX 认证安全边界。",
    type: "article",
    url: "/help/email",
  },
};

export default function EmailHelpPage() {
  return (
    <main className="mx-auto max-w-4xl px-4 pb-20 pt-8 sm:px-6">
      {/* 头部区 */}
      <header className="border-b border-border/80 pb-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold uppercase tracking-widest text-primary dark:text-blue-400">
            SMAIL AUTHENTICATION & CLIENT GUIDE
          </span>
          <span className="rounded-[4px] bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-primary dark:bg-blue-950/40 dark:text-blue-300">
            swufe.edu.cn
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">
          西财学生邮箱使用教程与校园认证指南
        </h1>
        <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
          西南财经大学为在校学生提供学生云邮箱服务。学生邮箱可用于学校官方邮件通信，也可以用于在 LLeeX 柳林电子交易所完成校园身份认证。
        </p>

        {/* 官方引用徽章卡片 */}
        <div className="mt-4 rounded-[6px] border border-blue-500/20 bg-blue-500/[0.04] p-3 text-xs leading-[1.72] text-foreground-muted dark:border-blue-400/25 dark:bg-blue-950/20">
          <div className="flex items-center gap-1.5 font-medium text-blue-900 dark:text-blue-300">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400" />
            西财官方原文
          </div>
          <p className="mt-1">
            “学生云邮箱域名 | <strong className="font-mono text-foreground-intense">@smail.swufe.edu.cn</strong>”
          </p>
          <a
            href="https://info.swufe.edu.cn/xywfw/dzyx/xsyx.htm?utm_source=chatgpt.com"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-blue-600 underline hover:text-blue-700 dark:text-blue-400"
          >
            来源：西南财经大学信息化与数据管理处 · 学生邮箱说明
            <ArrowUpRightIcon className="h-3 w-3" />
          </a>
        </div>
      </header>

      {/* 目录快速导航 */}
      <nav aria-label="教程目录" className="mt-6 rounded-[6px] border border-border/70 bg-surface-raised/40 p-4">
        <div className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground-subtle">
          INDEX / 教程目录
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs text-foreground-muted sm:grid-cols-2 sm:text-sm">
          <a href="#h-1" className="hover:text-primary hover:underline">1. 我的学生邮箱是什么？</a>
          <a href="#h-2" className="hover:text-primary hover:underline">2. 如何登录学生邮箱？</a>
          <a href="#h-3" className="hover:text-primary hover:underline">3. 为什么输入密码后还要验证？</a>
          <a href="#h-4" className="hover:text-primary hover:underline">4. 忘记密码怎么办？</a>
          <a href="#h-5" className="hover:text-primary hover:underline">5. 如何完成 LLeeX 校园认证？</a>
          <a href="#h-6" className="hover:text-primary hover:underline">6. 一直收不到验证码怎么办？</a>
          <a href="#h-7" className="hover:text-primary hover:underline">7. “西财校园认证”到底证明了什么？</a>
          <a href="#h-8" className="hover:text-primary hover:underline">8. LLeeX 能看到我的其他邮件吗？</a>
          <a href="#h-9" className="hover:text-primary hover:underline">9. 在 Outlook / Foxmail 等客户端使用 (993/995特别说明)</a>
          <a href="#h-10" className="hover:text-primary hover:underline">10. 学生邮箱还能怎么使用？</a>
          <a href="#h-11" className="hover:text-primary hover:underline">11. 官方资料核对与服务电话</a>
        </div>
      </nav>

      {/* 章节正文 */}
      <div className="mt-10 space-y-10 text-foreground-intense">
        {/* 1 */}
        <section id="h-1" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            1. 我的学生邮箱是什么？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            西财学生邮箱的统一规范格式为：
          </p>
          <div className="mt-2 rounded-[4px] border border-border/80 bg-surface-raised/60 p-3 font-mono text-sm text-foreground-intense">
            学号@smail.swufe.edu.cn
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            例如，假设你的学号是 <code className="font-mono text-foreground-intense">42402000</code>，那么邮箱地址即为：
            <span className="font-mono font-medium text-foreground-intense"> 42402000@smail.swufe.edu.cn</span>。
          </p>
          <div className="mt-3 rounded-[4px] border border-border/70 bg-surface-raised/30 p-3 text-xs text-foreground-muted">
            <span className="font-semibold text-foreground-intense">西财官方说明：</span>
            <p className="mt-1 italic">
              “登录名：学号@smail.swufe.edu.cn；重置密码点击‘忘记密码？’。”
            </p>
            <p className="mt-1 text-[11px] text-foreground-subtle">
              — 西南财经大学信息化与数据管理处
            </p>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            因此，在 LLeeX 提示输入校园邮箱时，直接输入完整的 <code className="font-mono text-foreground-intense">学号@smail.swufe.edu.cn</code> 即可。
          </p>
        </section>

        {/* 2 */}
        <section id="h-2" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            2. 如何登录学生邮箱？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            访问西南财经大学学生邮箱官方 Web 登录系统：
          </p>
          <div className="mt-2">
            <a
              href="https://smail.swufe.edu.cn/?utm_source=chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              打开 smail.swufe.edu.cn
              <ArrowUpRightIcon className="ml-1 h-3.5 w-3.5" />
            </a>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            登录页面提供用户名、密码、二次验证、“忘记密码”及 SSL 安全登录功能。登录时使用完整邮箱账号（学号@smail.swufe.edu.cn）和对应的邮箱密码。
          </p>
        </section>

        {/* 3 */}
        <section id="h-3" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            3. 为什么输入密码以后还要验证？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            这是学校系统的正常安全机制。西南财经大学已为全校电子邮件系统全面启用了<strong>双因子认证 (2FA)</strong>。
          </p>
          <div className="mt-3 rounded-[4px] border border-border/70 bg-surface-raised/30 p-3 text-xs leading-[1.72] text-foreground-muted">
            <span className="font-semibold text-foreground-intense">西财官方通知原文（2023年5月）：</span>
            <p className="mt-1 italic">
              “邮件登录时需输入网络服务账号密码后，使用二次验证方式完成邮箱登录。”
            </p>
            <a
              href="https://info.swufe.edu.cn/info/1008/1059.htm?utm_source=chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-primary underline"
            >
              查看学校双因子认证通知原文
              <ArrowUpRightIcon className="h-3 w-3" />
            </a>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            标准登录认证流为：
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="rounded-[4px] border border-border bg-surface-raised/70 px-2 py-1">邮箱账号</span>
            <span>→</span>
            <span className="rounded-[4px] border border-border bg-surface-raised/70 px-2 py-1">密码</span>
            <span>→</span>
            <span className="rounded-[4px] border border-primary/30 bg-primary/10 px-2 py-1 text-primary">二次验证 (短信/微信/论客)</span>
            <span>→</span>
            <span className="rounded-[4px] border border-success/30 bg-success-subtle px-2 py-1 text-success-strong dark:text-success">成功进入收件箱</span>
          </div>
          <p className="mt-3 text-xs leading-[1.72] text-foreground-muted">
            对于留学生或无法接收短信的同学，学校通知中明确支持微信、论客 App 或绑定第三方备用邮箱接收验证码。
          </p>
        </section>

        {/* 4 */}
        <section id="h-4" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            4. 忘记密码怎么办？
          </h2>
          <div className="space-y-3 text-sm leading-[1.72] text-foreground-muted">
            <p>
              <strong>途径一：登录页自助找回</strong><br />
              访问 <a href="https://smail.swufe.edu.cn" target="_blank" rel="noopener noreferrer" className="text-primary underline">smail.swufe.edu.cn</a> 点击「忘记密码？」，系统将引导通过预留绑定的手机号或密保进行修改。
            </p>
            <p>
              <strong>途径二：邮箱内部修改</strong><br />
              若当前已保持登录，可在 Coremail 系统内依次进入：<br />
              <code className="rounded bg-surface-raised px-1.5 py-0.5 font-mono text-xs text-foreground-intense">个人设置 → 账号信息 → 密码设置</code>。
            </p>
            <p>
              <strong>途径三：联系学校网信服务中心人工重置</strong><br />
              若密码找回失败，请致电西南财经大学网络服务热线：
            </p>
            <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
              <div className="rounded-[4px] border border-border/70 bg-surface-raised/30 p-2.5">
                <span className="font-semibold text-foreground-intense">柳林校区热线：</span>
                <div className="mt-1 font-mono text-foreground-muted">
                  028-87092701 / 87092702 / 87092703
                </div>
              </div>
              <div className="rounded-[4px] border border-border/70 bg-surface-raised/30 p-2.5">
                <span className="font-semibold text-foreground-intense">光华校区热线：</span>
                <div className="mt-1 font-mono text-foreground-muted">
                  028-87352389 / 87352390 / 87352391
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5 */}
        <section id="h-5" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            5. 如何完成 LLeeX 校园认证？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 采用无密码的安全邮件验证码协议：
          </p>
          <ol className="mt-3 list-decimal ps-5 space-y-1.5 text-sm leading-[1.72] text-foreground-muted">
            <li>在 LLeeX 认证窗口填写你的 <code className="font-mono text-foreground-intense">学号@smail.swufe.edu.cn</code>；</li>
            <li>点击「发送验证码」；</li>
            <li>打开浏览器登录西财学生邮箱；</li>
            <li>在收件箱中查收来自 LLeeX 的一次性验证码邮件（6位数字）；</li>
            <li>复制验证码并返回 LLeeX 输入；</li>
            <li>完成认证，账号即刻获得「西财校园认证」徽标。</li>
          </ol>
          <div className="mt-4 rounded-[6px] border border-border/80 bg-surface-raised/40 p-3 font-mono text-xs leading-relaxed text-foreground-muted">
            <div className="text-primary dark:text-blue-400 font-bold mb-1">认证时序示意：</div>
            LLeeX 平台 ──(发送随机验证码)──▶ xxxx@smail.swufe.edu.cn<br />
            &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;│<br />
            用户登录西财官方邮箱查收 ◀────────┘<br />
            │<br />
            └───(将 6 位验证码填回 LLeeX)──▶ 校验通过 · 授予校园认证 ✓
          </div>
          <div className="mt-3 rounded-[4px] border border-success/20 bg-success-subtle/40 p-3 text-xs leading-[1.72] text-success-emphasis dark:text-success">
            <strong>安全第一准则：</strong> LLeeX 绝不需要、也绝不要求你输入西财邮箱密码或网络账号密码。平台仅验证发送至该邮箱的一次性验证码是否正确。
          </div>
        </section>

        {/* 6 */}
        <section id="h-6" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            6. 一直收不到 LLeeX 验证码怎么办？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            如果未在 1 分钟内收到邮件，请依次排查：
          </p>
          <ul className="mt-2 list-disc ps-5 space-y-1 text-sm leading-[1.72] text-foreground-muted">
            <li><strong>核对学号与后缀</strong>：确认填写的学号无漏字，后缀必须完整包含 <code className="font-mono text-foreground-intense">@smail.swufe.edu.cn</code>；</li>
            <li><strong>检查垃圾邮件箱</strong>：部分邮件过滤规则可能将自动邮件误归入“垃圾邮件”或“订阅邮件”文件夹；</li>
            <li><strong>刷新收件箱</strong>：Coremail 网页端建议点击左上角「刷新」按钮拉取最新邮件；</li>
            <li><strong>发送频率限制</strong>：为防止滥用，同一邮箱每 60 秒限请求一次验证码。</li>
          </ul>
          <p className="mt-3 text-xs text-foreground-subtle">
            提示：若西财邮箱本身无法登录，请先通过第 4 节找回邮箱密码，切勿在 LLeeX 反复重复点击重试。
          </p>
        </section>

        {/* 7 */}
        <section id="h-7" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            7. “西财校园认证”到底证明了什么？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 的校园认证证明的是：<strong>当前账号的所有者对一个合法的西财学生邮箱拥有实际控制权</strong>。
          </p>
          <div className="mt-3 rounded-[4px] border border-warning/20 bg-warning-subtle/40 p-3 text-xs leading-[1.72] text-foreground-muted">
            <span className="font-semibold text-warning-strong dark:text-warning">重要边界提示：校园认证 ≠ 现实实名担保</span>
            <p className="mt-1">
              它不表示 LLeeX 采集或掌握了用户的身份证信息、真实姓名、实时学籍、年级专业，亦不代表平台为该用户的挂牌品质、人格信用或交易履约能力提供任何连带保证。
            </p>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            这与《LLeeX EURA 终端用户规则协议》第 5 条的定义完全一致。线下交割实物或大额交易时，请务必当面核验。
          </p>
        </section>

        {/* 8 */}
        <section id="h-8" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            8. LLeeX 能看到邮箱里的其他邮件吗？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            <strong>绝对不能。</strong>
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            LLeeX 仅通过系统 SMTP 发送一封包含随机验证码的邮件，系统不具有任何读取、同步或访问你收件箱的权限。
          </p>
          <p className="mt-2 text-sm leading-[1.72] text-foreground-muted">
            若有任何冒充 LLeeX 的外部钓鱼页面索取你的邮箱登录密码、微信二次授权或短信密码，请立即关闭并向平台举报。
          </p>
        </section>

        {/* 9 */}
        <section id="h-9" className="scroll-mt-20 border-b border-border/50 pb-8">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
              9. 可以在 Outlook、Foxmail 等客户端使用吗？
            </h2>
            <span className="rounded-[4px] bg-warning-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-warning-strong dark:text-warning">
              包含 993/995 端口说明
            </span>
          </div>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            可以。学校官方学生云邮箱支持通过标准 POP3 / IMAP / SMTP 协议连接第三方邮件客户端。
          </p>

          {/* 官方页面列出配置对比 */}
          <div className="mt-3 overflow-x-auto rounded-[6px] border border-border/80">
            <table className="w-full text-left font-mono text-xs">
              <thead className="border-b border-border bg-surface-raised/70 text-foreground-subtle">
                <tr>
                  <th className="px-3 py-2">协议</th>
                  <th className="px-3 py-2">服务器地址</th>
                  <th className="px-3 py-2">官方学生邮箱页标注端口</th>
                  <th className="px-3 py-2">Coremail 及教工页标准端口</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60 text-foreground-muted">
                <tr>
                  <td className="px-3 py-2 font-bold text-foreground-intense">SMTP (发信)</td>
                  <td className="px-3 py-2">smail.swufe.edu.cn</td>
                  <td className="px-3 py-2">25 / 465 (SSL)</td>
                  <td className="px-3 py-2 text-success-strong dark:text-success">25 / 465 (SSL)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-bold text-foreground-intense">POP3 (收信)</td>
                  <td className="px-3 py-2">smail.swufe.edu.cn</td>
                  <td className="px-3 py-2 text-warning-strong dark:text-warning">110 / 993 (注：页面疑有笔误)</td>
                  <td className="px-3 py-2 text-success-strong dark:text-success">110 / 995 (SSL 标准)</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-bold text-foreground-intense">IMAP (推荐收信)</td>
                  <td className="px-3 py-2">smail.swufe.edu.cn</td>
                  <td className="px-3 py-2 text-warning-strong dark:text-warning">143 / 995 (注：页面疑有笔误)</td>
                  <td className="px-3 py-2 text-success-strong dark:text-success">143 / 993 (SSL 标准)</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 端口矛盾说明 */}
          <div className="mt-4 rounded-[6px] border border-border/70 bg-surface-raised/30 p-3.5 text-xs leading-[1.72] text-foreground-muted">
            <span className="font-semibold text-foreground-intense">关于 993 / 995 端口的客观核对说明：</span>
            <p className="mt-1">
              西财当前学生邮箱说明页面中将 POP3 SSL 标为 993、IMAP SSL 标为 995；而同一系统的 Coremail 客户端帮助文档与西财教职工邮箱说明页面中，均采用行业通用的 <strong>IMAP SSL: 993</strong> 与 <strong>POP3 SSL: 995</strong>。
            </p>
            <p className="mt-1 text-foreground-intense">
              建议配置方案（优先推荐）：
            </p>
            <ul className="mt-1 list-disc ps-4 space-y-0.5 font-mono">
              <li>收信服务器 (IMAP): smail.swufe.edu.cn | 端口 993 | 开启 SSL/TLS</li>
              <li>发信服务器 (SMTP): smail.swufe.edu.cn | 端口 465 | 开启 SSL/TLS</li>
            </ul>
            <p className="mt-2 text-[11px] text-foreground-subtle">
              注意：配置第三方邮件客户端并非完成 LLeeX 校园认证的必要条件。你只需通过普通网页浏览器登录并查看验证码即可。
            </p>
          </div>
        </section>

        {/* 10 */}
        <section id="h-10" className="scroll-mt-20 border-b border-border/50 pb-8">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            10. 学生邮箱还能怎么使用？
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            根据西南财经大学信息化与数据管理处规定，学生云邮箱提供：
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-[4px] border border-border/70 bg-surface-raised/40 p-2.5 text-center">
              <span className="font-semibold text-foreground-intense">10 GB 存储空间</span>
              <p className="mt-0.5 text-[11px] text-foreground-subtle">云端大容量存储</p>
            </div>
            <div className="rounded-[4px] border border-border/70 bg-surface-raised/40 p-2.5 text-center">
              <span className="font-semibold text-foreground-intense">全终端覆盖</span>
              <p className="mt-0.5 text-[11px] text-foreground-subtle">Web / iOS / Android</p>
            </div>
            <div className="rounded-[4px] border border-border/70 bg-surface-raised/40 p-2.5 text-center">
              <span className="font-semibold text-foreground-intense">学术与对外通信</span>
              <p className="mt-0.5 text-[11px] text-foreground-subtle">学术投稿与实习投递</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-foreground-subtle">
            依据学校《网络与信息服务管理办法》，学生云邮箱为全校同学提供终身或在校期间合规通信保障。
          </p>
        </section>

        {/* 11 */}
        <section id="h-11" className="scroll-mt-20 pb-4">
          <h2 className="text-lg font-bold tracking-tight text-foreground-intense">
            11. 官方资料核对入口
          </h2>
          <p className="mt-3 text-sm leading-[1.72] text-foreground-muted">
            以下资料均可直接在西南财经大学官方站点查验核对：
          </p>
          <div className="mt-3 space-y-2 text-xs">
            <a
              href="https://smail.swufe.edu.cn/?utm_source=chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-[4px] border border-border/70 bg-surface-raised/30 p-2.5 hover:border-primary/50"
            >
              <div>
                <div className="font-medium text-foreground-intense">西财学生邮箱 Web 登录入口</div>
                <div className="font-mono text-[11px] text-foreground-subtle">smail.swufe.edu.cn</div>
              </div>
              <ArrowUpRightIcon className="h-4 w-4 text-foreground-subtle" />
            </a>
            <a
              href="https://info.swufe.edu.cn/xywfw/dzyx/xsyx.htm?utm_source=chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-[4px] border border-border/70 bg-surface-raised/30 p-2.5 hover:border-primary/50"
            >
              <div>
                <div className="font-medium text-foreground-intense">信息化与数据管理处 · 学生邮箱官方说明</div>
                <div className="font-mono text-[11px] text-foreground-subtle">info.swufe.edu.cn/xywfw/dzyx/xsyx.htm</div>
              </div>
              <ArrowUpRightIcon className="h-4 w-4 text-foreground-subtle" />
            </a>
            <a
              href="https://info.swufe.edu.cn/info/1008/1059.htm?utm_source=chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-[4px] border border-border/70 bg-surface-raised/30 p-2.5 hover:border-primary/50"
            >
              <div>
                <div className="font-medium text-foreground-intense">西财电子邮件系统双因子认证通知</div>
                <div className="font-mono text-[11px] text-foreground-subtle">info.swufe.edu.cn/info/1008/1059.htm</div>
              </div>
              <ArrowUpRightIcon className="h-4 w-4 text-foreground-subtle" />
            </a>
            <a
              href="https://smail.swufe.edu.cn/coremail/help/login.jsp?utm_source=chatgpt.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between rounded-[4px] border border-border/70 bg-surface-raised/30 p-2.5 hover:border-primary/50"
            >
              <div>
                <div className="font-medium text-foreground-intense">Coremail 帮助中心 · 登录与密码指南</div>
                <div className="font-mono text-[11px] text-foreground-subtle">smail.swufe.edu.cn/coremail/help/login.jsp</div>
              </div>
              <ArrowUpRightIcon className="h-4 w-4 text-foreground-subtle" />
            </a>
          </div>
        </section>
      </div>

      {/* 尾部宣言 */}
      <div className="mt-12 rounded-[6px] border border-border/80 bg-surface-raised/40 p-6 text-center">
        <div className="font-mono text-xs font-bold tracking-wider text-primary dark:text-blue-400">
          LLeeX · 柳林电子交易所
        </div>
        <p className="mt-2 text-sm font-semibold text-foreground-intense">
          校园认证验证的是校园邮箱控制权，而不是现实身份或交易信用。
        </p>
        <p className="mt-1 text-xs text-foreground-subtle">
          保护邮箱密码，只提交一次性验证码。
        </p>
      </div>

      {/* 底部导航 */}
      <nav aria-label="相关导航" className="mt-10 flex flex-wrap gap-3 border-t border-border/70 pt-6">
        <Link href="/eura" prefetch={false} className={buttonVariants({ variant: "outline", size: "sm" })}>
          查看 LLeeX EURA 协议
        </Link>
        <Link href="/market" prefetch={false} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          进入市集大厅
        </Link>
      </nav>
    </main>
  );
}
