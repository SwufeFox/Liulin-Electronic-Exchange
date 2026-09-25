"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@appica/ui-react/alert";
import { Button } from "@appica/ui-react/button";
import { Card } from "@appica/ui-react/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@appica/ui-react/field";
import { Form } from "@appica/ui-react/form";
import { Input } from "@appica/ui-react/input";
import {
  saveNotifyEmailAction,
  setNotifyBrowserAction,
  type NoticeSettingsData,
  type NoticeSettingsState,
} from "@/app/actions/notices";

type NoticeSettingsSuccess = Extract<NoticeSettingsData, { ok: true }>;

function ActionMessage({ state }: { state: NoticeSettingsState }) {
  if (state.error) {
    return (
      <Alert variant="error" layout="inline" className="p-3">
        <AlertDescription className="text-xs">{state.error}</AlertDescription>
      </Alert>
    );
  }
  if (state.ok && state.message) {
    return (
      <Alert variant="success" layout="inline" className="p-3">
        <AlertDescription className="text-xs">{state.message}</AlertDescription>
      </Alert>
    );
  }
  return null;
}

export function NoticeSettings({ data }: { data: NoticeSettingsSuccess }) {
  const router = useRouter();
  const [emailState, emailAction, emailPending] = useActionState<NoticeSettingsState, FormData>(saveNotifyEmailAction, {});
  const [browserMessage, setBrowserMessage] = useState<NoticeSettingsState>({});
  const [browserPending, setBrowserPending] = useState(false);

  async function toggleBrowser(enabled: boolean) {
    setBrowserPending(true);
    setBrowserMessage({});
    try {
      if (enabled) {
        if (typeof Notification === "undefined") {
          setBrowserMessage({ error: "这个浏览器不支持系统提示。" });
          return;
        }
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          await setNotifyBrowserAction(false);
          setBrowserMessage({ error: "浏览器没有允许提示。可以在地址栏的站点设置里重新打开。" });
          router.refresh();
          return;
        }
      }
      const result = await setNotifyBrowserAction(enabled);
      setBrowserMessage(result);
      router.refresh();
    } finally {
      setBrowserPending(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-8 sm:px-6">
      <header className="border-b border-border pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground-intense sm:text-3xl">提示</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-foreground-muted">
          顶栏红点每次打开页面都会重算。这里额外接两种推送：浏览器系统提示，和邮件。
          代课被接单、对方确认、取消、标完成、留言或评价时才会发。自己的操作不会提醒自己。
        </p>
      </header>

      <div className="mt-8 space-y-6">
        <Card contentProps={{ className: "gap-5" }}>
          <div>
            <h2 className="text-base font-semibold text-foreground-intense">浏览器提示</h2>
            <p className="mt-1 text-xs leading-5 text-foreground-subtle">
              需要本站至少有一个标签页还开着，可以放在后台。关掉浏览器之后收不到，那种情况用邮件。
            </p>
          </div>
          <p className="text-sm text-foreground-muted">
            当前：{data.browserOn ? "已开启" : "未开启"}
          </p>
          <ActionMessage state={browserMessage} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={browserPending || data.browserOn} onClick={() => toggleBrowser(true)}>
              {browserPending ? "处理中……" : "开启浏览器提示"}
            </Button>
            <Button type="button" variant="outline" disabled={browserPending || !data.browserOn} onClick={() => toggleBrowser(false)}>
              关闭
            </Button>
          </div>
        </Card>

        <Card contentProps={{ className: "gap-5" }}>
          <div>
            <h2 className="text-base font-semibold text-foreground-intense">邮件提示</h2>
            <p className="mt-1 text-xs leading-5 text-foreground-subtle">
              填写接收地址后会先发一封确认信。确认过、并且服务器能发信，才能打开开关。
              {data.accountEmail ? ` 注册邮箱是 ${data.accountEmail}，可以填同一个，也可以换一个。` : " 可以和注册邮箱不同。"}
            </p>
          </div>
          {!data.smtpReady ? (
            <Alert variant="warning" layout="inline" className="p-3">
              <AlertDescription className="text-xs">
                这台服务器还没配置发信（SMTP）。地址可以先存着，确认信和提示邮件都发不出去。
              </AlertDescription>
            </Alert>
          ) : null}
          <Form action={emailAction} errors={emailState.fieldErrors} className="space-y-4">
            <Field name="notifyEmail">
              <FieldLabel>接收提示的邮箱</FieldLabel>
              <Input
                name="notifyEmail"
                type="email"
                autoComplete="email"
                defaultValue={data.notifyEmail ?? ""}
                placeholder="name@smail.swufe.edu.cn"
              />
              <FieldDescription>
                {data.emailVerified ? "这个地址已确认。" : data.notifyEmail ? "这个地址还没确认。" : "留空并保存会关闭邮件提示。"}
              </FieldDescription>
              <FieldError />
            </Field>
            <label className="flex items-center gap-2 text-sm text-foreground-muted">
              <input
                type="checkbox"
                name="notifyEmailOn"
                value="on"
                defaultChecked={data.emailOn}
                className="size-4 accent-primary"
              />
              开启邮件提示
            </label>
            <ActionMessage state={emailState} />
            <Button type="submit" disabled={emailPending}>
              {emailPending ? "保存中……" : "保存邮箱设置"}
            </Button>
          </Form>
        </Card>

        <p className="text-xs text-foreground-subtle">
          登录设备和密码在{" "}
          <Link href="/settings/security" className="text-primary hover:underline">
            账户安全
          </Link>
          。
        </p>
      </div>
    </main>
  );
}
