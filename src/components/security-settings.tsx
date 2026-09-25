"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Field, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Input } from "@appica/ui-react/input";
import {
  changePasswordAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  type AccountState,
  type SecurityData,
  type SecuritySessionItem,
} from "@/app/actions/account";
import { formatDateTime } from "@/lib/format";

type SecurityDataSuccess = Extract<SecurityData, { ok: true }>;

function SessionDetails({ session }: { session: SecuritySessionItem }) {
  const userAgent = session.userAgent?.trim() || "未知设备";
  const shortenedUserAgent = userAgent.length > 80 ? `${userAgent.slice(0, 80)}…` : userAgent;
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-medium text-foreground-strong" title={userAgent}>{shortenedUserAgent}</p>
      <p className="mt-1 text-xs text-foreground-subtle">登录于 {formatDateTime(session.createdAt)} · 到期 {formatDateTime(session.expiresAt)}</p>
    </div>
  );
}

function ActionMessage({ state }: { state: AccountState }) {
  if (state.error) return <Alert variant="error" layout="inline" className="p-3"><AlertDescription className="text-xs">{state.error}</AlertDescription></Alert>;
  if (state.ok && state.message) return <Alert variant="success" layout="inline" className="p-3"><AlertDescription className="text-xs">{state.message}</AlertDescription></Alert>;
  return null;
}

export function SecuritySettings({ data }: { data: SecurityDataSuccess }) {
  const router = useRouter();
  const [passwordState, passwordAction, passwordPending] = useActionState<AccountState, FormData>(changePasswordAction, {});
  const [revokeState, revokeAction, revokePending] = useActionState<AccountState, FormData>(revokeSessionAction, {});
  const [otherState, otherAction, otherPending] = useActionState<AccountState, FormData>(revokeOtherSessionsAction, {});

  useEffect(() => {
    if (passwordState.ok || revokeState.ok || otherState.ok) router.refresh();
  }, [passwordState.ok, revokeState.ok, otherState.ok, router]);

  const currentSession = data.sessions.find((session) => session.id === data.currentSessionId);
  const otherSessions = data.sessions.filter((session) => session.id !== data.currentSessionId);

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-8 sm:px-6 lg:px-8">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">账户安全</h1>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <Card contentProps={{ className: "gap-5" }}>
          <div><h2 className="text-base font-semibold text-foreground-intense">修改密码</h2><p className="mt-1 text-xs text-foreground-subtle">新密码至少 10 位；修改后其他设备会退出。</p></div>
          <Form action={passwordAction} errors={passwordState.fieldErrors} className="space-y-4">
            <Field name="currentPassword"><FieldLabel>当前密码</FieldLabel><Input name="currentPassword" type="password" autoComplete="current-password" /><FieldError /></Field>
            <Field name="newPassword"><FieldLabel>新密码</FieldLabel><Input name="newPassword" type="password" autoComplete="new-password" /><FieldError /></Field>
            <Field name="confirmPassword"><FieldLabel>确认新密码</FieldLabel><Input name="confirmPassword" type="password" autoComplete="new-password" /><FieldError /></Field>
            <ActionMessage state={passwordState} />
            <Button type="submit" disabled={passwordPending} className="w-full">{passwordPending ? "修改中……" : "修改密码"}</Button>
          </Form>
        </Card>

        <Card contentProps={{ className: "gap-5" }}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <h2 className="text-base font-semibold text-foreground-intense">登录设备</h2>
            <Form action={otherAction}><Button type="submit" size="sm" variant="outline" disabled={otherPending}>{otherPending ? "退出中……" : "退出其他设备"}</Button></Form>
          </div>
          <ActionMessage state={otherState} />
          {currentSession ? (
            <div className="rounded-lg border border-primary/40 bg-primary-subtle/30 p-4">
              <p className="mb-2 text-xs font-semibold text-primary-strong">当前设备</p>
              <div className="flex items-center justify-between gap-4"><SessionDetails session={currentSession} /><Form action={revokeAction}><input type="hidden" name="sessionId" value={currentSession.id} /><Button type="submit" size="sm" variant="ghost" disabled={revokePending}>退出</Button></Form></div>
            </div>
          ) : <Alert variant="error" layout="inline" className="p-3"><AlertDescription className="text-xs">当前会话已失效，请重新登录。</AlertDescription></Alert>}
          <div>
            <h3 className="text-sm font-semibold text-foreground-strong">其他设备（{otherSessions.length}）</h3>
            {otherSessions.length > 0 ? (
              <ul className="mt-3 divide-y divide-border rounded-lg border border-border">{otherSessions.map((session) => <li key={session.id} className="flex items-center justify-between gap-4 p-3"><SessionDetails session={session} /><Form action={revokeAction}><input type="hidden" name="sessionId" value={session.id} /><Button type="submit" size="sm" variant="ghost" disabled={revokePending}>退出</Button></Form></li>)}</ul>
            ) : <p className="mt-3 border-t border-border py-4 text-xs text-foreground-subtle">没有其他有效登录设备。</p>}
          </div>
          <ActionMessage state={revokeState} />
        </Card>
      </div>
    </main>
  );
}
