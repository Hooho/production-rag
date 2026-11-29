import type { EvalBatchReport } from "../../../../../../types/api/evalBatches";
import { paramsSummary } from "../../../../utils/evaluationParams";
import { InfoPopover } from "../../../../../../components/InfoPopover/InfoPopover";
import { settingLabel } from "../../../../../../utils/runtimeSettings/settingMetadata";
import { Tag } from "../../../../../../components/Tag/Tag";
import { runStatus } from "../../../../../../utils/tags";
import { formatValue, PROMPT_LABELS } from "../../batchParameterDiff";

export function BatchArmCards({
  report,
  retrying,
  live,
  onRetry,
}: {
  report: EvalBatchReport;
  retrying: string | null;
  live: boolean;
  onRetry: (armId: string) => Promise<void>;
}) {
  return (
    <div className="evb-arms">
      {report.arms.map((arm) => {
        const status = runStatus(arm.status);
        const lines = paramsSummary(arm.params, arm.methods);
        const failed =
          arm.status === "failed" ||
          arm.status === "interrupted" ||
          Boolean(arm.error);
        // 跑完的组标绿，失败的组标红，运行中/排队保持中性。
        const cardState = failed
          ? " is-error"
          : arm.status === "completed"
            ? " is-success"
            : "";
        return (
          <article key={arm.id} className={`evb-arm${cardState}`}>
            <div className="evb-arm-title">
              <strong>
                {arm.label}
                {report.arms[0]?.id === arm.id ? " · 比较基准" : ""}
              </strong>
              <Tag size="sm" dot tone={status.tone}>
                {status.label}
                {arm.status === "running" && arm.progress?.total
                  ? ` ${Math.round((arm.progress.done / arm.progress.total) * 100)}%`
                  : ""}
              </Tag>
            </div>
            <p>
              {arm.kind === "generation"
                ? "生成评测"
                : arm.kind === "special"
                  ? "历史专项"
                  : "检索评测"}{" "}
              ·{" "}
              {arm.modes
                ?.map((mode) => (mode === "fixed" ? "固定流程" : "Agent"))
                .join("＋")}{" "}
              ·{" "}
              {arm.methods
                ?.map(
                  (method) =>
                    ({ dense: "向量", keyword: "关键词", graph: "图检索" })[
                      method
                    ] ?? method,
                )
                .join("＋")}
            </p>
            {arm.effective && (
              <InfoPopover
                title={`运行配置快照 · ${arm.label}`}
                content={() => (
                  <>
                    <p className="evb-snapshot-line">
                      大模型：{arm.effective?.llm?.model} · 评审模型：
                      {arm.effective?.judge?.model}
                    </p>
                    <dl className="evb-snapshot">
                      {Object.entries(arm.effective?.settings ?? {}).flatMap(
                        ([key, value]) => [
                          <dt key={`${key}-name`}>{settingLabel(key)}</dt>,
                          <dd key={`${key}-value`}>{formatValue(value)}</dd>,
                        ],
                      )}
                      {Object.entries(arm.effective?.prompts ?? {}).flatMap(
                        ([key, value]) => [
                          <dt key={`prompt-${key}-name`}>
                            {PROMPT_LABELS[key] ?? key}
                          </dt>,
                          <dd key={`prompt-${key}-value`}>{String(value)}</dd>,
                        ],
                      )}
                    </dl>
                  </>
                )}
              >
                <button type="button" className="link-button button-sm">
                  运行配置快照
                </button>
              </InfoPopover>
            )}
            <p>
              {lines.length ? lines.join("；") : "使用本次开始时固定的系统参数"}
            </p>
            {arm.error && <p className="evb-error">{arm.error}</p>}
            {arm.attempts?.length ? (
              <details>
                <summary>历史尝试（{arm.attempts.length} 次）</summary>
                {arm.attempts.map((attempt, index) => (
                  <p key={index}>
                    第 {index + 1} 次 · {runStatus(attempt.status).label} ·{" "}
                    {attempt.error || attempt.finished}
                  </p>
                ))}
              </details>
            ) : null}
            {(arm.status === "failed" || arm.status === "interrupted") && (
              <button
                type="button"
                className={`secondary-button button-sm${retrying === arm.id ? " is-loading" : ""}`}
                disabled={Boolean(retrying) || live}
                onClick={() => onRetry(arm.id)}
              >
                重试此配置
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
