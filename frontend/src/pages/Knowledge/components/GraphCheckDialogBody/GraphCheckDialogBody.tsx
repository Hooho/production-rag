import { useEffect, useState } from "react";
import { useGraphCheckReports } from "../../hooks/useGraphCheckReports";
import { GraphReviewBody } from "../GraphReviewBody/GraphReviewBody";
import type { ReviewStep } from "../../utils/graphReviewSteps";
import { GraphCheckStep } from "../GraphCheckStep/GraphCheckStep";
import { GraphCheckSteps } from "../GraphCheckSteps/GraphCheckSteps";
import { CHECK_ORDER, checkOverview } from "../../utils/graphCheckOverview";

// 图谱检查弹窗的正文：上面 5 步的箭头步骤条，下面是选中那一步的内容。
// 「实体关系」页签的入口和处理流程里的「图谱检查」一行共用。
export function GraphCheckDialogBody({
  documentId,
  buildId,
  tick = 0,
  canRetry = true,
  onChanged,
  initialStep,
}: {
  documentId: string;
  buildId?: string;
  tick?: number;
  canRetry?: boolean;
  onChanged?: () => void;
  // 指定时直接打开合并这一步的某个小步骤（例如合并记录里标记撤销后去确认）。
  initialStep?: ReviewStep;
}) {
  const [selected, setSelected] = useState<number | null>(
    initialStep ? 5 : null,
  );
  const [refresh, setRefresh] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const { report, summary } = useGraphCheckReports(
    documentId,
    buildId || undefined,
    tick,
    refresh,
  );
  const overview = checkOverview(summary, report, now);
  useEffect(() => {
    if (!overview.active) return;
    const timer = window.setTimeout(
      () => setRefresh((value) => value + 1),
      3000,
    );
    return () => window.clearTimeout(timer);
  }, [overview.active, refresh]);
  useEffect(() => {
    if (!overview.active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [overview.active]);
  const shownStep = selected ?? overview.current;
  const changed = () => {
    setRefresh((value) => value + 1);
    onChanged?.();
  };
  return (
    <>
      <GraphCheckSteps
        steps={overview.steps}
        selected={shownStep}
        onSelect={setSelected}
      />
      {shownStep === 5 ? (
        <GraphReviewBody
          documentId={documentId}
          buildId={buildId}
          tick={tick + refresh}
          canRetry={canRetry}
          onChanged={changed}
          initialStep={initialStep}
        />
      ) : (
        <GraphCheckStep
          key={shownStep}
          documentId={documentId}
          step={CHECK_ORDER[shownStep - 1]}
          onChanged={changed}
        />
      )}
    </>
  );
}
