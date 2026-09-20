"use client";

import { useEffect } from "react";

export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    const key = `lee-viewed:${postId}`;
    try {
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      // sessionStorage may be unavailable in private mode; still record once.
    }

    fetch(`/api/posts/${postId}/view`, {
      method: "POST",
      keepalive: true,
    }).catch(() => undefined);
  }, [postId]);

  return null;
}