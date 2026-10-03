"use client";

import { useEffect } from "react";

const NOTICE_POLL_INTERVAL_MS = 120_000;
const NOTICE_POLL_DEDUPE_MS = 5_000;
let lastNoticePollAt = 0;
let noticePollInFlight = false;

type NoticeItem = {
  id: string;
  title: string;
  body: string;
  href: string;
};

/** 仅在用户启用浏览器通知且浏览器已授权时轮询；轮询间隔约两分钟。 */
export function NoticeWatcher() {
  useEffect(() => {
    async function poll() {
      const now = Date.now();
      if (
        typeof Notification === "undefined" ||
        Notification.permission !== "granted" ||
        noticePollInFlight ||
        now - lastNoticePollAt < NOTICE_POLL_DEDUPE_MS
      ) {
        return;
      }
      noticePollInFlight = true;
      lastNoticePollAt = now;

      try {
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
          const notification = new Notification(item.title, {
            body: item.body,
            tag: item.id,
            lang: "zh-CN",
          });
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
      } catch {
        // 网络暂时不可用时，下次轮询或切回标签页再试。
      } finally {
        noticePollInFlight = false;
      }
    }

    void poll();
    const timer = window.setInterval(() => void poll(), NOTICE_POLL_INTERVAL_MS);
    const onFocus = () => void poll();
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  return null;
}
