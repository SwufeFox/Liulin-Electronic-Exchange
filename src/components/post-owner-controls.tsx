"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ownerTogglePostTakedownAction } from "@/app/actions/posts";

export function PostOwnerControls({
  postId,
  postSlug,
  status,
}: {
  postId: string;
  postSlug: string;
  status?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const isHidden = status === "HIDDEN";

  const handleToggle = () => {
    startTransition(async () => {
      await ownerTogglePostTakedownAction(postId);
      router.refresh();
    });
  };

  return (
    <div className="relative z-20 mt-2 flex items-center justify-between border-t border-border/40 pt-2 text-xs">
      <div className="flex items-center gap-1.5">
        {isHidden ? (
          <span className="rounded bg-background-muted px-1.5 py-0.5 text-[10px] font-medium text-foreground-subtle">
            已下架（仅自己可见）
          </span>
        ) : (
          <span className="text-[11px] text-foreground-subtle">公开中</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Link
          href={`/post/${postSlug}`}
          prefetch={false}
          className="text-[11px] text-foreground-muted hover:text-foreground-intense transition-colors"
        >
          查看详情
        </Link>
        <span className="text-border">·</span>
        <button
          type="button"
          disabled={pending}
          onClick={handleToggle}
          className="text-[11px] text-foreground-muted hover:text-error transition-colors disabled:opacity-50"
        >
          {pending ? "处理中..." : isHidden ? "重新上架" : "下架"}
        </button>
      </div>
    </div>
  );
}
