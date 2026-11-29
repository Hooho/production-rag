import type { AgentCitation } from "../../../../types/api/agent";
import { STOP_LABELS, REASON_LABELS } from "../../utils/agentTraceLabels";
import { count, percent } from "../../utils/agentTraceNumbers";
import { AgentEvidenceId } from "../AgentEvidenceId/AgentEvidenceId";

// 整次问答的统计：模型、结束原因、工具调用、引用检查、Token 和每轮缓存命中。
export function AgentTraceSummary({
  result,
}: {
  result: Record<string, unknown>;
}) {
  const citation = result.citation_check as AgentCitation | null | undefined;
  const usage = (result.token_usage ?? {}) as Record<string, number>;
  const cache = result.cache_hits as
    | {
        prompt_tokens: number;
        cached_tokens: number;
        hit_rate: number | null;
        rounds: Array<{
          round: number;
          kind: string;
          prompt_tokens: number;
          cached_tokens: number;
        }>;
      }
    | undefined;
  const evidence = Array.isArray(result.evidence)
    ? (result.evidence as string[])
    : [];
  const widest = Math.max(
    1,
    ...(cache?.rounds ?? []).map((item) => item.prompt_tokens),
  );
  return (
    <div className="agent-summary">
      <div className="agent-summary-row">
        <span>模型</span>
        <div>
          {String(result.model_called ?? "—")}
          <small>
            {String(result.call_method ?? "")} · 提示词{" "}
            {String(result.prompt_version ?? "")}
          </small>
        </div>
      </div>
      <div className="agent-summary-row">
        <span>结束原因</span>
        <div>
          {STOP_LABELS[String(result.stop_reason)] ??
            String(result.stop_reason ?? "—")}
          <small>
            {count(result.rounds)} 轮 · 调用工具 {count(result.tool_calls)} /{" "}
            {count(result.tool_budget)} 次
          </small>
        </div>
      </div>
      <div className="agent-summary-row">
        <span>资料检索结果</span>
        <div>
          {evidence.length
            ? evidence.map((id) => <AgentEvidenceId key={id} id={id} />)
            : "没有调用工具或没有查到资料"}
        </div>
      </div>
      <div className="agent-summary-row">
        <span>引用检查</span>
        <div>
          {!citation ? (
            "资料池为空，不检查"
          ) : citation.passed ? (
            <>
              通过 · 引用{" "}
              {citation.cited.map((id) => (
                <AgentEvidenceId key={id} id={id} />
              ))}
            </>
          ) : (
            <span className="agent-warn">
              没通过：
              {REASON_LABELS[String(citation.reason)] ?? citation.reason}
              ，已替换成拒答文字
            </span>
          )}
          {result.citation_retried === true && (
            <small>第一次没通过，让模型重写了一次</small>
          )}
        </div>
      </div>
      <div className="agent-summary-row">
        <span>Token</span>
        <div>
          输入 {count(usage.prompt_tokens)} · 输出{" "}
          {count(usage.completion_tokens)} · 命中缓存{" "}
          {count(usage.cached_tokens)}
          {cache?.hit_rate != null
            ? `（${Math.round(cache.hit_rate * 100)}%）`
            : ""}
        </div>
      </div>
      {cache && cache.rounds.length > 0 && (
        <div className="agent-summary-row">
          <span>缓存命中</span>
          <div className="agent-bars">
            {cache.rounds.map((item) => (
              <div className="agent-bar-row" key={item.round}>
                <span>
                  第 {item.round} 轮
                  {item.kind === "forced"
                    ? "（强制）"
                    : item.kind === "citation_retry"
                      ? "（重写）"
                      : ""}
                </span>
                <div className="agent-bar-track">
                  <i
                    className="hit"
                    style={{ width: `${(item.cached_tokens * 100) / widest}%` }}
                  />
                  <i
                    className="new"
                    style={{
                      width: `${((item.prompt_tokens - item.cached_tokens) * 100) / widest}%`,
                    }}
                  />
                </div>
                <strong>{count(item.prompt_tokens)}</strong>
                <small>
                  命中 {count(item.cached_tokens)} ·{" "}
                  {percent(item.cached_tokens, item.prompt_tokens)}%
                </small>
              </div>
            ))}
            <small>
              浅色是命中缓存（和上一轮相同的前缀），深色是本轮新增。强制回答轮和引用重写轮不带工具，前缀变了，命中会明显下降。
            </small>
          </div>
        </div>
      )}
    </div>
  );
}
