import type {
  GraphReviewChoice,
  GraphReviewReport,
} from "../../../../../../types/api/graphReviews";
import { DetailDialog } from "../../../../../../components/DetailDialog/DetailDialog";
import type { MergeResult } from "../../../../utils/graphMergePlan";
import { JoinEntities } from "../../../JoinEntities/JoinEntities";
import { NewMerge } from "../../../NewMerge/NewMerge";

export function ManualMergeDialog({
  mode,
  report,
  documentId,
  groups,
  pickerGroup,
  choices,
  addManual,
  onClose,
  busy,
  action,
}: {
  mode: "new" | "group";
  report: GraphReviewReport;
  documentId: string;
  groups: MergeResult[];
  pickerGroup: MergeResult | null;
  choices: Record<string, GraphReviewChoice>;
  addManual: (
    ids: string[],
    choice: GraphReviewChoice,
    key: string,
  ) => Promise<boolean>;
  onClose: () => void;
  busy: boolean;
  action: string | null;
}) {
  return (
    <DetailDialog
      open
      title={mode === "group" ? "加入新实体" : "新建人工合并"}
      className="gr-picker-dialog"
      onClose={onClose}
    >
      {mode === "new" ? (
        <NewMerge
          report={report}
          documentId={documentId}
          groups={groups}
          onAdd={addManual}
          onClose={onClose}
          busy={busy}
          loading={action}
        />
      ) : pickerGroup ? (
        <JoinEntities
          report={report}
          documentId={documentId}
          group={pickerGroup}
          target={choices[pickerGroup.key] ?? pickerGroup.options[0]}
          groups={groups}
          onAdd={addManual}
          onClose={onClose}
          busy={busy}
          loading={action}
        />
      ) : (
        <p className="graph-note">这个合并结果已经移除。</p>
      )}
    </DetailDialog>
  );
}
