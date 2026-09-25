"use client";

import { useEffect } from "react";

type NoticeItem = {
  id: string;
  title: string;
  body: string;
  href: string;
};

/** 登录后挂在顶栏。权限没开时什么都不做；开着的标签页（含后台）大约每 30 秒拉一次未推送的提示。 */
export function NoticeWatcher() {
  useEffect(() => {
    let stopped = false;

    async function poll() {
      if (stopped || typeof Notification === "undefined" || Notification.permission !== "granted") return;
      const response = await fetch("/api/notices", { cache: "no-store" });
      if (!response.ok) return;
      const payload = (await response.json()) as { items?: NoticeItem[] };
      const shown: string[] = [];
      for (const item of payload.items ?? []) {
        const seenKey = `llex-notice:${item.id}`;
        if (window.localStorage.getItem(seenKey)) {
          shown.push(item.id);
          continue;
        }
        const notification = new Notification(item.title, { body: item.body, tag: item.id, lang: "zh-CN" });
        notification.onclick = () => {
          window.focus();
          window.location.assign(item.href);
          notification.close();
        };
        window.localStorage.setItem(seenKey, "1");
        shown.push(item.id);
      }
      if (shown.length === 0) return;
      await fetch("/api/notices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ids: shown }),
      });
    }

    void poll();
    const timer = window.setInterval(() => void poll(), 30_000);
    const onFocus = () => void poll();
    window.addEventListener("focus", onFocus);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return null;
}
