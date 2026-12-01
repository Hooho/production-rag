import type {
  CheckReport,
  CheckStepName,
} from "../../../../types/api/graphChecks";
import { GraphCheckItemCard } from "../GraphCheckItemCard/GraphCheckItemCard";
import type {
  Item,
  ShowOriginal,
} from "../GraphCheckItemCard/checkItemDisplay";

const PAGE_SIZE = 20;

export function GraphCheckResultList({
  step,
  shown,
  filter,
  items,
  pending,
  page,
  setPage,
  judgments,
  decisions,
  canDecide,
  busy,
  showOriginal,
  onDecide,
}: {
  step: CheckStepName;
  shown: number;
  filter: "pending" | "all";
  items: Item[];
  pending: Item[];
  page: number;
  setPage: (page: number) => void;
  judgments: NonNullable<CheckReport["judgments"]>;
  decisions: NonNullable<CheckReport["decisions"]>;
  canDecide: boolean;
  busy: boolean;
  showOriginal: ShowOriginal;
  onDecide: (
    id: string,
    decision: "accept" | "reject" | null,
    edit?: Record<string, unknown> | null,
  ) => void;
}) {
  const list = shown === 3 && filter === "pending" ? pending : items;
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  return (
    <div className="gr-list">
      {list.length === 0 && (
        <p className="graph-note">
          {shown === 3 && filter === "pending"
            ? "没有待处理的建议了，可以去第 4 步确认写入。"
            : "没有可疑项。"}
        </p>
      )}
      {list
        .slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)
        .map((item) => (
          <GraphCheckItemCard
            key={item.id}
            step={step}
            item={item}
            judgment={shown >= 2 ? judgments[item.id] : undefined}
            decision={decisions[item.id]}
            editable={shown === 3 && canDecide}
            busy={busy}
            onOriginal={showOriginal}
            onDecide={(decision, edit) => onDecide(item.id, decision, edit)}
          />
        ))}
      {list.length > PAGE_SIZE && (
        <nav className="gr-pager" aria-label="分页">
          <span>
            第 {(current - 1) * PAGE_SIZE + 1}–
            {Math.min(current * PAGE_SIZE, list.length)} 项，共 {list.length} 项
          </span>
          <span className="gr-pager-controls">
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={current === 1}
              onClick={() => setPage(current - 1)}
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
              onClick={() => setPage(current + 1)}
            >
              下一页
            </button>
          </span>
        </nav>
      )}
    </div>
  );
}
