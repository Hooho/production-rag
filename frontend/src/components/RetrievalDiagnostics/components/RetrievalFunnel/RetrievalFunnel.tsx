import type { FunnelStage } from "../../utils/summarizeRetrieval";

export function RetrievalFunnel({
  stages,
  onOpenStage,
}: {
  stages: FunnelStage[];
  onOpenStage: (stage: string) => void;
}) {
  const funnelMax = Math.max(1, ...stages.map((stage) => stage.value));
  return (
    <div className="diag-funnel">
      <div className="diag-funnel-row diag-funnel-head">
        <span>阶段</span>
        <span />
        <span>剩下</span>
        <span>这一步</span>
      </div>
      {/* 行是 display: contents，没有自己的盒子，悬停说明放在阶段名上。 */}
      {stages.map((stage) => (
        <div className="diag-funnel-row" key={stage.label}>
          <span title={stage.hint}>{stage.label}</span>
          <div className="diag-funnel-track">
            <div
              className="diag-funnel-fill"
              style={{ width: `${(stage.value / funnelMax) * 100}%` }}
            />
          </div>
          <strong>
            {stage.kind ? (
              <button
                type="button"
                className="link-button"
                title={stage.hint}
                onClick={() => onOpenStage(stage.kind)}
              >
                {stage.value} 个
              </button>
            ) : (
              `${stage.value} 个`
            )}
          </strong>
          <small
            className={`diag-funnel-dropped ${stage.dropped.startsWith("去掉") ? "is-removed" : ""}`}
          >
            {stage.dropped}
          </small>
        </div>
      ))}
    </div>
  );
}
