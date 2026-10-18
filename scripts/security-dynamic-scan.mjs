/**
 * 轻量 Web 安全动态扫描器（授权范围内，仅对本机开发服务器）。
 * 覆盖：安全响应头、目录/文件暴露、敏感路径、常见注入探测（仅观测状态码与响应差异）、
 * 认证边界（未登录访问管理/用户页）、Cookie 属性。
 */
const BASE = process.env.SCAN_BASE ?? "http://127.0.0.1:3100";
let findings = [];

function add(severity, title, detail) {
  findings.push({ severity, title, detail });
}

async function req(path, opts = {}) {
  const res = await fetch(`${BASE}${path}`, { redirect: "manual", ...opts });
  const body = await res.text().catch(() => "");
  return { res, body };
}

// 1. 安全响应头（首页）
{
  const { res } = await req("/");
  const h = res.headers;
  const checks = [
    ["x-frame-options", "X-Frame-Options 或 CSP frame-ancestors"],
    ["content-security-policy", "Content-Security-Policy"],
    ["strict-transport-security", "Strict-Transport-Security（生产 HTTPS 必须）"],
    ["x-content-type-options", "X-Content-Type-Options"],
    ["referrer-policy", "Referrer-Policy"],
    ["permissions-policy", "Permissions-Policy"],
  ];
  for (const [header, label] of checks) {
    if (!h.get(header)) add(header === "strict-transport-security" ? "info" : "medium", `缺少 ${label}`, `GET / 未返回 ${header}`);
  }
  const setCookie = h.get("set-cookie");
  if (setCookie) {
    if (!/httponly/i.test(setCookie)) add("high", "Cookie 缺少 HttpOnly", setCookie.slice(0, 120));
    if (!/samesite/i.test(setCookie)) add("medium", "Cookie 缺少 SameSite", setCookie.slice(0, 120));
    if (!/secure/i.test(setCookie)) add("info", "Cookie 缺少 Secure（本地 HTTP 正常，生产必须）", "");
  }
}

// 2. 未授权访问敏感路径
const protectedPaths = ["/admin", "/admin/users", "/admin/posts", "/settings", "/substitute"];
for (const p of protectedPaths) {
  const { res, body } = await req(p);
  if (res.status >= 200 && res.status < 300) {
    const redirectedToLogin = /login(?:%3F|\?)(?:next|%26next)=|NEXT_REDIRECT/i.test(body);
    const looksPublic = redirectedToLogin || (/登录|login|sign/i.test(body) && body.length < 200);
    if (!looksPublic) add("medium", `未登录可访问 ${p}（状态 ${res.status}）`, "确认该页面是否应要求认证");
    if (p === "/admin" && /系统概况|公开挂牌|订单记录/.test(body)) {
      add("high", "未授权响应包含管理统计", "GET /admin 的 HTML 响应含管理统计内容");
    }
  }
}

// 3. 敏感文件暴露
const exposedFiles = ["/.env", "/.env.local", "/package.json", "/prisma/schema.prisma", "/dev.db", "/prisma/dev.db", "/.git/config", "/tsconfig.json"];
for (const f of exposedFiles) {
  const { res, body } = await req(f);
  if (res.status === 200 && body.length > 0 && !/<html/i.test(body.slice(0, 500))) {
    add("high", `敏感文件可下载 ${f}`, `状态 200，响应长度 ${body.length} bytes`);
  }
}

// 4. 注入探测（按实际搜索路由和 HTML 上下文判断）
const injections = [
  ["/market?q=", "'><svg onload=alert(1)>", "XSS"],
  ["/market?q=", "' OR '1'='1", "SQL"],
  ["/post/", "../../etc/passwd", "path traversal"],
];
for (const [base, payload, kind] of injections) {
  const { res, body } = await req(`${base}${encodeURIComponent(payload)}`);
  if (res.status >= 500) add("high", `服务端 500 于 ${base}`, `探测类型=${kind}`);
  if (kind === "XSS" && /text\/html/i.test(res.headers.get("content-type") ?? "")) {
    // alert(1) may legitimately occur in escaped form input attributes. Flag only
    // when the probe creates executable markup in the returned HTML document.
    const executableProbe = /<svg\b[^>]*\bonload\s*=\s*["']?alert\(1\)["']?[^>]*>/i;
    if (executableProbe.test(body)) {
      add("high", `疑似 XSS 反射于 ${base}`, "响应 HTML 含未转义的可执行 SVG 标记");
    }
  }
}

// 5. OPTIONS 方法探测（TRACE 无法用 Node fetch 模拟）
{
  const { res } = await req("/", { method: "OPTIONS" });
  if (res.status < 400 && res.headers.get("allow")?.includes("TRACE")) {
    add("medium", "OPTIONS 声明支持 TRACE", `allow=${res.headers.get("allow")}`);
  }
}

// 汇总
const order = { high: 0, medium: 1, low: 2, info: 3 };
findings.sort((a, b) => order[a.severity] - order[b.severity]);
console.log(`\n=== 动态扫描结果: ${findings.length} 项 ===`);
for (const f of findings) console.log(`[${f.severity.toUpperCase()}] ${f.title}${f.detail ? `\n       ${f.detail}` : ""}`);
if (findings.length === 0) console.log("未发现明显问题");
