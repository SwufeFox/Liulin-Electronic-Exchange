import { describe, expect, test } from "bun:test";
import { validateHeaderValue } from "node:http";
import { postHref } from "./post-links";

describe("挂牌详情地址", () => {
  test("中文标题的地址能用于跳转响应头并还原原始 slug", () => {
    const slug = "ux体验新同学整理复习笔记的方法-0kfuz2";
    const href = postHref({ slug });
    validateHeaderValue("x-action-redirect", `${href};push`);

    const url = new URL(href, "https://lleex.invalid");
    expect(decodeURIComponent(url.pathname.slice("/post/".length))).toBe(slug);
    expect(url.pathname).toMatch(/^\/post\/[\x21-\x7e]+$/);
  });

  test("slug 中的保留字符不改变详情路径层级、查询或锚点", () => {
    const slug = "复习/笔记 50%2F?版本=1#附录";
    const url = new URL(postHref({ slug }), "https://lleex.invalid");

    expect(url.pathname.split("/")).toHaveLength(3);
    expect(decodeURIComponent(url.pathname.slice("/post/".length))).toBe(slug);
    expect(url.search).toBe("");
    expect(url.hash).toBe("");
  });
});
