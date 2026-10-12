"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Form } from "@appica/ui-react/form";
import { Field, FieldLabel } from "@appica/ui-react/field";
import { Input } from "@appica/ui-react/input";
import {
  resendRegistrationConfirmationAction,
  type AuthState,
} from "@/app/actions/auth";

export function RegistrationRecoveryForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    resendRegistrationConfirmationAction,
    {},
  );

  return (
    <Form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <Field name="email">
        <FieldLabel>注册邮箱</FieldLabel>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field name="password">
        <FieldLabel>注册时使用的密码</FieldLabel>
        <Input name="password" type="password" autoComplete="current-password" required />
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
        {pending ? "正在发送……" : "重新发送确认邮件"}
      </Button>
      <p className="text-center text-xs text-foreground-subtle">
        想起密码了？{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} prefetch={false} className="font-medium text-primary">
          返回登录
        </Link>
      </p>
    </Form>
  );
}
