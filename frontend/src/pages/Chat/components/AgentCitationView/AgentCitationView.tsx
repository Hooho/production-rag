import { REASON_LABELS } from "../../utils/agentTraceLabels";
import type { AgentCitation } from "../../../../types/api/agent";
import { Tag } from "../../../../components/Tag/Tag";
import { TraceClamp } from "../../../../components/TraceClamp/TraceClamp";
import { AgentEvidenceId } from "../AgentEvidenceId/AgentEvidenceId";
import { AgentTraceField } from "../AgentTraceField/AgentTraceField";

export function AgentCitationView({
  check,
  prompt,
}: {
  check: AgentCitation;
  prompt?: string;
}) {
  const cited = new Set(check.cited);
  const unused = check.allowed.filter((id) => !cited.has(id));
  return (
    <div className="agent-citation">
      <div className="agent-citation-result">
        {check.passed ? (
          <Tag dot tone="success">
            通过
          </Tag>
        ) : (
          <Tag dot tone="danger">
            没通过：{REASON_LABELS[String(check.reason)] ?? check.reason}
          </Tag>
        )}
        <small>
          引用 {check.cited.length} / 可用 {check.allowed.length}
          {unused.length ? `，没用到 ${unused.join("、")}` : ""}
        </small>
      </div>
      <div className="agent-citation-ids">
        <small>可以引用的编号（深色是回答引用了的）</small>
        <div>
          {check.allowed.map((id) => (
            <AgentEvidenceId key={id} id={id} cited={cited.has(id)} />
          ))}
        </div>
      </div>
      {check.unknown.length > 0 && (
        <p className="agent-warn agent-citation-line">
          不存在的编号：{check.unknown.join("、")}
        </p>
      )}
      {(check.markers ?? []).length > 0 && (
        <p className="agent-warn agent-citation-line">
          不是资料编号的标记：{(check.markers ?? []).join("、")}
        </p>
      )}
      {prompt && (
        <AgentTraceField name="修改提示" note="程序发给模型，让它重写一次">
          <TraceClamp className="agent-pre">{prompt}</TraceClamp>
        </AgentTraceField>
      )}
      {check.raw_answer && (
        <AgentTraceField
          name="模型原话"
          note="重写后仍没通过，用户看到的是拒答文字"
        >
          <TraceClamp className="agent-pre">{check.raw_answer}</TraceClamp>
        </AgentTraceField>
      )}
    </div>
  );
}
