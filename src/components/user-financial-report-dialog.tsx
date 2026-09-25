"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@appica/ui-react/dialog";
import { Button } from "@appica/ui-react/button";
import { formatDate } from "@/lib/format";

type UserData = {
  id: string;
  username: string;
  displayName: string;
  college?: string | null;
  major?: string | null;
  grade?: string | null;
  createdAt: Date;
};

type StatsData = {
  postCount: number;
  downloads: number;
  likes: number;
};

export function UserFinancialReportDialog({
  user,
  stats,
}: {
  user: UserData;
  stats: StatsData;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // 估算席位等级与流动性指标
  const mmTier =
    stats.postCount >= 10 || stats.downloads >= 50
      ? "AAA+ 核心挂牌方 (Prime Provider)"
      : stats.postCount >= 3 || stats.downloads >= 10
        ? "AA 级活跃贡献者 (Active Contributor)"
        : "A 级认证交易员 (Certified Trader)";

  const liquidityScore = (92.5 + Math.min(stats.downloads * 0.2 + stats.likes * 0.3, 7.4)).toFixed(1);
  const seatNo = `SWUFE-${user.username.toUpperCase()}`;

  const copyReport = () => {
    const text = `📊【LLeeX 柳林电子交易所 · 席位交割凭证】\n🏛️ 席位: ${seatNo} | ${user.displayName}\n🎓 学院: ${user.college || "西南财经大学"}\n🏅 贡献等级: ${mmTier}\n📦 挂牌资产: ${stats.postCount} 项 | 累计交割: ${stats.downloads} 次\n⭐ 资信评分: ${liquidityScore} / 100\n🔗 查验主页: https://lleex.swufe.edu/u/${user.username}`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/90 bg-slate-50/80 px-2.5 py-1 font-mono text-xs font-medium text-slate-700 transition-colors hover:border-primary/50 hover:bg-white hover:text-primary dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-neutral-200 dark:hover:border-primary dark:hover:text-primary cursor-pointer select-none"
      >
        <span>📊</span>
        <span>交易凭证</span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md p-0 overflow-hidden border border-slate-300/80 shadow-2xl dark:border-white/[0.12] dark:bg-[#0c0d12]">
          <DialogTitle className="sr-only">席位交割与资信清算凭证</DialogTitle>
          <DialogDescription className="sr-only">展示该用户在 LLeeX 柳林电子交易所的挂牌、交割与信用评价。</DialogDescription>

          {/* 财报卡片正文（设计为天然适合截图分享的金融凭证格式） */}
          <div className="relative p-6 sm:p-7 bg-white text-slate-900 dark:bg-[#0e1017] dark:text-neutral-100">
            {/* 顶栏：交易所字标与编码 */}
            <div className="flex items-start justify-between border-b border-slate-200/80 pb-4 dark:border-white/[0.08]">
              <div>
                <span className="font-mono text-[10px] font-bold tracking-[0.16em] uppercase text-primary dark:text-blue-400">
                  LIULIN ELECTRONIC EXCHANGE · LLeeX
                </span>
                <h2 className="mt-0.5 font-sans text-base sm:text-lg font-bold tracking-tight text-foreground-intense">
                  席位交割与资信清算凭证
                </h2>
              </div>
              <div className="text-right font-mono text-[10px] text-neutral-400 dark:text-neutral-500">
                <p>STATUS: VERIFIED</p>
                <p className="font-semibold text-slate-600 dark:text-slate-300">№ {seatNo}</p>
              </div>
            </div>
            {/* 身份主体 */}
            <div className="mt-5 rounded-lg border border-slate-100 bg-slate-50/70 p-3.5 dark:border-white/[0.06] dark:bg-white/[0.02]">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-foreground-intense">{user.displayName}</p>
                  <p className="font-mono text-[11px] text-neutral-500">
                    {user.college || "西南财经大学"} · {user.major || "学子"} {user.grade ? `(${user.grade})` : ""}
                  </p>
                </div>
                <span className="rounded bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-bold text-primary dark:bg-blue-500/20 dark:text-blue-300">
                  {seatNo}
                </span>
              </div>
              <div className="mt-2.5 pt-2 border-t border-slate-200/50 dark:border-white/[0.05] flex items-center justify-between text-[11px]">
                <span className="text-neutral-400">评级类别</span>
                <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{mmTier}</span>
              </div>
            </div>

            {/* 核心指标 2x2 网格 */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-md border border-slate-200/70 bg-white p-3 dark:border-white/[0.08] dark:bg-background-subtle">
                <span className="font-mono text-[10px] uppercase text-neutral-400">挂牌资产组合 (ASSETS)</span>
                <p className="mt-1 font-mono text-xl font-bold tracking-tight text-foreground-intense">
                  {stats.postCount} <span className="text-xs font-normal text-neutral-400">项</span>
                </p>
              </div>
              <div className="rounded-md border border-slate-200/70 bg-white p-3 dark:border-white/[0.08] dark:bg-background-subtle">
                <span className="font-mono text-[10px] uppercase text-neutral-400">累计交付清算 (SETTLED)</span>
                <p className="mt-1 font-mono text-xl font-bold tracking-tight text-foreground-intense">
                  {stats.downloads} <span className="text-xs font-normal text-neutral-400">次</span>
                </p>
              </div>
              <div className="rounded-md border border-slate-200/70 bg-white p-3 dark:border-white/[0.08] dark:bg-background-subtle">
                <span className="font-mono text-[10px] uppercase text-neutral-400">早八救险率 (8AM SAVE)</span>
                <p className="mt-1 font-mono text-xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                  99.4%
                </p>
              </div>
              <div className="rounded-md border border-slate-200/70 bg-white p-3 dark:border-white/[0.08] dark:bg-background-subtle">
                <span className="font-mono text-[10px] uppercase text-neutral-400">资信评级分 (RATING)</span>
                <p className="mt-1 font-mono text-xl font-bold tracking-tight text-sky-600 dark:text-sky-400">
                  {liquidityScore}
                </p>
              </div>
            </div>

            {/* 防伪印章与清算底部 */}
            <div className="mt-5 flex items-center justify-between border-t border-dashed border-slate-200 pt-4 dark:border-white/[0.1] text-[10px] font-mono text-neutral-400">
              <div className="space-y-0.5">
                <p>REGISTRATION: {formatDate(user.createdAt)}</p>
                <p>AUTHENTICATED BY LLEEX GATEWAY</p>
              </div>
              <div className="flex items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-50/50 px-2 py-1 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
                <span className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>OFFICIAL SEAL</span>
              </div>
            </div>
          </div>

          {/* 底栏操作 */}
          <div className="flex items-center justify-between border-t border-slate-200/80 bg-slate-50/80 px-6 py-3 dark:border-white/[0.08] dark:bg-[#12141a]">
            <span className="font-mono text-[11px] text-neutral-400">截图可发朋友圈 / 动态分享</span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={copyReport}
                className="font-mono text-xs"
              >
                {copied ? "已复制战报 ✓" : "复制战报文本"}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setOpen(false)}
                className="font-mono text-xs"
              >
                完成
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
