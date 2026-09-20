"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button, buttonVariants } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Field, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Textarea } from "@appica/ui-react/textarea";
import { createCommentAction, type CommentState } from "@/app/actions/social";

export function CommentForm({
  postId,
  isLoggedIn,
  loginHref,
}: {
  postId: string;
  isLoggedIn: boolean;
  loginHref: string;
}) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [state, formAction, pending] = useActionState<CommentState, FormData>(
    async (previous, formData) => {
      const result = await createCommentAction(previous, formData);
      if (result.ok) {
        setBody("");
        router.refresh();
      }
      return result;
    },
    {},
  );

  if (!isLoggedIn) {
    return (
      <Card contentProps={{ className: "items-center gap-3 py-4 text-center" }}>
        <p className="text-xs text-foreground-muted">
          登录后可以发表评论，告诉同学这份资料到底有没有用。
        </p>
        <a href={loginHref} className={buttonVariants({ variant: "primary", size: "sm" })}>
          登录后评论
        </a>
      </Card>
    );
  }

  return (
    <Card contentProps={{ className: "gap-3" }}>
      <Form action={formAction} errors={state.fieldErrors} className="space-y-3">
        <input type="hidden" name="postId" value={postId} />

        {state.error ? (
          <Alert variant="error" layout="inline" className="p-3">
            <AlertDescription className="text-xs">{state.error}</AlertDescription>
          </Alert>
        ) : null}

        <Field name="body">
          <FieldLabel>发表评论</FieldLabel>
          <Textarea
            name="body"
            rows={3}
            placeholder="这份资料内容准确吗？对你复习有帮助吗？给后面的同学一个参考。"
            value={body}
            onChange={(event) => setBody(event.target.value)}
          />
          <FieldError />
        </Field>

        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? "发布中……" : "发布评论"}
          </Button>
        </div>
      </Form>
    </Card>
  );
}
