"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button, buttonVariants } from "@appica/ui-react/button";
import { Field, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Input } from "@appica/ui-react/input";
import { resetPasswordAction, type AuthState } from "@/app/actions/auth";
import { cn } from "@/lib/cn";

export function PasswordResetForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    resetPasswordAction,
    {},
  );

  if (state.ok) {
    return (
      <div className="space-y-5">
        <Alert variant="success" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.message}</AlertDescription>
        </Alert>
        <Link
          href="/login"
          prefetch={false}
          className={cn(buttonVariants({ size: "lg" }), "flex w-full items-center justify-center")}
        >
          去登录
        </Link>
      </div>
    );
  }

  return (
    <Form action={formAction} className="space-y-5">
      <input type="hidden" name="token" value={token} />

      <Field name="password">
        <FieldLabel>新密码</FieldLabel>
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="至少 8 位"
          required
        />
        <FieldError />
      </Field>

      <Field name="confirmPassword">
        <FieldLabel>确认新密码</FieldLabel>
        <Input
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          placeholder="再输入一次"
          required
        />
        <FieldError />
      </Field>

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "保存中……" : "设置新密码"}
      </Button>

      <p className="text-center text-xs text-foreground-subtle">
        链接已过期？{" "}
        <Link href="/reset-password" prefetch={false} className="font-medium text-primary">
          重新申请
        </Link>
      </p>
    </Form>
  );
}
