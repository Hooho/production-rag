import { GraphCheckDecisionToolbar } from "./components/GraphCheckDecisionToolbar/GraphCheckDecisionToolbar";
import { GraphCheckScanSummary } from "./components/GraphCheckScanSummary/GraphCheckScanSummary";
import { useEffect, useState } from "react";
import type { CheckStepName } from "../../../../types/api/graphChecks";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { HighlightedText } from "../../../../components/HighlightedText/HighlightedText";
import type { HighlightGroup } from "../../../../types/highlighting";
import { VerticalSteps } from "../VerticalSteps/VerticalSteps";
import type { CheckStep } from "../GraphCheckSteps/GraphCheckSteps";
import { GraphCheckStartOptions } from "../GraphCheckStartOptions/GraphCheckStartOptions";
import { GraphCheckResultList } from "../GraphCheckResultList/GraphCheckResultList";
import { GraphCheckWriteConfirmation } from "../GraphCheckWriteConfirmation/GraphCheckWriteConfirmation";
import type {
  Item,
  ShowOriginal,
} from "../GraphCheckItemCard/checkItemDisplay";
import { countApplied, unwrittenOf } from "../../utils/graphCheckOverview";
import { useGraphCheckStep } from "./useGraphCheckStep";
import { GraphCheckJudgment } from "./components/GraphCheckJudgment/GraphCheckJudgment";

// 图谱检查前 4 步（补抽、关系核对、类型核对、拆分）共用的页面：
// 左边竖直小步骤：找出可疑项 → AI 判断 → 逐条决定 → 确认写入；右边是这一小步的内容。

export function GraphCheckStep({
  documentId,
  step,
  onChanged,
}: {
  documentId: string;
  step: CheckStepName;
  onChanged?: () => void;
}) {
  const {
    data,
    report,
    now,
    busy,
    action,
    sub,
    setSub,
    scope,
    setScope,
    sample,
    setSample,
    profiles,
    provider,
    setProvider,
    canEdit,
    start,
    act,
    decide,
  } = useGraphCheckStep(documentId, step, onChanged);
  const [filter, setFilter] = useState<"pending" | "all">("pending");
  const [page, setPage] = useState(1);
  // 确认写入页：已经写入的项默认收起。
  const [showWritten, setShowWritten] = useState(false);
  const [original, setOriginal] = useState<{
    title: string;
    body: string;
    groups?: HighlightGroup[];
  } | null>(null);
  const showOriginal: ShowOriginal = (title, body, groups) =>
    setOriginal({ title, body, groups });
  useEffect(() => setPage(1), [sub, filter]);

  if (!data) return <p className="graph-note">正在读取…</p>;

  const status = report?.status ?? "idle";
  const items = (report?.items ?? []) as Item[];
  const judgments = report?.judgments ?? {};
  const decisions = report?.decisions ?? {};
  const finished = Object.values(judgments).filter(
    (row) => row.status !== "running",
  );
  const failed = finished.filter((row) => row.status === "failed").length;
  const suggested = items.filter(
    (item) => judgments[item.id]?.decision?.suggest,
  );
  const pending = suggested.filter((item) => !decisions[item.id]);
  const accepted = items.filter(
    (item) => decisions[item.id]?.decision === "accept",
  );
  const toJudge = items.length - finished.length;
  const unwritten = unwrittenOf(report ?? {});
  const canDecide =
    canEdit &&
    ["ready", "stopped", "scanned", "queued", "running"].includes(status);
  const canWrite = canEdit && ["ready", "stopped", "scanned"].includes(status);

  if (!report || status === "idle" || status === "skipped" || !report.items) {
    return (
      <div className="gr-body">
        {status === "skipped" && <p className="gr-hint">这一步已跳过。</p>}
        {status === "failed" && (
          <p className="gr-warn">检查失败：{report?.error ?? "未知原因"}</p>
        )}
        {status === "queued" || status === "running" ? (
          <p className="graph-note">
            正在找可疑项（不调用模型），找完会列出来，确认后再让 AI 判断…
          </p>
        ) : (
          <GraphCheckStartOptions
            step={step}
            scope={scope}
            setScope={setScope}
            sample={sample}
            setSample={setSample}
            profiles={profiles}
            provider={provider}
            setProvider={setProvider}
            canEdit={canEdit}
            busy={busy}
            starting={action === "start"}
            hasItems={!!report?.items}
            onStart={() => void start()}
            onSkip={() => act("skip", "已跳过这一步")}
          />
        )}
      </div>
    );
  }

  const steps: CheckStep[] = [
    {
      key: 1,
      title: step === "glean" ? "选出要补抽的分片" : "找出可疑项",
      text: step === "glean" ? `${items.length} 片` : `${items.length} 项`,
      state: "done",
    },
    {
      key: 2,
      title: "AI 判断",
      text:
        status === "scanned"
          ? `待开始 · 约 ${toJudge} 次调用`
          : status === "stopped"
            ? `已停止 ${finished.length}/${items.length}`
            : `${finished.length}/${items.length}${failed ? ` · 失败 ${failed}` : ""}`,
      state: ["scanned", "queued", "running", "stopped"].includes(status)
        ? "current"
        : failed
          ? "failed"
          : "done",
    },
    {
      key: 3,
      title: "逐条决定",
      text: `待处理 ${pending.length} · 采纳 ${accepted.length}`,
      state:
        status === "scanned" ? "waiting" : pending.length ? "current" : "done",
    },
    {
      key: 4,
      title: "确认写入",
      // 采纳了但还没写入：这一步是当前步骤，不算完成。
      text:
        status === "rewriting"
          ? "正在写入"
          : unwritten
            ? accepted.length
              ? `${accepted.length} 项待写入`
              : "撤掉上次写入的内容，待写入"
            : report.applied
              ? `已写入 ${countApplied(report.applied.items)} 项`
              : "没有采纳的项",
      state:
        status === "rewriting" || unwritten
          ? "current"
          : report.applied
            ? "done"
            : "waiting",
    },
  ];
  const shown = sub ?? 1;

  return (
    <div className="gr gr-split">
      <VerticalSteps
        steps={steps}
        selected={shown}
        onSelect={(key) => setSub(key)}
      />
      <div className="gr-split-main">
        {report.stale && (
          <p className="gr-warn">
            前面的步骤写入了新结果，这一步需要重新检查。
            {canEdit && (
              <button
                type="button"
                className="link-button"
                disabled={busy}
                onClick={() => void start()}
              >
                重新检查
              </button>
            )}
          </p>
        )}
        {status === "failed" && (
          <p className="gr-warn">检查失败：{report.error ?? "未知原因"}</p>
        )}

        {shown === 1 && (
          <GraphCheckScanSummary
            step={step}
            report={report}
            count={items.length}
            canEdit={canEdit}
            busy={busy}
            starting={action === "start"}
            onNext={() => setSub(2)}
            onStart={() => void start()}
          />
        )}

        {shown === 2 && (
          <GraphCheckJudgment
            report={report}
            now={now}
            count={items.length}
            finished={finished}
            failed={failed}
            suggestedCount={suggested.length}
            toJudge={toJudge}
            canEdit={canEdit}
            busy={busy}
            action={action}
            act={act}
            setSub={setSub}
          />
        )}

        {shown === 3 && (
          <GraphCheckDecisionToolbar
            step={step}
            filter={filter}
            setFilter={setFilter}
            pendingIds={pending.map((item) => item.id)}
            count={items.length}
            canDecide={canDecide}
            busy={busy}
            decide={decide}
          />
        )}

        {shown === 4 && (
          <GraphCheckWriteConfirmation
            step={step}
            report={report}
            items={items}
            accepted={accepted}
            unwritten={unwritten}
            canDecide={canDecide}
            canWrite={canWrite}
            showWritten={showWritten}
            onToggleWritten={() => setShowWritten((value) => !value)}
            onRemove={(id) => void decide([id], null)}
            onWrite={() =>
              act("write", "已提交：写入后存成新版本（不自动生效）")
            }
            action={action}
            busy={busy}
          />
        )}

        {shown <= 3 && (
          <GraphCheckResultList
            step={step}
            shown={shown}
            filter={filter}
            items={items}
            pending={pending}
            page={page}
            setPage={setPage}
            judgments={judgments}
            decisions={decisions}
            canDecide={canDecide}
            busy={busy}
            showOriginal={showOriginal}
            onDecide={(id, decision, edit) => void decide([id], decision, edit)}
          />
        )}
        {original && (
          <DetailDialog
            open
            title={original.title}
            onClose={() => setOriginal(null)}
          >
            <HighlightedText text={original.body} groups={original.groups} />
          </DetailDialog>
        )}
      </div>
    </div>
  );
}
