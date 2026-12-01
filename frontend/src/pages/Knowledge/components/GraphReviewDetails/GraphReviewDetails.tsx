import { useMemo, useRef, useState, type ReactNode } from "react";
import type {
  GraphReviewEntity as Entity,
  GraphReviewReport,
} from "../../../../types/api/graphReviews";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { VerticalSteps } from "../VerticalSteps/VerticalSteps";
import { ReviewEvidenceList } from "../ReviewEvidenceList/ReviewEvidenceList";
import { ReviewCandidateList } from "../ReviewCandidateList/ReviewCandidateList";
import {
  useReviewCandidateList,
  type Candidate,
} from "../ReviewCandidateList/useReviewCandidateList";
import { ReviewWriteHistory } from "../ReviewWriteHistory/ReviewWriteHistory";
import { ReviewCandidateCard } from "../ReviewCandidateCard/ReviewCandidateCard";
import {
  CandidateSimilarity,
  similarityLabel,
} from "../CandidateSimilarity/CandidateSimilarity";
import { entityMap, type Decision } from "../../utils/graphMergePlan";
import type { ReviewStep } from "../../utils/graphReviewSteps";
import { summarizeReviewDetails } from "./summarizeReviewDetails";
import { ReviewScanSummary } from "./components/ReviewScanSummary/ReviewScanSummary";
import { ReviewJudgmentSummary } from "./components/ReviewJudgmentSummary/ReviewJudgmentSummary";

// 二次检查的过程和结果，分五个页签：
//   1 找出候选（系统）  2 模型判断（大模型）  3 逐条决定（人工）  4 确认（人工）  5 写入图谱（系统）
// onDecide 有值时第 3 步可以操作；第 2 步的按钮、第 4 步的确认内容由外面传进来（它们要调接口）。
export function GraphReviewDetails({
  report,
  step,
  onStep,
  onDecide,
  busy = false,
  loading = null,
  judgeActions,
  confirmPanel,
  progress,
  onStartJudge,
}: {
  report: GraphReviewReport;
  step: ReviewStep;
  onStep: (step: ReviewStep) => void;
  onDecide?: (ids: string[], decision: Decision | null) => Promise<unknown>;
  busy?: boolean;
  loading?: string | null;
  judgeActions?: ReactNode;
  confirmPanel?: ReactNode;
  // 第 2 步：判断中、停止后的进度条（外面传进来，带停止 / 继续按钮）。
  progress?: ReactNode;
  // 找完可疑项、还没判断时，第 2 步的「开始 AI 判断」。不传就不能开始（没有权限或只读）。
  onStartJudge?: () => void;
}) {
  const scan = report.scan!;
  const applied = new Set(report.applied?.approved_ids ?? []);
  const [dialog, setDialog] = useState<{
    title: string;
    body: ReactNode;
  } | null>(null);
  const root = useRef<HTMLDivElement>(null);

  const { rows, decisions, list } = useReviewCandidateList(report, step);
  const entities = useMemo(() => entityMap(report), [report]);
  function goto(next: number) {
    list.setPage(next);
    root.current?.scrollIntoView({ block: "start" });
  }

  function openEvidence(entity: Entity, group: Entity[] = []) {
    const others = group
      .filter((item) => item.id !== entity.id)
      .flatMap((item) => item.names);
    setDialog({
      title: `原文依据 · ${entity.names.join(" / ")}`,
      body: <ReviewEvidenceList entity={entity} others={others} />,
    });
  }

  function openSimilarity(candidate: Candidate) {
    setDialog({
      title: `语义相似 ${similarityLabel(candidate)}`,
      body: <CandidateSimilarity candidate={candidate} method={scan.method} />,
    });
  }

  function openText(title: string, text: string) {
    setDialog({ title, body: <pre className="graph-prompt">{text}</pre> });
  }

  const { steps, planCount, judging, scannedOnly, toJudge, judged, failed } =
    summarizeReviewDetails(
      report,
      rows.flatMap((row) => row.ids),
      decisions,
    );

  return (
    <div className="gr gr-split" ref={root}>
      <VerticalSteps
        steps={steps.map((item) => ({
          key: item.step,
          title: item.label,
          text: item.value,
          hint: `${item.label}（${item.by}）：${item.value}`,
          state:
            item.state === "done"
              ? "done"
              : item.state === "active"
                ? "current"
                : item.state === "failed"
                  ? "failed"
                  : "waiting",
        }))}
        selected={step}
        onSelect={(key) => onStep(key as ReviewStep)}
      />
      <div className="gr-split-main">
        {step === 1 && (
          <ReviewScanSummary
            scan={scan}
            scannedOnly={scannedOnly}
            onNext={() => onStep(2)}
          />
        )}

        {step === 2 && progress}
        {step === 2 && (
          <ReviewJudgmentSummary
            report={report}
            scannedOnly={scannedOnly}
            judged={judged}
            failed={failed}
            toJudge={toJudge}
            judging={judging}
            busy={busy}
            starting={loading === "continue"}
            judgeActions={judgeActions}
            onStartJudge={onStartJudge}
            openText={openText}
          />
        )}

        {step === 3 && (
          <div className="gr-method">
            <p>
              只列出模型建议合并的组。每条点「合并」或「不合并」，随时可撤销。这里只记录决定，不会改图谱；全部看完去第
              4 步确认。
            </p>
          </div>
        )}

        {step <= 3 && (
          <ReviewCandidateList
            list={list}
            step={step}
            judging={judging}
            onPage={goto}
            renderCard={(row) => (
              <ReviewCandidateCard
                key={row.candidate.id}
                row={row}
                step={step}
                entities={entities}
                decisions={decisions}
                applied={applied}
                onDecide={onDecide}
                busy={busy}
                loading={loading}
                openEvidence={openEvidence}
                openSimilarity={openSimilarity}
                openText={openText}
              />
            )}
          />
        )}

        {step === 4 &&
          (confirmPanel ?? (
            <p className="graph-note">
              {planCount
                ? `已批准的建议会合成 ${planCount} 个合并结果。`
                : "还没有批准任何合并建议。"}
            </p>
          ))}

        {step === 5 && <ReviewWriteHistory report={report} />}
      </div>

      {dialog && (
        <DetailDialog open title={dialog.title} onClose={() => setDialog(null)}>
          {dialog.body}
        </DetailDialog>
      )}
    </div>
  );
}
