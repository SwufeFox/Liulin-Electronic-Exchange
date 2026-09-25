"use client";

import { useEffect, useState, useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "@appica/ui-react/hooks/use-theme";
import {
  SearchIcon,
  ArrowRightIcon,
} from "@appica/icons-react";

type ActionItem = {
  id: string;
  category: "NAV" | "ACTION" | "SEARCH";
  title: string;
  subtitle?: string;
  shortcut?: string;
  href?: string;
  perform?: () => void;
};

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [, startTransition] = useTransition();

  const isDark = resolvedTheme === "dark";

  // 全局键盘监听器 (⌘K / Ctrl+K) 与自定义事件
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape" && open) {
        setOpen(false);
      }
    }

    function handleOpenEvent() {
      setOpen(true);
    }

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("open-command-palette", handleOpenEvent);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("open-command-palette", handleOpenEvent);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const baseItems: ActionItem[] = [
    {
      id: "market",
      category: "NAV",
      title: "进入市集大厅",
      subtitle: "浏览全校学习资料、闲置与需求挂牌",
      shortcut: "G M",
      href: "/market",
    },
    {
      id: "substitute",
      category: "NAV",
      title: "代课互助 · 双向期权盘口",
      subtitle: "连续课节买卖双向申报与撮合行情",
      shortcut: "G S",
      href: "/substitute",
    },
    {
      id: "publish",
      category: "NAV",
      title: "发布挂牌 · 登记新资产",
      subtitle: "挂牌你的学习笔记、考试真题或校园闲置",
      shortcut: "G P",
      href: "/publish",
    },
    {
      id: "orders",
      category: "NAV",
      title: "我的委托与清算订单",
      subtitle: "查看买入、卖出与线下交割进度",
      shortcut: "G O",
      href: "/orders",
    },
    {
      id: "notices",
      category: "NAV",
      title: "提示设置",
      subtitle: "浏览器系统提示，以及接收提示的邮箱",
      shortcut: "G N",
      href: "/settings/notices",
    },
    {
      id: "eura",
      category: "NAV",
      title: "LLeeX EURA · 终端用户规则协议",
      subtitle: "服务范围、挂牌规范、交割安全与 Notice-and-Takedown 细则",
      shortcut: "G E",
      href: "/eura",
    },
    {
      id: "help-email",
      category: "NAV",
      title: "西财学生邮箱使用与校园认证指引",
      subtitle: "Smail 登录、双因子认证、密码找回与客户端 993/995 端口说明",
      shortcut: "G H",
      href: "/help/email",
    },
    {
      id: "theme",
      category: "ACTION",
      title: isDark ? "切换为日间明亮模式 (Light Mode)" : "切换为极夜深色模式 (Dark Mode)",
      subtitle: isDark ? "西财光华蓝与冷调纸面灰" : "Linear 炭黑与高亮科技蓝",
      shortcut: "T T",
      perform: () => setTheme(isDark ? "light" : "dark"),
    },
    {
      id: "filter-exam",
      category: "ACTION",
      title: "筛选：期末复习 & 往年真题",
      subtitle: "快速定位考试周高频考点总结与真题",
      href: "/market?q=期末",
    },
    {
      id: "filter-396",
      category: "ACTION",
      title: "筛选：考研 396 经济类联考",
      subtitle: "数学、逻辑与写作高分复习笔记",
      href: "/market?q=考研",
    },
  ];

  const searchItems: ActionItem[] = query.trim()
    ? [
        {
          id: `search-${query}`,
          category: "SEARCH",
          title: `全站检索标的："${query}"`,
          subtitle: "按回车立即在集市大厅执行深度搜索",
          shortcut: "↵",
          href: `/market?q=${encodeURIComponent(query.trim())}`,
        },
        {
          id: `search-course-${query}`,
          category: "SEARCH",
          title: `按课程检索：[${query}] 挂牌资产`,
          subtitle: "筛选对应课程下的全部复习与课件资料",
          href: `/market?q=${encodeURIComponent(query.trim())}&kind=RESOURCE`,
        },
      ]
    : [];

  const filteredItems = query.trim()
    ? [
        ...searchItems,
        ...baseItems.filter(
          (item) =>
            item.title.toLowerCase().includes(query.toLowerCase()) ||
            item.subtitle?.toLowerCase().includes(query.toLowerCase())
        ),
      ]
    : baseItems;

  const executeItem = (item: ActionItem) => {
    setOpen(false);
    if (item.perform) {
      item.perform();
    } else if (item.href) {
      startTransition(() => {
        router.push(item.href!);
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % filteredItems.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const current = filteredItems[selectedIndex];
      if (current) executeItem(current);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="全局指令终端"
      className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24"
    >
      {/* 磨砂背景蒙层 */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={() => setOpen(false)}
      />

      {/* 命令面板主体 */}
      <div className="relative w-full max-w-xl overflow-hidden rounded-[8px] border border-slate-200/90 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/[0.12] dark:bg-[#12141a]/95 animate-in fade-in zoom-in-95 duration-150">
        {/* 输入框区域 */}
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 dark:border-white/[0.08]">
          <SearchIcon className="size-4 shrink-0 text-neutral-400 dark:text-neutral-500" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder="输入指令、关键词或标的代码 (如 JLJ, 396)..."
            className="w-full bg-transparent font-sans text-sm text-foreground-intense placeholder:text-neutral-400 focus:outline-none dark:placeholder:text-neutral-500"
          />
          <kbd className="hidden shrink-0 rounded-[3px] border border-slate-200/90 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-neutral-500 dark:border-white/[0.1] dark:bg-white/[0.05] sm:inline-block">
            ESC
          </kbd>
        </div>

        {/* 快捷结果列表 */}
        <div
          ref={listRef}
          className="max-h-[360px] overflow-y-auto p-2 scrollbar-none divide-y divide-slate-100/50 dark:divide-white/[0.04]"
        >
          {filteredItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-mono text-xs text-neutral-400 dark:text-neutral-500">
                未检索到与 &quot;{query}&quot; 匹配的指令或挂牌标的
              </p>
              <p className="mt-1 text-[11px] text-neutral-400">
                按回车直接进入市集大厅查看全量检索结果
              </p>
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const active = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => executeItem(item)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`group flex cursor-pointer items-center justify-between rounded-[4px] px-3 py-2 transition-colors ${
                    active
                      ? "bg-primary/10 text-primary dark:bg-blue-500/15 dark:text-blue-400"
                      : "text-neutral-700 hover:bg-slate-50 dark:text-neutral-200 dark:hover:bg-white/[0.04]"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-xs font-semibold">
                      <span className="truncate">{item.title}</span>
                      {item.category === "SEARCH" ? (
                        <span className="rounded-[2px] bg-primary/15 px-1 font-mono text-[9px] font-bold text-primary dark:text-blue-300">
                          SEARCH
                        </span>
                      ) : null}
                    </p>
                    {item.subtitle ? (
                      <p className="mt-0.5 truncate font-sans text-[11px] text-neutral-400 dark:text-neutral-500">
                        {item.subtitle}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-2 ms-3">
                    {item.shortcut ? (
                      <kbd className="rounded-[3px] border border-slate-200/80 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] text-neutral-500 dark:border-white/[0.08] dark:bg-white/[0.05]">
                        {item.shortcut}
                      </kbd>
                    ) : null}
                    <ArrowRightIcon className={`size-3 transition-transform ${active ? "translate-x-0.5 text-primary dark:text-blue-400" : "opacity-0"}`} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* 底部键盘指引条 */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 font-mono text-[10px] text-neutral-400 dark:border-white/[0.06] dark:bg-[#0e0f14]/80">
          <div className="flex items-center gap-3">
            <span>↑↓ 切换选择</span>
            <span>↵ 执行确认</span>
          </div>
          <span>LLeeX 柳林电子交易所终端 v2.4</span>
        </div>
      </div>
    </div>
  );
}
