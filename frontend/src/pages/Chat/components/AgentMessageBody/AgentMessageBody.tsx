import { readableCalls } from "../../utils/agentTraceArguments";
import { messageText } from "../AgentRequestInput/agentTraceMessages";
import type { AgentMessage } from "../../../../types/api/agent";
import { TraceClamp } from "../../../../components/TraceClamp/TraceClamp";
import { JsonView } from "../../../../components/JsonView/JsonView";
import { AgentFieldLabel } from "../AgentFieldLabel/AgentFieldLabel";

export function AgentMessageBody({ message }: { message: AgentMessage }) {
  const text = messageText(message);
  // 模型上一轮的输出原样放回消息里：每块标明是哪个响应字段，和「② 输出」里的写法一致。
  return message.role === "assistant" ? (
    <>
      {message.reasoning_content && (
        <>
          <AgentFieldLabel name="reasoning_content" note="推理过程" />
          <TraceClamp className="agent-pre think">
            {message.reasoning_content}
          </TraceClamp>
        </>
      )}
      {text && (
        <>
          <AgentFieldLabel name="content" note="文字回复" />
          <TraceClamp className="agent-pre">{text}</TraceClamp>
        </>
      )}
      {message.tool_calls && message.tool_calls.length > 0 && (
        <>
          <AgentFieldLabel name="tool_calls" note="工具调用" />
          <JsonView value={readableCalls(message.tool_calls)} />
        </>
      )}
    </>
  ) : (
    <TraceClamp className={`agent-pre ${message.role === "tool" ? "ret" : ""}`}>
      {text || "（空）"}
    </TraceClamp>
  );
}
