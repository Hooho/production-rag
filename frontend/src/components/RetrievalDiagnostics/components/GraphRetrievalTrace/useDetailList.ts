import { PAGE_SIZE } from "./constants";
import { useEvalEvidenceFilter } from "../../../EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import { useMemo, useState } from "react";
import { normalizeSearch } from "../../../../utils/searchText";
import { type Dim } from "./traceTypes";

// 明细列表：上面选分类方式和分类值，可以带上去掉的项，右上角可以按内容搜索，下面分页。
// 搜索、分类、「包括去掉的」三个条件取交集；搜索只看这一行可见的文字，不看没显示的字段。
export function useDetailList<
  T extends { kept: boolean; score?: number | null; sort_score?: number },
>(
  items: T[],
  dims: Dim<T>[],
  initialDim?: string,
  initialValue?: string,
  searchOf?: (item: T) => string,
  evidenceOf?: (item: T) => {
    chunkId?: string | null;
    text?: string;
    relationId?: string;
  },
) {
  const [dimKey, setDimKey] = useState(initialDim ?? dims[0]?.key ?? "");
  const [value, setValue] = useState<string | null>(initialValue ?? null);
  // 默认列出全部（包括去掉的，按分数降序），能看到匹配到的每一项和去掉的原因；可以取消勾选只看留下的。
  const [dropped, setDropped] = useState(true);
  const [page, setPage] = useState(1);
  const [query, setQueryState] = useState("");
  const dim = dims.find((item) => item.key === dimKey);
  const pool = dropped ? items : items.filter((item) => item.kept);
  const options = useMemo(() => {
    const counts = new Map<string, number>();
    if (dim)
      for (const item of pool)
        counts.set(dim.value(item), (counts.get(dim.value(item)) ?? 0) + 1);
    return [...counts.entries()];
  }, [pool, dim]);
  const needle = normalizeSearch(query);
  const byDim =
    dim && value !== null
      ? pool.filter((item) => dim.value(item) === value)
      : pool;
  const filtered = needle
    ? byDim.filter((item) => (searchOf?.(item) ?? "").includes(needle))
    : byDim;
  const evidenceFilter = useEvalEvidenceFilter(filtered, evidenceOf);
  const ordered = [...evidenceFilter.rows].sort(
    (a, b) =>
      (b.sort_score ?? b.score ?? -Infinity) -
      (a.sort_score ?? a.score ?? -Infinity),
  );
  const pages = Math.max(1, Math.ceil(ordered.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  return {
    evidenceFilter,
    setEvidenceFilter: () => setPage(1),
    dims,
    dimKey,
    setDim: (key: string) => {
      setDimKey(key);
      setValue(null);
      setPage(1);
    },
    options,
    value,
    setValue: (next: string | null) => {
      setValue(next);
      setPage(1);
    },
    dropped,
    droppedCount: items.filter((item) => !item.kept).length,
    setDropped: (next: boolean) => {
      setDropped(next);
      setPage(1);
    },
    query,
    setQuery: (next: string) => {
      setQueryState(next);
      setPage(1);
    },
    total: ordered.length,
    poolTotal: pool.length,
    page: current,
    setPage,
    rows: ordered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
  };
}
