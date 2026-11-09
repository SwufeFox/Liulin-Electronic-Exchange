"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Form } from "@appica/ui-react/form";
import { Field, FieldDescription, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import { registerAction, type AuthState } from "@/app/actions/auth";

export function RegisterForm({ next }: { next: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<AuthState, FormData>(registerAction, {});

  useEffect(() => {
    if (state.ok && state.redirectTo) {
      router.push(state.redirectTo);
      router.refresh();
    }
  }, [state.ok, state.redirectTo, router]);

  return (
    <Form action={formAction} errors={state.fieldErrors} className="space-y-4">
      <input type="hidden" name="next" value={next} />

      <Field
        name="username"
        validate={(value) => {
          const username = String(value).trim();
          if (!username) return "请输入用户名";
          if (!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(username)) {
            return "3-20 位字母、数字或下划线，必须以字母开头";
          }
          return null;
        }}
      >
        <FieldLabel>用户名</FieldLabel>
        <Input name="username" autoComplete="username" placeholder="例如 chenxi2026" />
        <FieldError />
      </Field>

      <Field
        name="displayName"
        validate={(value) => {
          const name = String(value).trim();
          if (!name) return "请输入昵称";
          if (name.length > 24) return "昵称最多 24 个字";
          return null;
        }}
      >
        <FieldLabel>昵称</FieldLabel>
        <Input
          name="displayName"
          autoComplete="nickname"
          maxLength={24}
          placeholder="同学们怎么称呼你"
        />
        <FieldError />
      </Field>

      <Field name="email">
        <FieldLabel>注册邮箱</FieldLabel>
        <Input name="email" type="email" autoComplete="email" required placeholder="name@example.edu.cn" />
        <FieldDescription>必须验证邮箱后才能完成注册和登录。</FieldDescription>
        <FieldError />
      </Field>

      <Field
        name="password"
        validate={(value) =>
          String(value).length >= 8 ? null : "密码至少 8 位"
        }
      >
        <FieldLabel>密码</FieldLabel>
        <Input name="password" type="password" autoComplete="new-password" placeholder="至少 8 位" />
        <FieldError />
      </Field>

      {state.ok && state.message ? (
        <Alert variant="success" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.message}</AlertDescription>
        </Alert>
      ) : null}

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.error}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "发送确认邮件中……" : "注册并验证邮箱"}
      </Button>

      <p className="text-center text-xs text-foreground-subtle">
        已经注册但还没验证邮箱？{" "}
        <Link href={`/register/recover?next=${encodeURIComponent(next)}`} prefetch={false} className="font-medium text-primary">
          重新发送确认邮件
        </Link>
      </p>
      <p className="text-center text-xs text-foreground-subtle">
        已有账号？{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} prefetch={false} className="font-medium text-primary">
          去登录
        </Link>
      </p>
    </Form>
  );
}
