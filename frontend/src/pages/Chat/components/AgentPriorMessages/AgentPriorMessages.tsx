import { Fragment } from "react";
import { messageText } from "../AgentRequestInput/agentTraceMessages";
import { splitMemory } from "../AgentRequestInput/agentTraceMessages";
import type { Placed } from "../AgentRequestInput/agentTraceMessages";
import { TraceClamp } from "../../../../components/TraceClamp/TraceClamp";
import { AgentMessageBody } from "../AgentMessageBody/AgentMessageBody";
import { AgentInputRow } from "../AgentInputRow/AgentInputRow";
import { range } from "../AgentRequestInput/messageRange";

export function AgentPriorMessages({ before }: { before: Placed[] }) {
  const reused: { first: Placed; items: Placed[] }[] = [];
  for (const item of before) {
    const last = reused[reused.length - 1];
    if (
      last &&
      last.first.round === item.round &&
      last.first.group === item.group
    )
      last.items.push(item);
    else reused.push({ first: item, items: [item] });
  }
  // 之前轮次里的长期记忆是从「本轮问题」开头的 <memory> 拆出来的虚拟分组，没有对应的消息下标，
  // 按消息合并 reused 时会丢掉；这里重新拆一次，排在记忆组（没有时是本轮问题）前面补一行。
  const pastQuestion = before.find((item) => item.kind === "question");
  const pastLongTerm = pastQuestion
    ? splitMemory(messageText(pastQuestion.message)).sections.filter(
        (section) => section.title === "用户偏好",
      )
    : [];
  const pastLongTermText = pastLongTerm
    .map((section) => section.text)
    .filter(Boolean)
    .join("\n");
  const longTermAt = reused.findIndex(
    ({ first }) => first.kind === "memory" || first.kind === "question",
  );
  return (
    <>
      {reused.map(({ first, items }, position) => (
        <Fragment key={`reused-${first.index}`}>
          {position === longTermAt &&
            pastQuestion &&
            pastLongTerm.length > 0 && (
              <AgentInputRow
                no={`#${pastQuestion.index + 1}`}
                kind="memory"
                label="长期记忆"
                note={`写在 #${pastQuestion.index + 1} 开头的 <memory> 里`}
                size={`${pastLongTermText.length} 字`}
              >
                <TraceClamp className="agent-pre">
                  {pastLongTermText}
                </TraceClamp>
              </AgentInputRow>
            )}
          <AgentInputRow
            no={range(first.index + 1, items[items.length - 1].index + 1)}
            kind={first.kind}
            label={first.group}
            size={`${items.length} 条`}
          >
            {items.map((item) => (
              <div key={item.index}>
                <strong>
                  #{item.index + 1} · {item.name}
                </strong>
                <AgentMessageBody message={item.message} />
              </div>
            ))}
          </AgentInputRow>
        </Fragment>
      ))}
    </>
  );
}
