export type RawSearchParams = Record<string, string | string[] | undefined>;

export function single(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function toQuery(params: RawSearchParams): Record<string, string | undefined> {
  const result: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(params)) {
    const item = single(value);
    if (item !== undefined) result[key] = item;
  }
  return result;
}

/** 与 toQuery 同义，语义上强调「收敛后的查询参数」。 */
export const rawSearchParams = toQuery;