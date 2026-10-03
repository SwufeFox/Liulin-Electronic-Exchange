"use client";

import { useEffect } from "react";

import { MAX_POST_VIEWS_PER_REQUEST } from "@/lib/view-batch-contract";

const VIEW_BATCH_PATH = "/api/posts/views";
const queuedPostIds = new Set<string>();
let flushInProgress = false;
let flushListenersInstalled = false;

function flushQueuedViews() {
  if (flushInProgress || queuedPostIds.size === 0) return;

  flushInProgress = true;
  const ids = [...queuedPostIds].slice(0, MAX_POST_VIEWS_PER_REQUEST);
  const body = JSON.stringify({ ids });
  const beaconQueued =
    typeof navigator.sendBeacon === "function" &&
    navigator.sendBeacon(
      VIEW_BATCH_PATH,
      new Blob([body], { type: "application/json" }),
    );

  if (beaconQueued) {
    for (const id of ids) queuedPostIds.delete(id);
    flushInProgress = false;
    if (queuedPostIds.size > 0) flushQueuedViews();
    return;
  }

  void fetch(VIEW_BATCH_PATH, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
    keepalive: true,
  })
    .then((response) => {
      if (!response.ok) return false;
      for (const id of ids) queuedPostIds.delete(id);
      return true;
    })
    .catch(() => false)
    .then((accepted) => {
      flushInProgress = false;
      if (accepted && queuedPostIds.size > 0) flushQueuedViews();
    });
}

function flushWhenPageLeaves() {
  flushQueuedViews();
}

function flushWhenDocumentHides() {
  if (document.visibilityState === "hidden") flushQueuedViews();
}

function installViewFlushListeners() {
  if (flushListenersInstalled) return;
  flushListenersInstalled = true;
  window.addEventListener("pagehide", flushWhenPageLeaves);
  document.addEventListener("visibilitychange", flushWhenDocumentHides);
}

function queuePostView(postId: string) {
  const key = `lee-viewed:${postId}`;
  try {
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // 隐私模式可能禁用 sessionStorage；服务端仍按访客去重。
  }

  queuedPostIds.add(postId);
  installViewFlushListeners();
}

export function ViewTracker({ postId }: { postId: string }) {
  useEffect(() => {
    queuePostView(postId);
  }, [postId]);

  return null;
}