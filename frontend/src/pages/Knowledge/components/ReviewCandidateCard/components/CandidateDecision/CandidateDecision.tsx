import { Tag } from "../../../../../../components/Tag/Tag";
import type { CandidateRow } from "../../../ReviewCandidateList/useReviewCandidateList";
import { decideKey, type Decision } from "../../../../utils/graphMergePlan";

const loadingClass = (on: boolean) => (on ? " is-loading" : "");

export function CandidateDecision({
  row,
  decisions,
  applied,
  onDecide,
  busy,
  loading,
}: {
  row: CandidateRow;
  decisions: Readonly<Record<string, Decision>>;
  applied: ReadonlySet<string>;
  onDecide?: (ids: string[], decision: Decision | null) => Promise<unknown>;
  busy: boolean;
  loading: string | null;
}) {
  const { ids, judgment } = row;
  return (
    <div className="gr-layer gr-decide">
      <span className="gr-layer-label">人工 · 决定</span>
      {ids.map((id, index) => {
        const state = decisions[id];
        const group = judgment!.decision!.groups[index];
        return (
          <div className={`gr-decision is-${state ?? "pending"}`} key={id}>
            <span className="gr-grow">
              {ids.length > 1 && `${group.name}：`}
              {state === "approved" ? (
                <Tag size="sm" tone="success">
                  {applied.has(id) ? "已批准 · 已写入图谱" : "已批准 · 待写入"}
                </Tag>
              ) : state === "rejected" ? (
                <Tag size="sm" tone="neutral">
                  {applied.has(id) ? "已否决 · 写入后撤掉" : "已否决"}
                </Tag>
              ) : (
                <Tag size="sm" tone="warning">
                  待处理
                </Tag>
              )}
            </span>
            {onDecide &&
              (state ? (
                <button
                  type="button"
                  className={`link-button button-sm${loadingClass(loading === decideKey([id], null))}`}
                  disabled={busy}
                  onClick={() => void onDecide([id], null)}
                >
                  撤销
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={`secondary-button button-sm${loadingClass(loading === decideKey([id], "rejected"))}`}
                    disabled={busy}
                    onClick={() => void onDecide([id], "rejected")}
                  >
                    不合并
                  </button>
                  <button
                    type="button"
                    className={`primary-button button-sm${loadingClass(loading === decideKey([id], "approved"))}`}
                    disabled={busy}
                    onClick={() => void onDecide([id], "approved")}
                  >
                    合并
                  </button>
                </>
              ))}
          </div>
        );
      })}
    </div>
  );
}
