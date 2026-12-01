import type {
  GraphReviewChoice,
  GraphReviewReport,
} from "../../../../../../types/api/graphReviews";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import { MergePlan } from "../../../MergePlan/MergePlan";

export function ReviewWriteConfirmation({
  report,
  approved,
  choices,
  busy,
  action,
  pending,
  unresolvedCount,
  changes,
  groupCount,
  canRewrite,
  onChoose,
  onView,
  onRemove,
  onNew,
  onRewrite,
}: {
  report: GraphReviewReport;
  approved: string[];
  choices: Record<string, GraphReviewChoice>;
  busy: boolean;
  action: string | null;
  pending: number;
  unresolvedCount: number;
  changes: number;
  groupCount: number;
  canRewrite: boolean;
  onChoose: (key: string, choice: GraphReviewChoice) => void;
  onView: (anchor: string) => void;
  onRemove: (ids: string[]) => void;
  onNew: () => void;
  onRewrite: () => Promise<void>;
}) {
  return (
    <div className="gr-confirm">
      <p className="gr-small">
        下面是这次写入会改变的合并：根据第 3
        步批准的建议整理，相关的几条会接成一个结果，并标出和上次写入相比的变化（新增、扩大、缩小、接成、拆出、改名等）；
        整条都不再批准的列为「撤掉」，写入后拆开。已写入且没有变化的收在下面，不用再确认。还有{" "}
        {pending} 条没处理，保持分开。
      </p>
      <MergePlan
        report={report}
        approved={approved}
        choices={choices}
        onChoose={onChoose}
        busy={busy}
        loading={action}
        onView={onView}
        onRemove={onRemove}
      />
      <div className="gr-actions">
        <button
          type="button"
          className="secondary-button gr-actions-start"
          disabled={busy}
          title="模型没找出来的，自己搜实体合并"
          onClick={onNew}
        >
          + 新建人工合并
        </button>
        {unresolvedCount > 0 && (
          <span className="gr-warn-inline">
            有 {unresolvedCount} 个合并结果要先选名字
          </span>
        )}
        <ConfirmPopover
          message={`写入 ${changes} 处变化？写入后图谱上共 ${groupCount} 个合并，从已保存的抽取结果重新写一遍，不调用模型。写入结果存为一个新版本，不会马上生效，要在「图谱版本」里设为生效。${pending > 0 ? `还有 ${pending} 条未处理，保持分开。` : ""}`}
          confirmText="写入图谱"
          onConfirm={onRewrite}
        >
          <button
            type="button"
            className={`primary-button${action === "rewrite" ? " is-loading" : ""}`}
            disabled={busy || unresolvedCount > 0 || !canRewrite}
            title={canRewrite ? undefined : "和上次写入相比没有新改动"}
          >
            {`确认，写入图谱（${changes} 处变化）`}
          </button>
        </ConfirmPopover>
      </div>
    </div>
  );
}
