/** 原始 slug 统一按单一路径段编码，可安全用于链接和重定向响应头。 */
export function postHref(post: { slug: string }): string {
  return `/post/${encodeURIComponent(post.slug)}`;
}

/** 市集列表页：所有挂牌类型的唯一入口。 */
export const MARKET_PATH = "/market";
