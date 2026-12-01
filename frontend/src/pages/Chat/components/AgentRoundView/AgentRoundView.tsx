import { formatDuration } from "../../../../utils/format";
import { toolHue } from "../../utils/agentTraceLabels";
import { count } from "../../utils/agentTraceNumbers";
import { percent } from "../../utils/agentTraceNumbers";
import { usageNumber } from "../../utils/agentTraceNumbers";
import { readableCalls } from "../../utils/agentTraceArguments";
import { nextDecision } from "../AgentRoundDecision/nextDecision";
import type { CSSProperties } from "react";
import type { AgentRound } from "../../../../types/api/agent";
import type { Placed } from "../AgentRequestInput/agentTraceMessages";
import { TraceClamp } from "../../../../components/TraceClamp/TraceClamp";
import { JsonView } from "../../../../components/JsonView/JsonView";
import { AgentToolTag } from "../AgentToolTag/AgentToolTag";
import { AgentCacheBar } from "../AgentCacheBar/AgentCacheBar";
import { AgentRoundDecision } from "../AgentRoundDecision/AgentRoundDecision";
import { AgentTraceContent } from "../AgentTraceContent/AgentTraceContent";
import { AgentTraceField } from "../AgentTraceField/AgentTraceField";
import { AgentRequestInput } from "../AgentRequestInput/AgentRequestInput";
import { AgentProgramItem } from "../AgentProgramItem/AgentProgramItem";
import { AgentCitationView } from "../AgentCitationView/AgentCitationView";
import { AgentTraceFlow } from "../AgentTraceFlow/AgentTraceFlow";

const KIND_LABELS: Record<string, string> = {
  forced: "强制回答轮 · 不带工具",
  citation_retry: "引用重写轮 · 不带工具",
};

export function AgentRoundView({
  round,
  before,
  anchor,
  next,
  stopReason,
}: {
  round: AgentRound;
  before: Placed[];
  anchor: string;
  next?: AgentRound;
  stopReason?: string;
}) {
  // 每一轮的步骤按实际出现的顺序编号：有工具调用时是 ①～⑤，没有时引用检查是 ③、下一步判断是 ④。
  let step = 0;
  const no = (label: string) => `${"①②③④⑤⑥⑦"[step++]} ${label}`;
  const decision = nextDecision(round, next, stopReason);
  const prompt = usageNumber(round, "prompt_tokens");
  const cached = round.cached_tokens ?? 0;
  const output = usageNumber(round, "completion_tokens");
  const results = round.tool_results ?? [];
  const calls = round.tool_calls ?? [];
  const startIndex = before.length;
  return (
    <details className={`agent-round kind-${round.kind}`} open>
      <summary className="agent-round-head">
        <b>第 {round.round} 轮</b>
        {KIND_LABELS[round.kind] && (
          <span className="agent-kind">{KIND_LABELS[round.kind]}</span>
        )}
        <span className="agent-round-meta">
          {formatDuration(round.duration_ms)} · 输入 {count(prompt)} tok ·
          命中缓存 {count(cached)}（{percent(cached, prompt)}%）· 输出{" "}
          {count(output)} tok
        </span>
      </summary>
      <div className="agent-flow">
        <AgentTraceFlow
          kind="in"
          no={no("收到")}
          title="模型收到的输入"
          meta={`${round.message_count} 条消息 · 新增 ${round.new_messages.length} 条`}
        >
          {prompt > 0 && (
            <AgentCacheBar
              prompt={prompt}
              cached={cached}
              first={round.round === 1}
            />
          )}
          <AgentRequestInput
            round={round}
            before={before}
            anchor={anchor}
            startIndex={startIndex}
          />
        </AgentTraceFlow>
        <AgentTraceFlow
          kind="out"
          no={no("输出")}
          title="模型的输出（一次调用返回的一条回复）"
          meta={
            round.error
              ? "调用失败"
              : `finish_reason: ${round.finish_reason ?? "—"} · ${formatDuration(round.model_ms)}`
          }
        >
          {round.error ? (
            <p className="agent-warn">{round.error}</p>
          ) : (
            <>
              <AgentTraceField
                name="原始响应"
                note="接口返回的原文，未格式化"
                raw
              >
                <TraceClamp className="agent-pre raw">
                  {round.raw_response}
                </TraceClamp>
              </AgentTraceField>
              <p className="agent-note">
                ↓ 下面是从原始响应里提取出来的字段，方便逐个查看
              </p>
              <AgentTraceField
                tag="AI 响应字段"
                name="reasoning_content"
                note="推理过程（开启思考的模型才有）"
              >
                {round.reasoning ? (
                  <TraceClamp className="agent-pre think">
                    {round.reasoning}
                  </TraceClamp>
                ) : (
                  <p className="agent-empty">
                    （无，这个模型没有返回推理过程）
                  </p>
                )}
              </AgentTraceField>
              <AgentTraceField
                tag="AI 响应字段"
                name="content"
                note="文字回复（不再调用工具时就是答案）"
              >
                {round.content ? (
                  <TraceClamp className="agent-pre final">
                    {round.content}
                  </TraceClamp>
                ) : (
                  <p className="agent-empty">（空，这一轮只调用工具）</p>
                )}
              </AgentTraceField>
              <AgentTraceField
                tag="AI 响应字段"
                name="tool_calls"
                note="工具调用"
              >
                {calls.length ? (
                  <JsonView value={readableCalls(calls)} />
                ) : (
                  <p className="agent-empty">（无，这一轮没有调用工具）</p>
                )}
              </AgentTraceField>
              {!round.reasoning &&
                calls.length === 0 &&
                round.kind === "normal" && (
                  <p className="agent-note agent-warn-note">
                    模型这一轮没有返回推理过程，看不到它为什么没有调用工具就直接回答（推理过程由模型自己决定是否返回）。
                  </p>
                )}
            </>
          )}
        </AgentTraceFlow>
        {results.length > 0 && (
          <>
            <AgentTraceFlow
              kind="prog"
              no={no("内置程序处理")}
              title="执行工具调用"
              meta={`${results.length} 次`}
            >
              {results.map((result, index) => (
                <AgentProgramItem key={index} result={result} />
              ))}
            </AgentTraceFlow>
            <AgentTraceFlow
              kind="ret"
              no={no("工具返回结果")}
              title="下一轮发给模型的内容"
            >
              {results.map((result, index) => (
                <AgentTraceContent
                  className="agent-ret-item tool-tinted"
                  key={index}
                  title={`${result.name} · 工具返回结果`}
                  style={{ "--tool-h": toolHue(result.name) } as CSSProperties}
                  label={
                    <>
                      <AgentToolTag name={result.name} />
                      {result.id && (
                        <span className="agent-ret-id">{result.id}</span>
                      )}
                      <small>{(result.content ?? "").length} 字</small>
                    </>
                  }
                >
                  <TraceClamp className="agent-pre ret">
                    {result.content}
                  </TraceClamp>
                </AgentTraceContent>
              ))}
            </AgentTraceFlow>
          </>
        )}
        {round.citation_check && (
          <AgentTraceFlow kind="prog" no={no("内置程序处理")} title="引用检查">
            {
              <AgentCitationView
                check={round.citation_check}
                prompt={round.citation_fix_prompt}
              />
            }
          </AgentTraceFlow>
        )}
        <AgentTraceFlow
          kind="next"
          no={no("本轮执行结果")}
          title={decision.title}
          meta={decision.go ? "开启下一轮" : "Agent 循环结束"}
        >
          <AgentRoundDecision decision={decision} />
        </AgentTraceFlow>
      </div>
    </details>
  );
}
