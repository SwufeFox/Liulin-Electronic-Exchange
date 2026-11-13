"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Form } from "@appica/ui-react/form";
import { Field, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import { loginAction, type AuthState } from "@/app/actions/auth";
export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<AuthState, FormData>(loginAction, {});
  const [account, setAccount] = useState("");
  const passwordRef = useRef<HTMLInputElement>(null);
  const accountRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pending && state.error) {
      if (passwordRef.current) passwordRef.current.value = "";
      (accountRef.current?.value.trim() ? passwordRef : accountRef).current?.focus();
    }
  }, [state, pending]);

  useEffect(() => {
    if (state.ok && state.redirectTo) {
      router.push(state.redirectTo);
      router.refresh();
    }
  }, [state.ok, state.redirectTo, router]);

  return (
    <Form action={formAction} errors={state.fieldErrors} onReset={(event) => event.preventDefault()} className="space-y-4">
      <input type="hidden" name="next" value={next} />

      <Field name="account" validate={(value) => (String(value).trim() ? null : "请输入用户名或邮箱")}>
        <FieldLabel>用户名或邮箱</FieldLabel>
        <Input ref={accountRef} name="account" value={account} onChange={(event) => setAccount(event.target.value)} autoComplete="username" placeholder="例如 chenxi" autoFocus />
        <FieldError />
      </Field>

      <Field name="password" validate={(value) => (String(value) ? null : "请输入密码")}>
        <FieldLabel>密码</FieldLabel>
        <Input ref={passwordRef} name="password" type="password" autoComplete="current-password" placeholder="请输入密码" aria-describedby={state.error ? "login-error" : undefined} />
        <FieldError />
      </Field>

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription id="login-error" className="text-xs leading-5">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "登录中……" : "登录 LLeeX"}
      </Button>

      <p className="text-center text-xs text-foreground-subtle">
        邮箱还没验证？{" "}
        <Link href={`/register/recover?next=${encodeURIComponent(next)}`} prefetch={false} className="font-medium text-primary">
          重新发送确认邮件
        </Link>
      </p>
      <p className="text-center text-xs text-foreground-subtle">
        <Link href="/reset-password" prefetch={false} className="font-medium text-primary">
          忘记密码？
        </Link>
      </p>
      <p className="text-center text-xs text-foreground-subtle">
        还没有账号？{" "}
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          prefetch={false}
          className="font-medium text-primary"
        >
          注册一个
        </Link>
      </p>
    </Form>
  );
}
