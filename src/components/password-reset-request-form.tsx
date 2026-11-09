"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Field, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Input } from "@appica/ui-react/input";
import { requestPasswordResetAction, type AuthState } from "@/app/actions/auth";

export function PasswordResetRequestForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    requestPasswordResetAction,
    {},
  );

  return (
    <Form action={formAction} className="space-y-5">
      <Field name="email">
        <FieldLabel>注册邮箱</FieldLabel>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="name@example.com"
          required
        />
        <FieldError />
      </Field>

      {state.error ? (
        <Alert variant="error" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.error}</AlertDescription>
        </Alert>
      ) : null}
      {state.ok ? (
        <Alert variant="success" layout="inline" className="p-3">
          <AlertDescription className="text-xs leading-5">{state.message}</AlertDescription>
        </Alert>
      ) : null}

      <Button type="submit" size="lg" disabled={pending} className="w-full">
        {pending ? "发送中……" : "发送重置链接"}
      </Button>

      <p className="text-center text-xs text-foreground-subtle">
        <Link href="/login" prefetch={false} className="font-medium text-primary">
          返回登录
        </Link>
      </p>
    </Form>
  );
}
