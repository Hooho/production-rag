import { agentMaterial } from "../../utils/evaluationMaterial";
import { withEvalEvidence } from "../../../../components/EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import { EvidenceStatus } from "../EvidenceStatus/EvidenceStatus";
import { FinalDelivery } from "../FinalDelivery/FinalDelivery";
import { useState } from "react";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import type { ContextRelation } from "../../../../types/api/retrievalTypes";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import { MaterialLine } from "../MaterialLine/MaterialLine";
import { AgentError } from "../AgentError/AgentError";
import { formatDuration as formatMs } from "../../../../utils/format";
import { agentEvidenceRows } from "../../utils/agentEvaluationEvidence";
import {
  agentEntries,
  agentDelivery,
} from "../../utils/agentEvaluationDelivery";
import { evaluationRounds } from "../../utils/agentEvaluationRounds";
import { freshness } from "../../utils/agentRetrievalFreshness";
// Keep evidence rules ahead of the trace styles loaded through AgentCall.
import "../EvidenceFilterSummary/EvidenceFilterSummary.css";
import "../../styles/agentEvidence.css";
import { AgentCall } from "../AgentCall/AgentCall";

const STOP_LABELS: Record<string, string> = {
  answered: "正常回答",
  budget: "工具预算用完，强制回答",
  timeout: "超时，强制回答",
  demo: "演示模式",
};

// （资料池逐段列表已去掉，只显示段数；计分项怎么拿到的看「计分项命中情况」。）
export function AgentLog({
  question,
  graphEnabled = false,
}: {
  question: EvalQuestion;
  graphEnabled?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const [selectedStep, setSelectedStep] = useState(0);
  const [reasoningDetail, setReasoningDetail] = useState<{
    round: number | null;
    text: string;
  } | null>(null);
  const agent = question.agent!;
  const rounds = evaluationRounds(agent);
  // 第 0 步是总览，后面依次是各轮，最后是「结束」。
  const activeStep = Math.min(selectedStep, rounds.length + 1);
  const fresh = freshness(question);
  const evidenceChunks = new Set<string>();
  for (const item of agent.evidence ?? [])
    for (const chunkId of item.chunk_ids ?? []) evidenceChunks.add(chunkId);
  // 放进回答上下文的图谱关系：Agent 每次检索留下的关系累加，同一条只算一次（放进过上下文的算放进过）。
  const relationMap = new Map<string, ContextRelation>();
  for (const call of agent.calls) {
    for (const row of call.retrieval_diagnostics?.context_relations?.items ??
      []) {
      const exists = relationMap.get(row.relation_id);
      if (!exists) relationMap.set(row.relation_id, row);
      else if (exists.status !== "context" && row.status === "context")
        relationMap.set(row.relation_id, row);
    }
  }
  const contextRelations = [...relationMap.values()];
  return withEvalEvidence(
    agent.evidence,
    <section className="ag-log">
      <div className="ag-log-title">
        Agent
        <small>
          检索 {agent.searches} 次
          {fresh.wasted > 0 ? `（${fresh.wasted} 次无新增）` : ""} ·{" "}
          {agent.rounds} 轮 · {agent.prompt_tokens} token ·{" "}
          {agent.search_ms !== undefined
            ? `检索 ${formatMs(agent.search_ms)} + 写回答 ${formatMs(agent.answer_ms)}`
            : `耗时 ${formatMs(agent.latency_ms)}`}{" "}
          · {STOP_LABELS[agent.stop_reason ?? ""] ?? agent.stop_reason ?? "—"}
        </small>
      </div>
      <EvidenceStatus
        question={question}
        agent
        rows={agentEvidenceRows(question)}
        graphEnabled={
          graphEnabled ||
          agent.calls.some(
            (call) => call.retrieval_diagnostics?.graph !== undefined,
          )
        }
        expanded={expanded}
        onToggle={() => setExpanded(!expanded)}
      >
        <FinalDelivery question={question} items={agentDelivery(question)} />
      </EvidenceStatus>
      <DetailDialog
        open={expanded}
        title="Agent · 检索详情"
        onClose={() => setExpanded(false)}
        className="ag-retrieval-dialog"
        size="table"
      >
        <div className="ag-retrieval-content">
          {expanded && (
            <p className="ag-muted ag-numbering-note">
              每次调用按计分项列出命中情况和实际所在分片；“扩展分片”表示通过相邻分片扩展拿到。点击分片查看原文。
            </p>
          )}
          {expanded && (
            <>
              {agent.question_sent !== question.question && (
                <div className="ag-call-meta">
                  实际提问（多轮追问按规则补全）：{agent.question_sent}
                </div>
              )}
              {agent.calls.length === 0 && (
                <p className="ag-muted">没有调用任何工具，直接回答了。</p>
              )}
              <nav className="ag-round-steps" aria-label="Agent 检索步骤">
                <button
                  type="button"
                  className={activeStep === 0 ? "is-active" : ""}
                  aria-current={activeStep === 0 ? "step" : undefined}
                  onClick={() => setSelectedStep(0)}
                >
                  <span>≡</span>总览
                </button>
                {rounds.map(({ round }, index) => (
                  <button
                    type="button"
                    key={`${round}-${index}`}
                    className={activeStep === index + 1 ? "is-active" : ""}
                    aria-current={activeStep === index + 1 ? "step" : undefined}
                    onClick={() => setSelectedStep(index + 1)}
                  >
                    <span>{index + 1}</span>第 {round ?? "—"} 轮
                  </button>
                ))}
                <button
                  type="button"
                  className={
                    activeStep === rounds.length + 1 ? "is-active" : ""
                  }
                  aria-current={
                    activeStep === rounds.length + 1 ? "step" : undefined
                  }
                  onClick={() => setSelectedStep(rounds.length + 1)}
                >
                  <span>✓</span>结束
                </button>
              </nav>
              {/* 总览：每轮一个模块，轮内的工具调用一行两列，只显示标题、查询、参数三行；点卡片跳到那一轮。 */}
              {activeStep === 0 && (
                <div className="ag-round-overview">
                  {rounds.map(({ round, calls, kind, error }, index) => (
                    <div
                      key={`${round}-${index}`}
                      className="ag-overview-round"
                    >
                      <button
                        type="button"
                        className="ag-overview-round-head"
                        onClick={() => setSelectedStep(index + 1)}
                      >
                        <span>{index + 1}</span>第 {round ?? "—"} 轮
                        <small>
                          {calls.length
                            ? `${calls.length} 次工具调用`
                            : kind === "forced"
                              ? "不带工具直接回答"
                              : "未调用工具"}
                          {error ? " · 本轮出错" : ""}
                        </small>
                      </button>
                      {calls.length > 0 && (
                        <div className="ag-overview-calls">
                          {calls.map((call) => (
                            <AgentCall
                              compact
                              onOpen={() => setSelectedStep(index + 1)}
                              question={question}
                              key={call.call}
                              call={call}
                              fresh={fresh.perCall.get(call.call) ?? new Set()}
                              evidenceChunks={evidenceChunks}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {rounds.map(
                ({ round, calls, kind, reasoning, content, error }, index) =>
                  activeStep === index + 1 && (
                    <div key={`${round}-${index}`} className="ag-round-detail">
                      {reasoning ? (
                        <div className="ag-round-reasoning">
                          <div className="ag-reasoning-head">
                            <span className="ag-tool">Agent 推理过程</span>
                            <button
                              type="button"
                              className="ag-more-link"
                              aria-haspopup="dialog"
                              onClick={() =>
                                setReasoningDetail({ round, text: reasoning })
                              }
                            >
                              展开更多
                            </button>
                          </div>
                          <div className="ag-round-text ag-reasoning-preview">
                            {reasoning}
                          </div>
                        </div>
                      ) : (
                        <div className="ag-round-reasoning">
                          <div className="ag-tool">Agent 推理过程</div>
                          <p className="ag-muted">
                            {reasoning === null
                              ? "这条历史记录没有保存本轮推理过程。"
                              : "模型未返回本轮推理过程。"}
                          </p>
                        </div>
                      )}
                      {error && <AgentError title="本轮出错" message={error} />}
                      {kind === "forced" && (
                        <p className="ag-muted">
                          {agent.stop_reason === "timeout"
                            ? "时间到了"
                            : "工具预算用完"}
                          ，不带工具直接回答。
                        </p>
                      )}
                      {content && (
                        <details className="ag-round-output">
                          <summary>
                            {calls.length ? "本轮模型说明" : "本轮回答"}
                          </summary>
                          <div className="ag-round-text">{content}</div>
                        </details>
                      )}
                      {calls.map((call) => (
                        <AgentCall
                          question={question}
                          key={call.call}
                          call={call}
                          fresh={fresh.perCall.get(call.call) ?? new Set()}
                          evidenceChunks={evidenceChunks}
                        />
                      ))}
                    </div>
                  ),
              )}
              {activeStep === rounds.length + 1 && (
                <MaterialLine
                  material={agentMaterial(question)}
                  relations={contextRelations}
                  entries={agentEntries(agent)}
                />
              )}
            </>
          )}
        </div>
      </DetailDialog>
      <DetailDialog
        open={reasoningDetail !== null}
        title={`第 ${reasoningDetail?.round ?? "—"} 轮 · Agent 推理过程`}
        onClose={() => setReasoningDetail(null)}
        className="ag-reasoning-dialog"
      >
        <div className="ag-round-text">{reasoningDetail?.text}</div>
      </DetailDialog>
    </section>,
  );
}
