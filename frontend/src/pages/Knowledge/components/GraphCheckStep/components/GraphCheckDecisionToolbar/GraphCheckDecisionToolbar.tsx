import type { CheckStepName } from "../../../../../../types/api/graphChecks";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import { CHECK_INFO } from "../../../../utils/graphCheckOverview";

export function GraphCheckDecisionToolbar({
  step,
  filter,
  setFilter,
  pendingIds,
  count,
  canDecide,
  busy,
  decide,
}: {
  step: CheckStepName;
  filter: "pending" | "all";
  setFilter: (filter: "pending" | "all") => void;
  pendingIds: string[];
  count: number;
  canDecide: boolean;
  busy: boolean;
  decide: (ids: string[], decision: "accept" | "reject") => Promise<unknown>;
}) {
  const info = CHECK_INFO[step];
  return (
    <div className="gr-method">
      <p>
        每项点「{info.accept}」或「{info.reject}
        」，随时可以撤销；这里只记录决定，到第 4 步确认后才写入。
      </p>
      <div className="gr-actions gc-filter">
        <button
          type="button"
          className={
            filter === "pending"
              ? "primary-button button-sm"
              : "secondary-button button-sm"
          }
          onClick={() => setFilter("pending")}
        >
          AI 建议、待处理 {pendingIds.length}
        </button>
        <button
          type="button"
          className={
            filter === "all"
              ? "primary-button button-sm"
              : "secondary-button button-sm"
          }
          onClick={() => setFilter("all")}
        >
          全部 {count}
        </button>
        {canDecide && pendingIds.length > 0 && (
          <ConfirmPopover
            message={`采纳全部 ${pendingIds.length} 项 AI 建议？之后还可以逐项撤销。`}
            confirmText="全部采纳"
            onConfirm={() => decide(pendingIds, "accept")}
          >
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={busy}
            >
              采纳全部建议
            </button>
          </ConfirmPopover>
        )}
        {canDecide && pendingIds.length > 0 && (
          <ConfirmPopover
            message={`全部 ${pendingIds.length} 项都不采纳 AI 建议（${info.reject}）？之后还可以逐项撤销。`}
            confirmText="全部不采纳"
            onConfirm={() => decide(pendingIds, "reject")}
          >
            <button
              type="button"
              className="secondary-button button-sm"
              disabled={busy}
            >
              全部不采纳
            </button>
          </ConfirmPopover>
        )}
      </div>
    </div>
  );
}
