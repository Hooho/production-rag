import { StackTag } from "../StackTag/StackTag";
import { ContextDetail } from "../ContextDetail/ContextDetail";
import { keepRule } from "../../utils/keepRule";

// 模型记忆：LangGraph Checkpoint 里的消息，回答时发给模型的就是它。
// 消息数 = 滚动摘要（0 或 1 条）+ 最近几轮问答（每轮问、答各 1 条），用一条分段条画出组成。
export function ModelMemory({ result }: { result: Record<string, unknown> }) {
  const total = Number(result.checkpoint_messages ?? 0);
  const summary =
    typeof result.rolling_summary === "string" &&
    result.rolling_summary !== "尚未生成"
      ? result.rolling_summary
      : "";
  const summaryCount = summary ? 1 : 0;
  const turnMessages = Math.max(0, total - summaryCount);
  const turns = Math.floor(turnMessages / 2);
  const inMemory =
    String(result.checkpoint_backend ?? "postgres") !== "postgres";
  return (
    <div className="mem-block">
      <div className="mem-head">
        {inMemory ? (
          <code className="model-tag is-warn">内存（未连上 PostgreSQL）</code>
        ) : (
          <StackTag kind="framework" variant="langgraph">
            LangGraph · Checkpointer（PostgreSQL）
          </StackTag>
        )}
        <strong>{total} 条消息</strong>
      </div>
      {total > 0 && (
        <div className="mem-bar">
          {summaryCount > 0 && (
            <span className="is-summary" style={{ flex: summaryCount }} />
          )}
          {turnMessages > 0 && (
            <span className="is-turns" style={{ flex: turnMessages }} />
          )}
        </div>
      )}
      <div className="mem-parts">
        <div>
          <i className="is-summary" />
          滚动摘要<b>{summaryCount} 条</b>
          {summary ? (
            <ContextDetail
              title="滚动摘要"
              label={`查看摘要（${summary.length} 字）`}
            >
              <p className="ag-delivery-text">{summary}</p>
            </ContextDetail>
          ) : (
            <small>对话还没超过上限，没有摘要</small>
          )}
          {/* 生成规则：旧记录没有这几个字段时按当时的默认配置（2400 Token、保留 6 条）写，模型名写成"大模型"。 */}
          <small className="mem-rule">
            记忆超过 {Number(result.memory_trigger_tokens ?? 2400)} Token 时，由{" "}
            <StackTag kind="model" variant="llm">
              {String(result.summary_model ?? "大模型")}
            </StackTag>{" "}
            把较早的对话连同旧摘要压缩成一段，
            {keepRule(result.memory_keep_tokens, result.memory_keep_messages)}
          </small>
        </div>
        <div>
          <i className="is-turns" />
          最近问答
          <b>
            {turns} 轮 · {turnMessages} 条
          </b>
          <small>问题和回答原文</small>
        </div>
      </div>
      <small className="result-help">
        回答时发给模型的就是这份记忆；较早的对话超过上限后被压缩成摘要，所以比审计历史少
        {inMemory ? "。当前存在内存里，服务重启后记忆会丢失" : ""}
      </small>
    </div>
  );
}
