import { toolHue } from "../../utils/agentTraceLabels";
import { messageText } from "../AgentRequestInput/agentTraceMessages";
import { toolNameOf } from "../AgentRequestInput/agentTraceMessages";
import { groupMessages } from "../AgentRequestInput/agentTraceMessages";
import { earlierLabel } from "../AgentRequestInput/agentTraceMessages";
import type { ReactNode } from "react";
import type { AgentRound } from "../../../../types/api/agent";
import type { Placed } from "../AgentRequestInput/agentTraceMessages";
import type { GroupKind } from "../AgentRequestInput/agentTraceMessages";
import { TraceClamp } from "../../../../components/TraceClamp/TraceClamp";
import { AgentToolTag } from "../AgentToolTag/AgentToolTag";
import { AgentMessageBody } from "../AgentMessageBody/AgentMessageBody";
import { AgentInputRow } from "../AgentInputRow/AgentInputRow";
import { AgentPriorMessages } from "../AgentPriorMessages/AgentPriorMessages";
import { range } from "../AgentRequestInput/messageRange";

export function AgentRequestInput({
  round,
  before,
  anchor,
  startIndex,
}: {
  round: AgentRound;
  before: Placed[];
  anchor: string;
  startIndex: number;
}) {
  const messages = round.new_messages;
  const position = (index: number) => startIndex + index + 1;
  const groups = groupMessages(messages, round.round);
  const questionIndex = groups.find((group) => group.kind === "question")
    ?.items[0];
  const insideQuestion =
    questionIndex === undefined
      ? ""
      : `写在 #${position(questionIndex)} 开头的 <memory> 里`;
  const rows: ReactNode[] = [];
  for (const group of groups) {
    const sectionChars = (group.sections ?? []).reduce(
      (sum, section) => sum + section.text.length,
      0,
    );
    const chars =
      group.items.reduce(
        (sum, index) => sum + messageText(messages[index]).length,
        0,
      ) + sectionChars;
    if (group.virtual) {
      // 长期记忆：从本轮问题那条消息里拆出来的，没有单独的一条消息。展开直接列出所有条目。
      rows.push(
        <AgentInputRow
          key="long-term"
          no={questionIndex === undefined ? "—" : `#${position(questionIndex)}`}
          kind="memory"
          label="长期记忆"
          note={insideQuestion}
          size={`${chars} 字`}
        >
          <TraceClamp className="agent-pre">
            {(group.sections ?? [])
              .map((section) => section.text)
              .filter(Boolean)
              .join("\n")}
          </TraceClamp>
        </AgentInputRow>,
      );
    } else if (group.pairs) {
      // 本对话记忆：带上的最近几次提问（每次一问一答两条消息），加上写在本轮问题开头的对话摘要、最近订单。
      const no = group.items.length
        ? range(
            position(group.items[0]),
            position(group.items[group.items.length - 1]),
          )
        : `#${position(questionIndex ?? 0)}`;
      const parts = [
        group.pairs.length ? `最近 ${group.pairs.length} 次提问` : "",
        group.sections?.length
          ? `${group.sections.map((section) => section.title.replace(/^之前的/, "")).join("、")}（${insideQuestion}）`
          : "",
      ].filter(Boolean);
      rows.push(
        <AgentInputRow
          key="memory"
          no={no}
          kind="memory"
          label="本对话记忆"
          note={parts.join(" + ")}
          size={`${chars} 字`}
        >
          {(group.sections ?? []).map((section) => (
            <details className="agent-msg-pair" key={section.title}>
              <summary>
                <strong>{section.title}</strong>
                <small>{section.text.length} 字</small>
              </summary>
              <TraceClamp className="agent-pre">{section.text}</TraceClamp>
            </details>
          ))}
          {group.pairs.map((pair, number) => (
            <details className="agent-msg-pair" key={pair[0]}>
              <summary>
                <strong>{earlierLabel(number, group.pairs!.length)}</strong>
                <small>
                  {pair.reduce(
                    (sum, index) => sum + messageText(messages[index]).length,
                    0,
                  )}{" "}
                  字
                </small>
              </summary>
              <div className="agent-qa">
                {pair.map((index, side) => (
                  <TraceClamp
                    as="div"
                    className="agent-qa-row"
                    key={index}
                    id={`${anchor}-m${startIndex + index}`}
                  >
                    <strong>{side === 0 ? "问题：" : "答案："}</strong>
                    <span>{messageText(messages[index])}</span>
                  </TraceClamp>
                ))}
              </div>
            </details>
          ))}
        </AgentInputRow>,
      );
    } else if (group.kind === "question") {
      const index = group.items[0];
      rows.push(
        <AgentInputRow
          key={index}
          no={`#${position(index)}`}
          kind="question"
          label="本轮问题"
          size={`${(group.question ?? messageText(messages[index])).length} 字`}
          id={`${anchor}-m${startIndex + index}`}
        >
          <TraceClamp className="agent-pre">
            {group.question ?? messageText(messages[index])}
          </TraceClamp>
        </AgentInputRow>,
      );
    } else {
      // 系统提示词、上一轮的输出、工具返回、程序追加的提示：一条消息一行。
      for (const index of group.items) {
        const message = messages[index];
        const tool =
          message.role === "tool" ? toolNameOf(messages, message) : undefined;
        const kind: GroupKind =
          message.role === "system"
            ? "system"
            : message.role === "tool"
              ? "tool"
              : message.role === "assistant"
                ? "model"
                : "prompt";
        // 本轮新增的这些消息都来自上一轮：上一轮模型的输出、上一轮执行工具的返回、上一轮结束后程序追加的提示。
        // 名称里写明是第几轮的，免得以为是本轮产生的。
        const previous = round.round - 1;
        const label =
          message.role === "system" ? (
            "系统提示词"
          ) : message.role === "tool" ? (
            <>
              第 {previous} 轮的工具返回结果{" "}
              {tool && <AgentToolTag name={tool} />}
            </>
          ) : message.role === "assistant" ? (
            message.tool_calls?.length ? (
              <>
                第 {previous} 轮的工具调用决策{" "}
                {message.tool_calls.map((call, position) => (
                  <AgentToolTag
                    key={call.id ?? position}
                    name={call.function?.name ?? "?"}
                  />
                ))}
              </>
            ) : (
              `第 ${previous} 轮的回答`
            )
          ) : (
            `第 ${previous} 轮结束后程序追加的提示${round.kind === "forced" ? "（要求直接回答）" : round.kind === "citation_retry" ? "（要求重写回答）" : ""}`
          );
        rows.push(
          <AgentInputRow
            key={index}
            no={`#${position(index)}`}
            kind={kind}
            label={label}
            note={message.tool_call_id}
            size={`${messageText(message).length} 字`}
            id={`${anchor}-m${startIndex + index}`}
            hue={tool ? toolHue(tool) : undefined}
          >
            <AgentMessageBody message={message} />
          </AgentInputRow>,
        );
      }
    }
  }
  return (
    <div className="agent-input">
      <div className="agent-input-title">本次请求的输入</div>
      <div className="agent-input-section">
        <div className="agent-input-head">
          <code>tools</code>
          <span>
            {round.tools_sent.length
              ? `${round.tools_sent.length} 个`
              : "不带工具，模型只能直接回答"}
          </span>
        </div>
        {round.tools_sent.length > 0 && (
          <div className="agent-input-tools">
            {round.tools_sent.map((name) => (
              <AgentToolTag key={name} name={name} />
            ))}
          </div>
        )}
      </div>
      <div className="agent-input-section">
        <div className="agent-input-head">
          <code>messages</code>
          <span>{round.message_count} 条</span>
          {before.length > 0 && <small>新增 {messages.length}</small>}
        </div>
        <div className="agent-input-rows">
          <AgentPriorMessages before={before} />
          {before.length > 0 && messages.length > 0 && (
            <div className="agent-input-divider">以下为本轮新增</div>
          )}
          {rows}
        </div>
      </div>
    </div>
  );
}
