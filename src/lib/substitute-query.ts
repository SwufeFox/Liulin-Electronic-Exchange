export type SubstituteQuery = {
  date?: string;
  side?: string;
  slot?: string;
  filterSide?: string;
  onlyQuoted?: string;
  view?: string;
};

/** 合并代课筛选；显式传入 undefined 或空串会移除对应条件。 */
export function substituteHref(query: SubstituteQuery, patch: Partial<SubstituteQuery> = {}): string {
  const merged = { ...query, ...patch };
  const params = new URLSearchParams();
  for (const key of ["date", "side", "slot", "filterSide", "onlyQuoted", "view"] as const) {
    const value = merged[key];
    if (value) params.set(key, value);
  }
  const search = params.toString();
  return search ? `/substitute?${search}` : "/substitute";
}
