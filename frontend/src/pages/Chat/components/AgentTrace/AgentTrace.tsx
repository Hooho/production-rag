import { useEffect, useState } from "react";
import { getAgentRun } from "../../../../dao/agent";
import type { AgentRound } from "../../../../types/api/agent";
import type { TraceStep } from "../../../../types/api/chat";
import { AgentRounds } from "../AgentRounds/AgentRounds";
import { AgentTraceSummary } from "../AgentTraceSummary/AgentTraceSummary";

// 有实时轮次时直接显示，展开历史记录时再读取轮次。
export function AgentStepView({
  step,
  requestId,
  rounds: provided,
}: {
  step: TraceStep;
  requestId?: string;
  rounds?: AgentRound[];
}) {
  const [rounds, setRounds] = useState<AgentRound[] | null>(provided ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (provided) setRounds(provided);
  }, [provided]);
  function load() {
    if (rounds || loading || !requestId) return;
    setLoading(true);
    getAgentRun(requestId)
      .then((run) => setRounds(run.rounds))
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false));
  }
  return (
    <div className="agent-step">
      <AgentTraceSummary result={step.result ?? {}} />
      <details
        className="agent-detail"
        open
        onToggle={(event) => {
          if ((event.currentTarget as HTMLDetailsElement).open) load();
        }}
      >
        <summary>每一轮的细节：收到 → 输出 → 程序处理 → 工具返回</summary>
        {loading ? (
          <p className="agent-note">正在读取每一轮的记录…</p>
        ) : error ? (
          <p className="agent-warn">读取失败：{error}</p>
        ) : rounds ? (
          <AgentRounds
            rounds={rounds}
            anchor={`agent-${requestId ?? "live"}`}
            stopReason={step.result?.stop_reason as string | undefined}
          />
        ) : null}
      </details>
    </div>
  );
}
