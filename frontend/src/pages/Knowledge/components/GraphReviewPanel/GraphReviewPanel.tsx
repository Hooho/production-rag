import { useEffect, useState } from "react";
import { useGraphCheckReports } from "../../hooks/useGraphCheckReports";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import type { ReviewStep } from "../../utils/graphReviewSteps";
import { GraphCheckDialogBody } from "../GraphCheckDialogBody/GraphCheckDialogBody";
import { checkOverview } from "../../utils/graphCheckOverview";

// 「实体关系」页签上的入口按钮：有待处理的建议时显示条数。
export function GraphReviewPanel({
  documentId,
  buildId,
  tick,
  canRetry,
  onChanged,
  openAt,
}: {
  documentId: string;
  buildId: string;
  tick: number;
  canRetry: boolean;
  onChanged: () => void;
  // 外面要求打开弹窗并停在合并这一步的某个小步骤；key 变了就打开一次。
  openAt?: { step: ReviewStep; key: number } | null;
}) {
  const [open, setOpen] = useState(false);
  const [startStep, setStartStep] = useState<ReviewStep | undefined>();
  useEffect(() => {
    if (!openAt) return;
    setStartStep(openAt.step);
    setOpen(true);
  }, [openAt?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const { report, summary } = useGraphCheckReports(
    documentId,
    buildId,
    tick,
    Number(open),
  );
  const overview = checkOverview(summary, report);
  return (
    <>
      <button
        type="button"
        className={overview.pending > 0 ? "primary-button" : "secondary-button"}
        onClick={() => {
          setStartStep(undefined);
          setOpen(true);
        }}
      >
        {overview.pending > 0
          ? `图谱检查 · 待处理 ${overview.pending}`
          : overview.active
            ? "图谱检查 · 进行中"
            : "图谱检查"}
      </button>
      {open && (
        <DetailDialog
          open
          title="图谱检查"
          className="gr-dialog"
          onClose={() => setOpen(false)}
        >
          <GraphCheckDialogBody
            documentId={documentId}
            buildId={buildId}
            tick={tick}
            canRetry={canRetry}
            onChanged={onChanged}
            initialStep={startStep}
          />
        </DetailDialog>
      )}
    </>
  );
}
