import type { AgentRound } from "../../../../types/api/agent";
import { AgentRounds } from "../AgentRounds/AgentRounds";

// 回答过程中实时显示已经完成的轮次（Agent 循环这一步要等全部轮次结束才出现）。
export function AgentLiveRounds({
  rounds,
  busy,
}: {
  rounds: AgentRound[];
  busy: boolean;
}) {
  if (rounds.length === 0) return null;
  return (
    <details className="agent-live" open>
      <summary>
        Agent 循环{busy ? " · 进行中" : ""}
        <small>已完成 {rounds.length} 轮</small>
      </summary>
      <AgentRounds rounds={rounds} anchor="agent-live" />
    </details>
  );
}
