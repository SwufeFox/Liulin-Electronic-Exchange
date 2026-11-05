import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { env } from "@/lib/env";
import { readRuntimeBinding } from "@/lib/runtime-env";

/**
 * 客户端地址只用于浏览/下载去重，不参与任何授权。
 * Worker 上取平台覆盖的 `cf-connecting-ip`；Node 部署在单个反向代理后，取 `x-forwarded-for`
 * 的最后一跳（代理自己看到的对端地址），客户端预置的条目无法改变它。
 * 都拿不到时退回 `unknown`。
 */
function clientAddress(request: Request): string {
  if (readRuntimeBinding("DB")) {
    const platform = request.headers.get("cf-connecting-ip")?.trim() ?? "";
    return isIP(platform) ? platform : "unknown";
  }
  const hops = (request.headers.get("x-forwarded-for") ?? "").split(",");
  const proxied = hops[hops.length - 1]?.trim() ?? "";
  if (isIP(proxied)) return proxied;
  const real = request.headers.get("x-real-ip")?.trim() ?? "";
  return isIP(real) ? real : "unknown";
}

export function getVisitorIdentity(request: Request, user: { id: string } | null) {
  const ip = clientAddress(request);
  const identity = user ? `${user.id}|authenticated` : `${ip}|anonymous`;
  const salt = env.authSecret;

  return {
    visitorHash: createHash("sha256").update(`${identity}:${salt}`).digest("hex"),
    ipHash: createHash("sha256").update(`${ip}:${salt}`).digest("hex"),
  };
}

export function isPrefetch(request: Request): boolean {
  return request.headers.has("next-router-prefetch") ||
    /\bprefetch\b/i.test(`${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`);
}
