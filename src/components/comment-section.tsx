import type { CommentThread } from "@/server/posts";
import { MessageCircleIcon } from "@appica/icons-react";
import { formatRelativeTime } from "@/lib/format";
import { CommentForm } from "./comment-form";
import { UserAvatar } from "./user-avatar";

function CommentItem({ comment }: { comment: CommentThread }) {
  return (
    <div className="py-4">
      <div className="flex items-start gap-3">
        <UserAvatar user={comment.author} size="sm" className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-foreground-strong">
              {comment.author.displayName}
            </span>
            <span className="text-xs text-foreground-subtle">
              {formatRelativeTime(comment.createdAt)}
            </span>
          </div>
          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-foreground-muted">
            {comment.body}
          </p>

          {comment.replies.length > 0 ? (
            <div className="mt-3 space-y-3 border-l-2 border-border ps-4">
              {comment.replies.map((reply) => (
                <div key={reply.id}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-foreground-strong">
                      {reply.author.displayName}
                    </span>
                    <span className="text-xs text-foreground-subtle">
                      {formatRelativeTime(reply.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-foreground-muted">
                    {reply.body}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function CommentSection({
  postId,
  loginHref,
  isLoggedIn,
  comments,
}: {
  postId: string;
  loginHref: string;
  isLoggedIn: boolean;
  comments: CommentThread[];
}) {
  return (
    <section id="comments" className="scroll-mt-20">
      <div className="flex items-center gap-2">
        <MessageCircleIcon className="size-4 text-primary" />
        <h2 className="text-base font-semibold text-foreground-intense">
          评论 · {comments.reduce((sum, item) => sum + 1 + item.replies.length, 0)}
        </h2>
      </div>

      <div className="mt-4">
        <CommentForm postId={postId} isLoggedIn={isLoggedIn} loginHref={loginHref} />
      </div>

      {comments.length === 0 ? (
        <p className="py-8 text-center text-xs text-foreground-subtle">
          还没有评论。成为第一个告诉同学这份资料是否值得看的人。
        </p>
      ) : (
        <div className="mt-2 divide-y divide-border">
          {comments.map((comment) => (
            <CommentItem key={comment.id} comment={comment} />
          ))}
        </div>
      )}
    </section>
  );
}