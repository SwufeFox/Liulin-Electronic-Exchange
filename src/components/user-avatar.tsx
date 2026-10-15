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
  { bg: "bg-cyan-100/80 dark:bg-cyan-950/60", text: "text-cyan-800 dark:text-cyan-200" },
  { bg: "bg-teal-100/80 dark:bg-teal-950/60", text: "text-teal-800 dark:text-teal-200" },
  { bg: "bg-amber-100/70 dark:bg-amber-950/55", text: "text-amber-800 dark:text-amber-200" },
  { bg: "bg-violet-100/70 dark:bg-violet-950/55", text: "text-violet-800 dark:text-violet-200" },
  { bg: "bg-blue-100/70 dark:bg-blue-950/55", text: "text-blue-800 dark:text-blue-200" },
  { bg: "bg-rose-100/70 dark:bg-rose-950/55", text: "text-rose-800 dark:text-rose-200" },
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
    <div className={`relative inline-flex shrink-0 items-center justify-center rounded-full ring-1 ring-border/80 shadow-2xs ${className}`}>
      <Avatar size={size}>
        {user.avatarUrl ? (
          <AvatarImage src={user.avatarUrl} alt={user.displayName} />
        ) : null}
        <AvatarFallback className={`${palette.bg} ${palette.text} font-semibold select-none text-[13px]`}>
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
      prefetch={false}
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