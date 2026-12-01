import { useEffect, useMemo, useState } from "react";
import type { GraphReviewReport } from "../../../../types/api/graphReviews";
import { decisionsOf } from "../../utils/graphMergePlan";
import type { ReviewStep } from "../../utils/graphReviewSteps";

const PAGE_SIZE = 10;

export type Candidate = NonNullable<
  GraphReviewReport["scan"]
>["candidates"][number];
type Judgment = GraphReviewReport["judgments"][number];
export type Verdict = "merge" | "separate" | "failed" | "running";
type Filter =
  | "merge"
  | "running"
  | "pending"
  | "approved"
  | "rejected"
  | "separate"
  | "failed"
  | "all";

function verdictOf(judgment: Judgment | undefined): Verdict {
  if (
    !judgment ||
    judgment.status === "running" ||
    judgment.status === "pending"
  )
    return "running";
  if (judgment.status === "failed" || judgment.error) return "failed";
  return judgment.decision?.groups.length ? "merge" : "separate";
}

export type CandidateRow = {
  candidate: Candidate;
  judgment: Judgment | undefined;
  verdict: Verdict;
  ids: string[];
};

export function useReviewCandidateList(
  report: GraphReviewReport,
  step: ReviewStep,
) {
  const scan = report.scan!;
  const firstFilter: Record<ReviewStep, Filter> = {
    1: "all",
    2: "merge",
    3: "pending",
    4: "all",
    5: "all",
  };
  const [filter, setFilter] = useState<Filter>(firstFilter[step]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const decisions = decisionsOf(report);
  const judgments = useMemo(
    () => new Map(report.judgments.map((item) => [item.candidate_id, item])),
    [report.judgments],
  );
  const rows: CandidateRow[] = scan.candidates.map((candidate) => {
    const judgment = judgments.get(candidate.id);
    const ids = (judgment?.decision?.groups ?? []).map(
      (_, index) => `${candidate.id}:${index}`,
    );
    return { candidate, judgment, verdict: verdictOf(judgment), ids };
  });
  const decidable = rows.filter((row) => row.ids.length > 0);

  // 每一步的列表范围和筛选项。
  const scope: Record<ReviewStep, CandidateRow[]> = {
    1: rows,
    2: rows,
    3: decidable,
    4: [],
    5: [],
  };
  const stepFilters: Record<ReviewStep, [Filter, string][]> = {
    1: [["all", "全部"]],
    2: [
      ["merge", "建议合并"],
      ["separate", "建议不合并"],
      ["failed", "判断失败"],
      ["running", "等待判断"],
      ["all", "全部"],
    ],
    3: [
      ["pending", "待处理"],
      ["approved", "已批准"],
      ["rejected", "已否决"],
      ["all", "全部"],
    ],
    4: [],
    5: [],
  };
  const match = (row: CandidateRow, key: Filter) =>
    key === "all"
      ? true
      : key === "pending"
        ? row.ids.some((id) => !decisions[id])
        : key === "approved" || key === "rejected"
          ? row.ids.some((id) => decisions[id] === key)
          : row.verdict === key;
  const keyword = query.trim().toLowerCase();
  const filtered = scope[step].filter(
    (row) =>
      match(row, filter) &&
      (!keyword ||
        row.candidate.id === keyword ||
        row.candidate.entities.some((item) =>
          item.names.some((name) => name.toLowerCase().includes(keyword)),
        )),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const visible = filtered.slice(
    (current - 1) * PAGE_SIZE,
    current * PAGE_SIZE,
  );

  useEffect(() => setPage(1), [filter, query, step]);
  useEffect(() => {
    setFilter(firstFilter[step]);
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const options = stepFilters[step].flatMap(([key, label]) => {
    const count = scope[step].filter((row) => match(row, key)).length;
    return key === "all" || key === firstFilter[step] || count > 0
      ? [{ key, label, count }]
      : [];
  });
  return {
    rows,
    decisions,
    list: {
      filter,
      setFilter,
      query,
      setQuery,
      options,
      visible,
      current,
      pageCount,
      total: filtered.length,
      pageSize: PAGE_SIZE,
      setPage,
    },
  };
}
