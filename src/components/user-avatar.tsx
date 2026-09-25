import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@appica/ui-react/avatar";


export type AvatarUser = {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  contribution?: number;
  role?: string;
};

const AVATAR_PALETTES = [
  { bg: "bg-slate-100 dark:bg-slate-800", text: "text-slate-700 dark:text-slate-300" },
  { bg: "bg-zinc-100 dark:bg-zinc-800", text: "text-zinc-700 dark:text-zinc-300" },
  { bg: "bg-stone-100 dark:bg-stone-800", text: "text-stone-700 dark:text-stone-300" },
  { bg: "bg-neutral-100 dark:bg-neutral-800", text: "text-neutral-700 dark:text-neutral-300" },
  { bg: "bg-sky-50 dark:bg-sky-950/40", text: "text-sky-800 dark:text-sky-200" },
  { bg: "bg-amber-50 dark:bg-amber-950/40", text: "text-amber-800 dark:text-amber-200" },
  { bg: "bg-teal-50 dark:bg-teal-950/40", text: "text-teal-800 dark:text-teal-200" },
];

function getPalette(seed: string) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

function singleChar(name: string): string {
  const clean = name.trim();
  if (!clean) return "同";
  if (/[\u4e00-\u9fa5]/.test(clean)) {
    return clean.slice(-1);
  }
  return clean[0].toUpperCase();
}

export function UserAvatar({
  user,
  size = "sm",
  className = "",
}: {
  user: AvatarUser;
  size?: "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number;
  showBadge?: boolean;
  className?: string;
}) {
  const palette = getPalette(user.username || user.displayName);

  return (
    <div className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${className}`}>
      <Avatar size={size}>
        {user.avatarUrl ? (
          <AvatarImage src={user.avatarUrl} alt={user.displayName} />
        ) : null}
        <AvatarFallback className={`${palette.bg} ${palette.text} font-medium select-none text-[13px]`}>
          {singleChar(user.displayName)}
        </AvatarFallback>
      </Avatar>
    </div>
  );
}

export function UserChip({
  user,
  size = "sm",
  showBio = false,
  showBadge = true,
  className = "",
}: {
  user: AvatarUser & { bio?: string | null; college?: string | null };
  size?: "xs" | "sm" | "md";
  showBio?: boolean;
  showBadge?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={`/u/${user.username}`}
      className={`group inline-flex min-w-0 items-center gap-2 ${className}`}
    >
      <UserAvatar user={user} size={size === "md" ? "md" : "xs"} showBadge={showBadge} />
      <span className="min-w-0 flex items-center gap-1.5">
        <span className="truncate text-xs font-medium text-foreground-strong transition-colors group-hover:text-primary">
          {user.displayName}
        </span>
        {showBio && user.college ? (
          <span className="hidden truncate text-[11px] text-foreground-subtle sm:inline">
            · {user.college}
          </span>
        ) : null}
      </span>
    </Link>
  );
}