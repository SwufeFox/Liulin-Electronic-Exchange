"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { confirmRegistrationAction, type AuthState } from "@/app/actions/auth";

export function ConfirmRegistration({ token }: { token: string }) {
  const [state, setState] = useState<AuthState>({});
  useEffect(() => {
    let cancelled = false;
    confirmRegistrationAction(token).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => { cancelled = true; };
  }, [token]);

  return (
    <main className="mx-auto max-w-xl px-4 pb-20 pt-16 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-foreground-intense">完成邮箱验证</h1>
      <div className="mt-6">
        {state.error ? (
          <Alert variant="error" layout="inline" className="p-4"><AlertDescription>{state.error}</AlertDescription></Alert>
        ) : state.ok ? (
          <Alert variant="success" layout="inline" className="p-4"><AlertDescription>{state.message}</AlertDescription></Alert>
        ) : <p className="text-sm text-foreground-muted">正在确认……</p>}
      </div>
      <div className="mt-6 flex flex-wrap gap-4 text-sm">
        <Link href={state.redirectTo ?? "/login"} prefetch={false} className="text-primary hover:underline">前往登录</Link>
        {state.error ? (
          <Link href="/register/recover" prefetch={false} className="text-primary hover:underline">
            重新发送确认邮件
          </Link>
        ) : null}
      </div>
    </main>
  );
}
