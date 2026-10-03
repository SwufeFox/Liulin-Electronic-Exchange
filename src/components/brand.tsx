import Link from "next/link";

/**
 * 主标志的几何标记。
 *
 * 横向三层色带表达信息与资源的层叠流通，左侧指向左的折角（上下两臂）
 * 表达双向撮合；整体同时读出 L / E / X 三个字母。
 * 顶层与底层用 currentColor，中间层压到 45% 透明度做层级区分。
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 192 192"
      className={className}
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M58 2 4 40v47l54-36z" fill="currentColor" />
      <path d="M81 42h107l-18 37H58z" fill="currentColor" />
      <path d="M57 97h114l17 34H68z" fill="currentColor" fillOpacity=".45" />
      <path d="M4 99v51l59 40h124v-40H79z" fill="currentColor" />
    </svg>
  );
}

const MARK_TONE = "text-[#0B345D] dark:text-white";
const WORD_TONE = "text-[#0B345D] dark:text-white";
const SUB_TONE = "text-[#87A1B6] dark:text-foreground-subtle";

export function Brand({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      prefetch={false}
      className={`group inline-flex min-w-0 items-center gap-2.5 ${className}`}
      aria-label="LLeeX 柳林电子交易所首页"
    >
      <LogoMark
        className={`h-7 w-7 shrink-0 transition-colors group-hover:text-primary ${MARK_TONE}`}
      />
      <span className="flex min-w-0 flex-col justify-center">
        <span
          className={`text-[17px] font-extrabold leading-none tracking-[-0.02em] transition-colors group-hover:text-primary ${WORD_TONE}`}
        >
          LLeeX
        </span>
        <span
          className={`mt-1 text-[9px] font-medium leading-none tracking-[0.2em] ${SUB_TONE}`}
        >
          柳林电子交易所
        </span>
      </span>
    </Link>
  );
}
