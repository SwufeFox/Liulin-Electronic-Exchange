import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@appica/ui-react/avatar";


export type AvatarUser = {
  username: string;
  displayName: string;
  avatarUrl?: string | null;
  contribution?: number;
  role?: string;
};

function initials(name: string) {
  const clean = name.trim();
  if (!clean) return "同学";
  return clean.slice(0, 2);
}

export function UserAvatar({
  user,
  size = "md",
  showBadge = false,
  className = "",
}: {
  user: AvatarUser;
  size?: "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number;
  showBadge?: boolean;
  className?: string;
}) {
  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <Avatar size={size}>
        {user.avatarUrl ? (
          <AvatarImage src={user.avatarUrl} alt={user.displayName} />
        ) : null}
        <AvatarFallback className="bg-primary-soft font-semibold text-primary-strong">
          {initials(user.displayName)}
        </AvatarFallback>
      </Avatar>
      {showBadge ? (
        <span
          title="西财实名认证"
          className="absolute -bottom-0.5 -right-0.5 flex size-3 items-center justify-center rounded-full bg-primary text-[8px] font-bold text-white ring-1.5 ring-background"
        >
          ✓
        </span>
      ) : null}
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
  const isMaker = (user.contribution ?? 0) >= 50 || user.role === "ADMIN" || user.role === "MODERATOR";

  return (
    <Link
      href={`/u/${user.username}`}
      className={`group inline-flex min-w-0 items-center gap-1.5 ${className}`}
    >
      <UserAvatar user={user} size={size === "md" ? "md" : "xs"} />
      <span className="min-w-0 flex items-center gap-1">
        <span className="truncate text-xs font-medium text-foreground-strong group-hover:text-primary">
          {user.displayName}
        </span>
        {showBadge ? (
          <span
            title="西财实名认证"
            className="inline-flex size-3.5 items-center justify-center rounded-full bg-primary text-[8px] font-bold text-white"
          >
            ✓
          </span>
        ) : null}
        {showBio && user.college ? (
          <span className="hidden truncate text-[11px] text-foreground-subtle sm:inline">
            · {user.college}
          </span>
        ) : null}
      </span>
    </Link>
  );
}