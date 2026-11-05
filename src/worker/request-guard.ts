import { parseDailyLimit, reserveD1DailyBudget, type DailyBudgetD1Database } from "../lib/daily-budget";

export interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface WorkerGuardEnv {
  BILLING_GUARD_PAUSED?: string;
  DB?: DailyBudgetD1Database;
  DAILY_DYNAMIC_REQUEST_LIMIT?: string;
  DAILY_MUTATION_LIMIT?: string;
  READ_IP: RateLimitBinding;
  READ_GLOBAL: RateLimitBinding;
  WRITE_IP: RateLimitBinding;
  WRITE_GLOBAL: RateLimitBinding;
}

export const MAX_URL_BYTES = 8192;
export const MAX_BODY_BYTES = 128 * 1024;

// 页面级小写入：随每次浏览触发的 beacon，按读请求计入限流和每日预算。
// 否则 1000/天的写额度和 12/60s 的写限流会被浏览量先吃光。
const BEACON_PATHS: Record<string, true> = {
  "/api/posts/views": true,
  "/api/notices": true,
};

function isBeaconPath(url: string): boolean {
  try {
    return BEACON_PATHS[new URL(url).pathname.replace(/\/+$/, "")] === true;
  } catch {
    return false;
  }
}

// 先解码再归一化分隔符和点段；对编码分隔符也保守计入写预算。
// 仅用于预算分类，不改写交给 Vinext 的 URL。
function isDownloadPath(url: string): boolean {
  const segments: string[] = [];
  for (const segment of decodeURIComponent(new URL(url).pathname).replace(/\\/g, "/").split("/")) {
    if (!segment || segment === ".") continue;
    if (segment === "..") segments.pop();
    else segments.push(segment);
  }
  return segments[0] === "go";
}

function reject(status: number, message: string) {
  return new Response(message, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...(status === 429 ? { "Retry-After": "60" } : {}),
    },
  });
}

// 取消不等待底层流结束，避免拒绝响应被仍在上传的客户端阻塞。
function cancelBody(request: Request) {
  void request.body?.cancel().catch(() => {});
}

export function createGuardedFetch<Env extends WorkerGuardEnv, Context>(
  handler: (request: Request, env: Env, context: Context) => Response | Promise<Response>,
  options: { localDev: boolean },
) {
  return async (request: Request, env: Env, context: Context): Promise<Response> => {
    // 开关必须先于任何绑定调用；异常配置也按暂停处理。
    if (env.BILLING_GUARD_PAUSED !== undefined && env.BILLING_GUARD_PAUSED !== "false") {
      cancelBody(request);
      return reject(503, "服务暂时暂停");
    }

    if (new TextEncoder().encode(request.url).byteLength > MAX_URL_BYTES) {
      cancelBody(request);
      return reject(414, "请求 URL 过长");
    }

    // localDev 由构建工具注入，绝不从 Host、URL 或转发头推断。
    const ip = request.headers.get("cf-connecting-ip")?.trim() ||
      (options.localDev ? "local" : null);
    if (!ip) {
      cancelBody(request);
      return reject(403, "缺少可信客户端地址");
    }

    const read = request.method === "GET" || request.method === "HEAD" ||
      (request.method === "POST" && isBeaconPath(request.url));
    const ipLimiter = read ? env.READ_IP : env.WRITE_IP;
    const globalLimiter = read ? env.READ_GLOBAL : env.WRITE_GLOBAL;
    try {
      if (!(await ipLimiter.limit({ key: ip })).success ||
          !(await globalLimiter.limit({ key: "global" })).success) {
        cancelBody(request);
        return reject(429, "请求过于频繁，请稍后重试");
      }
    } catch {
      cancelBody(request);
      return reject(503, "请求防护暂不可用");
    }

    const encoding = request.headers.get("content-encoding");
    if (encoding !== null && encoding.trim().toLowerCase() !== "identity") {
      cancelBody(request);
      return reject(415, "不支持压缩请求体");
    }
    const contentLength = request.headers.get("content-length");
    if (contentLength !== null && /^\d+$/.test(contentLength) && Number(contentLength) > MAX_BODY_BYTES) {
      cancelBody(request);
      return reject(413, "请求体超过 128 KiB");
    }

    if (request.body) {
      // workerd 支持 BYOB：最后一次最多读取剩余额度 + 1 字节。
      // 非字节流（例如单测中的普通 ReadableStream）则在首个超限 chunk 立即取消。
      let byobReader: ReadableStreamBYOBReader | undefined;
      let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
      try {
        byobReader = request.body.getReader({ mode: "byob" });
      } catch {
        reader = request.body.getReader();
      }
      const activeReader = byobReader ?? reader!;
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      try {
        while (true) {
          const { done, value } = byobReader
            ? await byobReader.read(new Uint8Array(Math.min(16384, MAX_BODY_BYTES + 1 - bytes)))
            : await reader!.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > MAX_BODY_BYTES) {
            void activeReader.cancel().catch(() => {});
            return reject(413, "请求体超过 128 KiB");
          }
          chunks.push(value);
        }
      } catch {
        void activeReader.cancel().catch(() => {});
        return reject(400, "无法读取请求体");
      } finally {
        activeReader.releaseLock();
      }

      const body = new Uint8Array(bytes);
      let offset = 0;
      for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
      }
      // 保留 URL、方法、headers、signal 及 Worker Request 元数据。
      request = new Request(request, { body });
    }

    let mutation: boolean;
    try {
      // 浏览/通知 beacon 只预留 dynamic；GET /go 会写下载统计，仍计 mutation。
      mutation = !read || (request.method === "GET" && isDownloadPath(request.url));
    } catch {
      return reject(400, "请求路径编码无效");
    }

    const dynamicLimit = parseDailyLimit(env.DAILY_DYNAMIC_REQUEST_LIMIT, 10_000);
    const mutationLimit = parseDailyLimit(env.DAILY_MUTATION_LIMIT, 1_000);
    if (!dynamicLimit || !mutationLimit || !env.DB) return reject(503, "每日请求防护暂不可用");
    try {
      // 同一请求共用 UTC 日期；预留成功后不退款，失败也不进入应用。
      const now = new Date();
      if (!(await reserveD1DailyBudget(env.DB, "dynamic", dynamicLimit, now)) ||
          (mutation && !(await reserveD1DailyBudget(env.DB, "mutation", mutationLimit, now)))) {
        return reject(503, "每日请求额度已用尽");
      }
    } catch {
      return reject(503, "每日请求防护暂不可用");
    }

    return handler(request, env, context);
  };
}
