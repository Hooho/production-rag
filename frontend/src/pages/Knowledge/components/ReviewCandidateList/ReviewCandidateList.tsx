import type { ReactNode } from "react";
import type { ReviewStep } from "../../utils/graphReviewSteps";
import type {
  CandidateRow,
  useReviewCandidateList,
} from "./useReviewCandidateList";

export function ReviewCandidateList({
  list,
  step,
  judging,
  onPage,
  renderCard,
}: {
  list: ReturnType<typeof useReviewCandidateList>["list"];
  step: ReviewStep;
  judging: boolean;
  onPage: (page: number) => void;
  renderCard: (row: CandidateRow) => ReactNode;
}) {
  const {
    filter,
    setFilter,
    query,
    setQuery,
    options,
    visible,
    current,
    pageCount,
    total,
    pageSize,
  } = list;
  return (
    <>
      <div className="gr-toolbar">
        <div className="gr-filters" role="group" aria-label="筛选">
          {options.map(({ key, label, count }) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label} <span>{count}</span>
            </button>
          ))}
        </div>
        <input
          type="search"
          className="gr-search input-sm"
          placeholder="搜实体名或组号"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>

      <div className="gr-list">
        {visible.length === 0 && (
          <p className="graph-note">
            {step === 3 && filter === "pending"
              ? judging
                ? "模型还在判断，判断出建议合并的组会出现在这里。"
                : "没有待处理的建议了，可以去第 4 步确认。"
              : "没有符合条件的候选。"}
          </p>
        )}
        {visible.map(renderCard)}
      </div>

      {total > pageSize && (
        <nav className="gr-pager" aria-label="分页">
          <span>
            第 {(current - 1) * pageSize + 1}–
            {Math.min(current * pageSize, total)} 组，共 {total} 组
          </span>
          <span className="gr-pager-controls">
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={current === 1}
              onClick={() => onPage(current - 1)}
            >
              上一页
            </button>
            <span>
              {current} / {pageCount}
            </span>
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={current === pageCount}
              onClick={() => onPage(current + 1)}
            >
              下一页
            </button>
          </span>
        </nav>
      )}
    </>
  );
}
