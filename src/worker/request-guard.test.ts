import { describe, expect, mock, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createGuardedFetch, MAX_BODY_BYTES, MAX_URL_BYTES, type WorkerGuardEnv } from "./request-guard";

function setup(localDev = false) {
  const limiter = () => ({ limit: mock(async (_options: { key: string }) => ({ success: true })) });
  const run = mock(async () => ({ meta: { changes: 1 } }));
  const bind = mock((..._params: (string | number)[]) => ({ run }));
  const prepare = mock((_sql: string) => ({ bind }));
  const env = {
    DB: { prepare },
    READ_IP: limiter(), READ_GLOBAL: limiter(),
    WRITE_IP: limiter(), WRITE_GLOBAL: limiter(),
  };
  const context = { id: "context" };
  const handler = mock(async (_request: Request, _env: WorkerGuardEnv, _context: typeof context) => new Response("ok"));
  const fetch = createGuardedFetch(handler, { localDev });
  return { env, context, handler, fetch, budget: { prepare, bind, run }, run: (request: Request) => fetch(request, env, context) };
}

function request(method = "GET", path = "/", init: RequestInit = {}) {
  return new Request(`https://example.com${path}`, {
    method, ...init,
    headers: { "cf-connecting-ip": "192.0.2.1", ...init.headers },
  });
}

function noCalls(s: ReturnType<typeof setup>) {
  expect(s.handler).toHaveBeenCalledTimes(0);
  expect(s.budget.prepare).toHaveBeenCalledTimes(0);
}

function noLimits(s: ReturnType<typeof setup>) {
  for (const binding of [s.env.READ_IP, s.env.READ_GLOBAL, s.env.WRITE_IP, s.env.WRITE_GLOBAL]) expect(binding.limit).toHaveBeenCalledTimes(0);
}

describe("Worker 入口防护", () => {
  test("暂停开关先于所有限流及应用调用", async () => {
    for (const paused of ["true", "1", "", "unexpected"]) {
      const s = setup();
      const env = { ...s.env, BILLING_GUARD_PAUSED: paused };
      const response = await s.fetch(new Request("https://localhost/"), env, s.context);
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      noCalls(s);
      noLimits(s);
    }
  });

  test("生产缺 IP 时不能用 localhost 或转发头绕过", async () => {
    for (const url of ["https://localhost/", "http://127.0.0.1/", "https://example.com/"]) {
      const s = setup();
      const response = await s.run(new Request(url, { headers: {
        "x-forwarded-for": "192.0.2.1", "x-real-ip": "192.0.2.1",
        "Host": "localhost", "cf-connecting-ip": " ",
      } }));
      expect(response.status).toBe(403);
      noCalls(s);
      noLimits(s);
    }
  });

  test("本地开发缺 IP 使用固定 key", async () => {
    const s = setup(true);
    expect((await s.run(new Request("https://example.com/"))).status).toBe(200);
    expect(s.env.READ_IP.limit).toHaveBeenCalledWith({ key: "local" });
  });

  test("只以 cf-connecting-ip 作为 IP key", async () => {
    const s = setup();
    await s.run(request("GET", "/", { headers: { "x-forwarded-for": "spoof" } }));
    expect(s.env.READ_IP.limit).toHaveBeenCalledWith({ key: "192.0.2.1" });
    expect(s.env.READ_GLOBAL.limit).toHaveBeenCalledWith({ key: "global" });
  });

  test("GET 和 HEAD 共用读限流且原样转交上下文", async () => {
    const s = setup();
    for (const method of ["GET", "HEAD"]) {
      const req = request(method);
      expect((await s.run(req)).status).toBe(200);
      expect(s.handler).toHaveBeenLastCalledWith(req, s.env, s.context);
    }
    expect(s.env.READ_IP.limit).toHaveBeenCalledTimes(2);
    expect(s.env.READ_GLOBAL.limit).toHaveBeenCalledTimes(2);
    expect(s.env.WRITE_IP.limit).toHaveBeenCalledTimes(0);
  });

  test("所有路径上的 POST 和其他非读取方法共用写限流", async () => {
    const s = setup();
    for (const method of ["POST", "PUT", "PATCH", "DELETE", "OPTIONS"]) {
      for (const path of ["/login", "/market", "/unrelated?next-action=anything"]) {
        expect((await s.run(request(method, path))).status).toBe(200);
      }
    }
    expect(s.env.WRITE_IP.limit).toHaveBeenCalledTimes(15);
    expect(s.env.WRITE_GLOBAL.limit).toHaveBeenCalledTimes(15);
    for (const [options] of s.env.WRITE_IP.limit.mock.calls) expect(options.key).toBe("192.0.2.1");
    for (const [options] of s.env.WRITE_GLOBAL.limit.mock.calls) expect(options.key).toBe("global");
    expect(s.env.READ_IP.limit).toHaveBeenCalledTimes(0);
  });

  test("任意限流拒绝均不调用应用，IP 拒绝也不再消耗 global 额度", async () => {
    for (const method of ["GET", "POST"]) {
      for (const kind of ["IP", "GLOBAL"] as const) {
        const s = setup();
        const prefix = method === "GET" ? "READ" : "WRITE";
        s.env[`${prefix}_${kind}`].limit.mockResolvedValue({ success: false });
        const response = await s.run(request(method));
        expect(response.status).toBe(429);
        expect(response.headers.get("retry-after")).toBe("60");
        noCalls(s);
        if (kind === "IP") expect(s.env[`${prefix}_GLOBAL`].limit).toHaveBeenCalledTimes(0);
        else expect(s.env[`${prefix}_IP`].limit).toHaveBeenCalledTimes(1);
      }
    }
  });

  test("绑定异常或缺失 fail-closed", async () => {
    for (const missing of [false, true]) {
      const s = setup();
      if (missing) Reflect.deleteProperty(s.env, "READ_GLOBAL");
      else s.env.READ_GLOBAL.limit.mockRejectedValue(new Error("unavailable"));
      expect((await s.run(request())).status).toBe(503);
      noCalls(s);
    }
  });

  test("URL 按字节计数，边界放行，超限先于限流拒绝", async () => {
    const s = setup();
    const prefix = "https://example.com/";
    expect((await s.run(new Request(prefix + "a".repeat(MAX_URL_BYTES - prefix.length), {
      headers: { "cf-connecting-ip": "192.0.2.1" },
    }))).status).toBe(200);
    const rejected = setup();
    expect((await rejected.run(request("GET", "/" + "a".repeat(MAX_URL_BYTES)))).status).toBe(414);
    noCalls(rejected);
    noLimits(rejected);
  });

  test("128 KiB 请求体完整转交，保留 action headers、URL 和方法", async () => {
    const s = setup();
    const body = new Uint8Array(MAX_BODY_BYTES);
    for (let i = 0; i < body.length; i++) body[i] = i % 256;
    const req = request("POST", "/market?view=1", {
      body, headers: { "next-action": "action-id", "content-type": "application/octet-stream" },
    });
    expect((await s.run(req)).status).toBe(200);
    const forwarded = s.handler.mock.calls[0][0];
    expect(new Uint8Array(await forwarded.arrayBuffer())).toEqual(body);
    expect(forwarded.url).toBe(req.url);
    expect(forwarded.method).toBe("POST");
    expect(forwarded.headers.get("next-action")).toBe("action-id");
    expect(forwarded.headers.get("content-type")).toBe("application/octet-stream");
  });

  test("忽略虚假 Content-Length，在第 max+1 字节取消流并拒绝", async () => {
    const s = setup();
    const cancel = mock(() => {});
    let pulls = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulls++;
        controller.enqueue(new Uint8Array(pulls === 1 ? MAX_BODY_BYTES : 1));
      },
      cancel,
    }, { highWaterMark: 0 });
    const response = await s.run(request("POST", "/market", { body, headers: { "content-length": "1" } }));
    expect(response.status).toBe(413);
    expect(pulls).toBe(2);
    expect(cancel).toHaveBeenCalledTimes(1);
    noCalls(s);
  });

  test("BYOB 字节流只读取到 max+1，随后取消且不调用应用", async () => {
    const s = setup();
    let bytesRead = 0;
    const cancel = mock(() => {});
    const body = new ReadableStream<Uint8Array>({
      type: "bytes",
      pull(controller) {
        if (!("byobRequest" in controller)) throw new Error("预期字节流控制器");
        const view = controller.byobRequest!.view!;
        bytesRead += view.byteLength;
        new Uint8Array(view.buffer, view.byteOffset, view.byteLength).fill(7);
        controller.byobRequest!.respond(view.byteLength);
      },
      cancel,
    });
    expect((await s.run(request("PUT", "/", { body }))).status).toBe(413);
    expect(bytesRead).toBe(MAX_BODY_BYTES + 1);
    expect(cancel).toHaveBeenCalledTimes(1);
    noCalls(s);
  });

  test("无 Content-Length 的多字节 body 以实际字节计数", async () => {
    const s = setup();
    expect((await s.run(request("PATCH", "/", { body: "中".repeat(Math.floor(MAX_BODY_BYTES / 3) + 1) }))).status).toBe(413);
    noCalls(s);
  });

  test("65861 bytes 中文长表单完整通过并可继续解析", async () => {
    const s = setup();
    const fields: Record<string, string> = {
      kind: "GOODS", title: "中".repeat(80), summary: "中".repeat(300),
      body: "中".repeat(20000), courseName: "中".repeat(60), categoryName: "中".repeat(40),
      tags: "中".repeat(200), resourceType: "中".repeat(40), license: "AUTHORIZED",
      priceMode: "paid", priceYuan: "200.00", contact: "中".repeat(200),
      externalUrl: "https://example.com/" + "a".repeat(480),
      coverImageUrl: "https://example.com/" + "a".repeat(480),
      goodsCondition: "NEW", tradeMethod: "BOTH", location: "中".repeat(80),
      stock: "99", shippingFeeYuan: "100",
    };
    // 固定 boundary，避免不同运行时自动生成的 multipart 开销影响回归字节数。
    const boundary = "----LLeeXBudgetTestBoundary123456789";
    const body = Object.entries(fields).map(([key, value]) =>
      `--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${value}\r\n`,
    ).join("") + `--${boundary}--\r\n`;
    expect(new TextEncoder().encode(body).byteLength).toBe(65861);
    expect(MAX_BODY_BYTES).toBe(131072);
    expect((await s.run(request("POST", "/market", {
      body, headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
    }))).status).toBe(200);
    const forwarded = await s.handler.mock.calls[0][0].formData();
    for (const [key, value] of Object.entries(fields)) expect(forwarded.get(key)).toBe(value);
  });

  test("实际 max+1 多字节 body 拒绝且同步 128 KiB 文案", async () => {
    const s = setup();
    const allowed = "中".repeat(Math.floor(MAX_BODY_BYTES / 3)) + "aa";
    expect(new TextEncoder().encode(allowed).byteLength).toBe(MAX_BODY_BYTES);
    expect((await setup().run(request("POST", "/", { body: allowed }))).status).toBe(200);
    const body = allowed + "a";
    expect(new TextEncoder().encode(body).byteLength).toBe(MAX_BODY_BYTES + 1);
    const response = await s.run(request("POST", "/", { body }));
    expect(response.status).toBe(413);
    expect(await response.text()).toBe("请求体超过 128 KiB");
    expect(response.headers.get("cache-control")).toBe("no-store");
    noCalls(s);
  });

  test("Content-Length 超限早拒绝，identity 以外编码均拒绝且 D1 零调用", async () => {
    for (const headers of [
      { "content-length": String(MAX_BODY_BYTES + 1) },
      ...["gzip", "br", "deflate", "identity, gzip", ""].map(value => ({ "content-encoding": value })),
    ]) {
      const s = setup();
      const cancel = mock(() => {});
      const pull = mock(() => {});
      const body = new ReadableStream<Uint8Array>({ pull, cancel }, { highWaterMark: 0 });
      const response = await s.run(request("POST", "/", { body, headers }));
      expect(response.status).toBe("content-length" in headers ? 413 : 415);
      expect(pull).toHaveBeenCalledTimes(0);
      expect(cancel).toHaveBeenCalledTimes(1);
      noCalls(s);
    }
    const s = setup();
    expect((await s.run(request("POST", "/", { body: "ok", headers: { "content-encoding": "Identity" } }))).status).toBe(200);
  });

  test("流读取失败返回 400 且应用零调用", async () => {
    const s = setup();
    const body = new ReadableStream({ start(controller) { controller.error(new Error("broken")); } });
    expect((await s.run(request("POST", "/", { body }))).status).toBe(400);
    noCalls(s);
  });

  test("multipart body 可由 Vinext 继续解析", async () => {
    const s = setup();
    const form = new FormData();
    form.set("title", "完整表单");
    form.set("file", new Blob([new Uint8Array([0, 1, 255])]), "test.bin");
    await s.run(request("POST", "/any-action", { body: form }));
    const forwarded = await s.handler.mock.calls[0][0].formData();
    expect(forwarded.get("title")).toBe("完整表单");
    expect(new Uint8Array(await (forwarded.get("file") as File).arrayBuffer())).toEqual(new Uint8Array([0, 1, 255]));
  });
});

describe("Worker 每日预算", () => {
  test("执行顺序为 IP、global、完整 body、D1、应用", async () => {
    const s = setup();
    const events: string[] = [];
    s.env.WRITE_IP.limit.mockImplementation(async () => { events.push("ip"); return { success: true }; });
    s.env.WRITE_GLOBAL.limit.mockImplementation(async () => { events.push("global"); return { success: true }; });
    s.budget.run.mockImplementation(async () => { events.push("d1"); return { meta: { changes: 1 } }; });
    s.handler.mockImplementation(async () => { events.push("app"); return new Response("ok"); });
    let sent = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent) { events.push("body-end"); controller.close(); }
        else { events.push("body"); controller.enqueue(new Uint8Array([1])); sent = true; }
      },
    }, { highWaterMark: 0 });
    expect((await s.run(request("POST", "/", { body }))).status).toBe(200);
    expect(events).toEqual(["ip", "global", "body", "body-end", "d1", "d1", "app"]);
  });
  test("每个动态请求都预留，写方法及归一化 GET /go 路径另预留 mutation", async () => {
    const cases: [string, string, boolean][] = [
      ["GET", "/market", false], ["HEAD", "/go/post", false],
      ["GET", "/missing.css", false], ["GET", "/gopher/post", false],
      ["GET", "/market?next=/go/post", false],
      ...["/go/post", "/%67%6f/post", "//go///post", "/%67o//post?x=1",
        "/go%2fpost", "/%2fgo/post", "/x/../go/post", "/x/%2e%2e/go/post",
        "/%67o%5cpost"].map(path => ["GET", path, true] as [string, string, boolean]),
      ...["POST", "PUT", "PATCH", "DELETE", "OPTIONS"].map(method => [method, "/unrelated", true] as [string, string, boolean]),
    ];
    for (const [method, path, mutation] of cases) {
      const s = setup();
      expect((await s.run(request(method, path))).status).toBe(200);
      const day = new Date().toISOString().slice(0, 10);
      expect(s.budget.bind.mock.calls).toEqual(mutation
        ? [["dynamic", day, 10000], ["mutation", day, 1000]]
        : [["dynamic", day, 10000]]);
      expect(s.handler).toHaveBeenCalledTimes(1);
    }
  });

  test("浏览与通知 beacon 按读请求限流且只预留 dynamic", async () => {
    for (const path of ["/api/posts/views", "/api/notices", "/api/posts/views/"]) {
      const s = setup();
      expect((await s.run(request("POST", path))).status).toBe(200);
      expect(s.env.READ_IP.limit).toHaveBeenCalledTimes(1);
      expect(s.env.WRITE_IP.limit).toHaveBeenCalledTimes(0);
      const day = new Date().toISOString().slice(0, 10);
      expect(s.budget.bind.mock.calls).toEqual([["dynamic", day, 10000]]);
    }
    for (const path of ["/api/posts/views/extra", "/api/notices/x", "/api/market"]) {
      const s = setup();
      expect((await s.run(request("POST", path))).status).toBe(200);
      expect(s.env.WRITE_IP.limit).toHaveBeenCalledTimes(1);
      expect(s.env.READ_IP.limit).toHaveBeenCalledTimes(0);
    }
  });

  test("string 配额覆盖默认值", async () => {
    const s = setup();
    expect((await s.fetch(request("POST"), {
      ...s.env, DAILY_DYNAMIC_REQUEST_LIMIT: "21", DAILY_MUTATION_LIMIT: "3",
    }, s.context)).status).toBe(200);
    expect(s.budget.bind.mock.calls.map(params => [params[0], params[2]])).toEqual([["dynamic", 21], ["mutation", 3]]);
  });

  test("任一空值、非法值或 0 均 503，应用及 D1 零调用", async () => {
    for (const key of ["DAILY_DYNAMIC_REQUEST_LIMIT", "DAILY_MUTATION_LIMIT"]) {
      for (const value of ["", " ", "0", "-1", "1.5", "NaN", "Infinity", "0x10", "1e3", "1abc", "9007199254740992", null, 10]) {
        const s = setup();
        const response = await s.fetch(request(), { ...s.env, [key]: value }, s.context);
        expect(response.status).toBe(503);
        expect(response.headers.get("cache-control")).toBe("no-store");
        noCalls(s);
      }
    }
  });

  test("dynamic 或 mutation 耗尽均 503 且不调用应用", async () => {
    for (const mutationExhausted of [false, true]) {
      const s = setup();
      if (mutationExhausted) s.budget.run.mockResolvedValueOnce({ meta: { changes: 1 } });
      s.budget.run.mockResolvedValue({ meta: { changes: 0 } });
      const response = await s.run(request("POST"));
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(s.handler).toHaveBeenCalledTimes(0);
      expect(s.budget.prepare).toHaveBeenCalledTimes(mutationExhausted ? 2 : 1);
    }
  });

  test("DB 缺失、prepare/run 异常均 fail-closed", async () => {
    for (const failure of ["missing", "prepare", "run", "mutation"]) {
      const s = setup();
      if (failure === "missing") Reflect.deleteProperty(s.env, "DB");
      if (failure === "prepare") s.budget.prepare.mockImplementation(() => { throw new Error("D1 unavailable"); });
      if (failure === "run") s.budget.run.mockRejectedValue(new Error("D1 unavailable"));
      if (failure === "mutation") s.budget.run.mockResolvedValueOnce({ meta: { changes: 1 } }).mockRejectedValue(new Error("D1 unavailable"));
      const response = await s.run(request("POST"));
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(s.handler).toHaveBeenCalledTimes(0);
    }
  });
});

test("Wrangler 防护配置符合安装版本 schema，且保留 Vinext exports", () => {
  const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
  const schema = JSON.parse(readFileSync("node_modules/wrangler/config-schema.json", "utf8"));
  expect(schema.definitions.UserLimits.properties.cpu_ms.type).toBe("number");
  expect(schema.definitions.UserLimits.properties.subrequests.type).toBe("number");
  expect(config.limits).toEqual({ cpu_ms: 1000, subrequests: 50 });
  expect(config.main).toBe("src/worker/index.ts");
  expect(config.ratelimits).toEqual([
    { name: "READ_IP", namespace_id: "7628101", simple: { limit: 120, period: 60 } },
    { name: "READ_GLOBAL", namespace_id: "7628102", simple: { limit: 1200, period: 60 } },
    { name: "WRITE_IP", namespace_id: "7628103", simple: { limit: 12, period: 60 } },
    { name: "WRITE_GLOBAL", namespace_id: "7628104", simple: { limit: 120, period: 60 } },
  ]);
  expect(config.assets.run_worker_first).toBe(false);
  expect(config.assets.not_found_handling).toBe("none");
  expect(readFileSync("src/worker/index.ts", "utf8")).toContain('export * from "vinext/server/fetch-handler"');
});
