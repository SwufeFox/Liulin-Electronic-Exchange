import { POST_KINDS, SORT_OPTIONS, type PostKind, type SortOption } from "./domain";

/**
 * 市集信息流的查询参数。
 *
 * 资料 / 实物 / 求资料 / 经验共用同一个列表，`kind` 只是筛选维度，
 * 课程、分类、标签同样是筛选维度而非一级入口。
 */
export type MarketQuery = {
  q?: string;
  kind?: PostKind;
  sort: SortOption;
  category?: string;
  course?: string;
  tag?: string;
  page: number;
};

type RawQuery = Record<string, string | undefined>;

const KIND_SET = new Set<string>(POST_KINDS);
const SORT_SET = new Set<string>(SORT_OPTIONS);

function positiveInt(value: string | undefined, fallback = 1) {
  const number = Number(value);
  return Number.isFinite(number) && number >= 1 ? Math.floor(number) : fallback;
}

function clean(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/** 把 URL 查询参数收敛成合法的市集查询。 */
export function parseMarketQuery(raw: RawQuery): MarketQuery {
  const rawKind = raw.kind?.trim().toUpperCase();
  const rawSort = clean(raw.sort) as SortOption | undefined;

  return {
    q: clean(raw.q),
    kind: rawKind && KIND_SET.has(rawKind) ? (rawKind as PostKind) : undefined,
    sort: rawSort && SORT_SET.has(rawSort) ? rawSort : "latest",
    category: clean(raw.category),
    course: clean(raw.course),
    tag: clean(raw.tag),
    page: positiveInt(raw.page, 1),
  };
}

/** 把市集查询序列化成链接参数（忽略默认值，保持 URL 干净）。 */
export function marketSearchParams(
  query: MarketQuery,
  overrides: Partial<MarketQuery & { page: number }> = {},
): Record<string, string> {
  const merged = { ...query, ...overrides };
  const params: Record<string, string> = {};
  if (merged.q) params.q = merged.q;
  if (merged.kind) params.kind = merged.kind;
  if (merged.sort && merged.sort !== "latest") params.sort = merged.sort;
  if (merged.category) params.category = merged.category;
  if (merged.course) params.course = merged.course;
  if (merged.tag) params.tag = merged.tag;
  if (merged.page && merged.page > 1) params.page = String(merged.page);
  return params;
}

/** 拼成 `?a=1&b=2`，没有参数时返回空串。 */
export function toSearchString(params: Record<string, string>): string {
  const search = new URLSearchParams(params).toString();
  return search ? `?${search}` : "";
}
