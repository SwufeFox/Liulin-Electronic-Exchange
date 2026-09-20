import { describe, expect, test } from "bun:test";
import {
  buildSlug,
  decodeParam,
  normalizeUsername,
  slugify,
  tagSlug,
  USERNAME_PATTERN,
} from "./slug";

describe("slugify", () => {
  test("保留中文和字母数字", () => {
    expect(slugify("计量经济学 2026 Final Notes")).toBe("计量经济学-2026-final-notes");
  });
  test("折叠空格与连字符", () => {
    expect(slugify("  Python  金融  数据分析  ")).toBe("python-金融-数据分析");
  });
  test("空标题返回空字符串", () => {
    expect(slugify("!!!")).toBe("");
  });
});

describe("buildSlug", () => {
  test("保留标题可读部分并追加后缀", () => {
    const slug = buildSlug("金融学期末笔记", "abc123");
    expect(slug).toBe("金融学期末笔记-abc123");
  });
  test("空标题使用 post 前缀", () => {
    expect(buildSlug("!!!", "abc123")).toBe("post-abc123");
  });
});

describe("username", () => {
  test("合法用户名", () => {
    expect(USERNAME_PATTERN.test("chenxi_2026")).toBe(true);
  });
  test("非法用户名", () => {
    expect(USERNAME_PATTERN.test("_chenxi")).toBe(false);
    expect(USERNAME_PATTERN.test("ab")).toBe(false);
  });
  test("normalizeUsername 转小写并去空格", () => {
    expect(normalizeUsername("  ChenXi ")).toBe("chenxi");
  });
});

describe("tagSlug", () => {
  test("中文标签保留", () => {
    expect(tagSlug("计量经济学")).toBe("计量经济学");
  });
});

describe("decodeParam", () => {
  test("解码 App Router 传入的百分号编码中文 slug", () => {
    // 这就是线上真实观察到的情况：/post/伍德里奇... 到达页面时是 %E4%BC%8D...
    expect(decodeParam(encodeURIComponent("伍德里奇计量经济学导论-282f33"))).toBe(
      "伍德里奇计量经济学导论-282f33",
    );
  });
  test("明文 slug 原样返回", () => {
    expect(decodeParam("jiliang-jingji-xue")).toBe("jiliang-jingji-xue");
    expect(decodeParam("计量经济学")).toBe("计量经济学");
  });
  test("非法编码不抛错，回退原值", () => {
    expect(decodeParam("bad%zz")).toBe("bad%zz");
  });
});