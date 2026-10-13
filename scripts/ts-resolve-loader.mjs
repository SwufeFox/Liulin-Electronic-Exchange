/**
 * 极简 ESM 解析钩子：让 Node 能直接跑 src/ 下的 TypeScript 源码。
 *
 * 项目源码用 Next 的「无扩展名」import 风格（import { prisma } from "../lib/db"），
 * 这是 TypeScript + bundler 的惯例，但 Node 原生 ESM 要求写全扩展名。
 * 这里在解析失败时依次补 .ts / /index.ts，从而让 Node 能复用服务层代码做验收。
 */
import { existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (error) {
    if (specifier.startsWith("node:") || specifier.startsWith("data:")) throw error;
    const base = context.parentURL ? new URL(specifier, context.parentURL) : null;
    if (!specifier.startsWith("@/") && (!base || base.protocol !== "file:")) throw error;

    const raw = specifier.startsWith("@/")
      ? fileURLToPath(new URL(`../src/${specifier.slice(2)}`, import.meta.url))
      : fileURLToPath(base);
    for (const candidate of [`${raw}.ts`, `${raw}/index.ts`, `${raw}.tsx`]) {
      if (existsSync(candidate)) {
        // Windows 上必须转成 file:// URL，否则会被当成 "e:" 这样的协议。
        return await nextResolve(pathToFileURL(candidate).href, context);
      }
    }
    throw error;
  }
}
