import { useState, type ReactNode } from "react";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { Tag } from "../../../../components/Tag/Tag";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import type { EvidenceStatusRow } from "../../types/evidenceStatus";
import { GraphHitSummary } from "../GraphHitSummary/GraphHitSummary";

// 卡片显示简洁摘要，完整计分项命中记录通过标题旁的详情按钮查看。
export function EvidenceStatus({
  question,
  rows,
  expanded,
  onToggle,
  children,
  agent = false,
  graphEnabled = false,
}: {
  question: EvalQuestion;
  rows: EvidenceStatusRow[];
  expanded: boolean;
  onToggle: () => void;
  children?: ReactNode;
  agent?: boolean;
  graphEnabled?: boolean;
}) {
  const [detailOpen, setDetailOpen] = useState(false);
  const graphHits = agent ? question.agent?.graph_hits : question.graph_hits;
  const itemName = (index: number) => {
    const label =
      question.agent?.evidence[index]?.label ||
      question.evidence?.[index]?.label;
    return `计分项 ${index + 1}${label ? `：${label}` : ""}`;
  };
  return (
    <div className="ag-evidence-status">
      <div className="ag-evidence-status-head">
        <span className="ag-tool">计分项命中情况</span>
        <button
          type="button"
          className="secondary-button ag-evidence-details-button"
          aria-haspopup="dialog"
          onClick={() => setDetailOpen(true)}
        >
          详情
        </button>
      </div>
      {rows.length > 0 ? (
        <ul>
          {rows.map((row, index) => (
            <li
              key={index}
              className={
                row.tone === "danger"
                  ? "is-filtered"
                  : row.tone === "neutral"
                    ? "is-missed"
                    : row.label === "关系命中"
                      ? "is-hit is-relation-hit"
                      : "is-hit"
              }
            >
              <span className="ag-evidence-icon" aria-hidden="true">
                {row.tone === "danger" || row.tone === "neutral" ? "—" : "✓"}
              </span>
              <span className="ag-evidence-name">[{itemName(index)}]</span>
              <Tag
                tone={row.tone}
                hue={row.hue}
                size="sm"
                outline={row.dashed}
                className={row.dashed ? "is-dashed" : undefined}
              >
                {row.label}
              </Tag>
              {(row.tone === "danger" ||
                row.tone === "neutral" ||
                row.label === "关系命中") &&
                row.detail && <small>{row.detail}</small>}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ag-muted">没有答案的题，不看计分项。</p>
      )}
      <GraphHitSummary enabled={graphEnabled} hits={graphHits} />
      {children}
      <button
        type="button"
        className="secondary-button ag-detail-button"
        aria-haspopup="dialog"
        onClick={onToggle}
      >
        检索详情
      </button>
      <DetailDialog
        open={detailOpen}
        title={`${agent ? "Agent" : "固定流程"} · 计分项命中详情`}
        onClose={() => setDetailOpen(false)}
        className="ag-evidence-hit-dialog"
      >
        {rows.length === 0 && (
          <p className="ag-muted">没有答案的题，不看计分项。</p>
        )}
        {rows.map((row, index) => (
          <section key={index}>
            <div className="ag-evidence-hit-heading">
              <h4
                className={
                  row.tone === "danger" || row.tone === "neutral"
                    ? "ag-evidence-missed"
                    : undefined
                }
              >
                {itemName(index)}
              </h4>
              {row.hitCount !== undefined && (
                <small className="ag-muted">累计命中 {row.hitCount} 次</small>
              )}
            </div>
            <ul className="ag-evidence-hit-list">
              {(row.matches ?? [row]).map((match) => (
                <li key={match.label}>
                  <Tag
                    tone={match.tone}
                    hue={match.hue}
                    size="sm"
                    outline={match.dashed}
                    className={match.dashed ? "is-dashed" : undefined}
                  >
                    {match.label}
                    {match.count !== undefined ? ` · ${match.count} 次` : ""}
                  </Tag>
                  {match.detail && <small>{match.detail}</small>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </DetailDialog>
    </div>
  );
}
