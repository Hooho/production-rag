import type { nextDecision } from "./nextDecision";

export function AgentRoundDecision({
  decision,
}: {
  decision: ReturnType<typeof nextDecision>;
}) {
  return (
    <div className="agent-decision">
      <span className={`agent-decision-tag ${decision.go ? "go" : "stop"}`}>
        {decision.go ? "继续" : "结束"}
      </span>
      <ul className="agent-prog-list">
        {decision.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      <small className="agent-decision-rule">
        判断规则：回复里有 tool_calls
        就继续；没有就做引用检查，通过即结束，没通过让模型重写一次；工具预算用完或超时，下一轮不带工具、要求直接回答。
      </small>
    </div>
  );
}
