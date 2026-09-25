"use client";

import { useEffect } from "react";
import { cn } from "@/lib/cn";

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

type GoogleAdSlotProps = {
  client?: string;
  slot?: string;
  label: string;
  format?: "auto" | "rectangle" | "horizontal";
  className?: string;
};

export function GoogleAdSlot({
  client,
  slot,
  label,
  format = "auto",
  className,
}: GoogleAdSlotProps) {
  const configured = Boolean(client && slot);

  useEffect(() => {
    if (!configured) return;
    try {
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    } catch (error) {
      console.error("[GoogleAdSlot]", error);
    }
  }, [configured, slot]);

  if (!configured) return null;

  return (
    <aside
      aria-label={`广告：${label}`}
      className={cn(
        "flex min-h-24 w-full items-center justify-center overflow-hidden rounded-xl border border-border/70 bg-background-subtle",
        format === "rectangle" && "min-h-64",
        format === "horizontal" && "min-h-24",
        className,
      )}
    >
      <ins
        className="adsbygoogle block w-full"
        style={{ display: "block" }}
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
