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
  showBadge = true,
  className = "",
}: {
  user: AvatarUser;
  size?: "2xs" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl" | number;
  showBadge?: boolean;
  className?: string;
}) {
  const verifiedRing = showBadge ? "ring-1.5 ring-primary/30 ring-offset-1 ring-offset-background" : "";

  return (
    <div className={`relative inline-flex shrink-0 rounded-full ${verifiedRing} ${className}`}>
      <Avatar size={size}>
        {user.avatarUrl ? (
          <AvatarImage src={user.avatarUrl} alt={user.displayName} />
        ) : null}
        <AvatarFallback className="bg-primary-soft/80 font-medium text-primary-strong">
          {initials(user.displayName)}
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