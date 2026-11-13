import { POST_KINDS, type PostKind } from "@/lib/domain";

export type PublishDraft = {
  kind: PostKind;
  priceMode: "free" | "paid";
  fields: Record<string, string>;
};

type SavedDraft = { draft: PublishDraft; status: "saved" | "memory" };
const drafts = new Map<string, SavedDraft | null>();
const listeners = new Map<string, Set<() => void>>();
const storageKey = (userId: string) => `lleex:publish-draft:v1:${userId}`;

export function subscribePublishDraft(userId: string, listener: () => void): () => void {
  let subscribers = listeners.get(userId);
  if (!subscribers) {
    subscribers = new Set();
    listeners.set(userId, subscribers);
  }
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
    if (subscribers.size === 0) listeners.delete(userId);
  };
}

function notifyDraftChanged(userId: string): void {
  for (const listener of listeners.get(userId) ?? []) listener();
}

export function emptyPublishDraft(kind: PostKind, course = ""): PublishDraft {
  return {
    kind,
    priceMode: kind === "GOODS" ? "paid" : "free",
    fields: {
      title: "", summary: "", body: "", resourceType: "", license: "ORIGINAL",
      goodsCondition: "", tradeMethod: "BOTH", location: "", stock: "1",
      shippingFeeYuan: "0", categoryName: "", courseName: course, tags: "",
      priceYuan: "", contact: "", externalUrl: "", coverImageUrl: "",
    },
  };
}

export function readPublishDraft(userId: string, initialDraft: PublishDraft): SavedDraft | null {
  if (drafts.has(userId)) return drafts.get(userId) ?? null;
  drafts.set(userId, null);
  try {
    const raw: unknown = JSON.parse(sessionStorage.getItem(storageKey(userId)) ?? "null");
    if (!raw || typeof raw !== "object") return null;
    const saved = raw as Partial<PublishDraft>;
    if (!POST_KINDS.includes(saved.kind as PostKind) ||
        (saved.priceMode !== "free" && saved.priceMode !== "paid") ||
        !saved.fields || typeof saved.fields !== "object") return null;
    // 只恢复已知文本字段，文件和密码不进入草稿。
    const fields = { ...initialDraft.fields };
    for (const name of Object.keys(fields)) {
      if (typeof saved.fields[name] === "string") fields[name] = saved.fields[name];
    }
    const savedDraft: SavedDraft = {
      draft: { kind: saved.kind as PostKind, priceMode: saved.priceMode, fields },
      status: "saved",
    };
    drafts.set(userId, savedDraft);
    return savedDraft;
  } catch {
    return null;
  }
}

export function savePublishDraft(userId: string, draft: PublishDraft): void {
  let status: SavedDraft["status"] = "saved";
  try {
    sessionStorage.setItem(storageKey(userId), JSON.stringify(draft));
  } catch {
    // 存储不可用时，站内返回仍可恢复当前标签页的内存草稿。
    status = "memory";
  }
  drafts.set(userId, { draft, status });
  notifyDraftChanged(userId);
}

export function clearPublishDraft(userId: string): void {
  drafts.set(userId, null);
  try {
    sessionStorage.removeItem(storageKey(userId));
  } catch {
    // 当前会话保留清除标记，避免恢复已经发布成功的旧草稿。
  }
  notifyDraftChanged(userId);
}
