import type { PostKind } from "./domain";

/**
 * 挂牌详情页。
 *
 * 所有类型共用同一个详情路由：类型只是信息流上的一个筛选维度，
 * 没有理由让实物和资料落在两棵不同的路由树上。
 */
export function postHref(post: { slug: string }): string {
  return `/post/${post.slug}`;
}

/** 市集列表页：所有挂牌类型的唯一入口。 */
export const MARKET_PATH = "/market";

/** 类型化的 kind 判断，避免各处重复写字符串字面量。 */
export function isGoodsKind(kind: string): kind is Extract<PostKind, "GOODS"> {
  return kind === "GOODS";
}
