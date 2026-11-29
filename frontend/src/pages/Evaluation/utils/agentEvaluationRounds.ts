import type { EvalAgentCall } from "../../../types/api/evalAgentResults";
import type { EvalQuestion } from "../../../types/api/evalQuestions";

// 把调用按轮次分组（保持原来的顺序）；旧记录没有轮次时每次调用单独一组。
function groupByRound(calls: EvalAgentCall[]) {
  const groups: [number | null, EvalAgentCall[]][] = [];
  for (const call of calls) {
    const last = groups[groups.length - 1];
    if (
      last &&
      call.round !== null &&
      call.round !== undefined &&
      last[0] === call.round
    )
      last[1].push(call);
    else groups.push([call.round ?? null, [call]]);
  }
  return groups;
}

export function evaluationRounds(agent: NonNullable<EvalQuestion["agent"]>) {
  const rounds = [
    ...(agent.round_logs?.length
      ? agent.round_logs.map((record) => ({
          ...record,
          calls: agent.calls.filter((call) => call.round === record.round),
        }))
      : groupByRound(agent.calls).map(([round, calls]) => ({
          round,
          calls,
          kind: "normal",
          reasoning: null,
          content: "",
          error: null,
        }))),
  ];
  if (agent.forced && !agent.round_logs?.length) {
    rounds.push({
      round: agent.rounds,
      calls: [],
      kind: "forced",
      reasoning: null,
      content: "",
      error: null,
    });
  }
  return rounds;
}
