"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { confirmNotifyEmailAction, type NoticeSettingsState } from "@/app/actions/notices";

export function ConfirmNotifyEmail({ token }: { token: string }) {
  const [state, setState] = useState<NoticeSettingsState>({});

  useEffect(() => {
    let cancelled = false;
    confirmNotifyEmailAction(token).then((result) => {
      if (!cancelled) setState(result);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <main className="mx-auto max-w-xl px-4 pb-20 pt-16 sm:px-6">
      <h1 className="text-2xl font-bold tracking-tight text-foreground-intense">确认提示邮箱</h1>
      <div className="mt-6">
        {state.error ? (
          <Alert variant="error" layout="inline" className="p-4">
            <AlertDescription>{state.error}</AlertDescription>
          </Alert>
        ) : state.ok ? (
          <Alert variant="success" layout="inline" className="p-4">
            <AlertDescription>{state.message}</AlertDescription>
          </Alert>
        ) : (
          <p className="text-sm text-foreground-muted">正在确认……</p>
        )}
      </div>
      <Link href="/settings/notices" prefetch={false} className="mt-6 inline-block text-sm text-primary hover:underline">
        回到提示设置
      </Link>
    </main>
  );
}
