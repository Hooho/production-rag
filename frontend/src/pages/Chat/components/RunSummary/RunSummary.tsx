import { Fragment } from "react";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import type { Source, TraceStep } from "../../../../types/api/chat";
import { formatDuration } from "../../../../utils/format";
import { formatNumber } from "../../../../utils/formatNumber";
import { citedIds } from "../../utils/citedIds";
import { modelTags } from "../../utils/modelTags";
import { ROUTE_TARGETS } from "../../utils/routeTargets";
import { totalElapsed } from "../../utils/totalElapsed";
import { StackTag } from "../StackTag/StackTag";
import styles from "./RunSummary.module.css";

// "完成本次处理"的汇总：以前只写"LangGraph 已完成执行，结果将写入 MySQL"，没有有效信息。
// 现在用前面各步已有的数据汇总成四块：耗时分布、模型调用、回答与引用、结果保存（写到哪、写了什么）。
// 全部由前端计算，旧记录同样适用。
export function RunSummary({
  steps,
  answer,
  sources,
  traceId,
}: {
  steps: TraceStep[];
  answer?: string;
  sources?: Source[];
  traceId?: string;
}) {
  const find = (id: string) =>
    steps.find((step) => step.id === id)?.result ?? {};
  const total = totalElapsed(steps) ?? 0;
  const timed = steps
    .filter(
      (step) => step.id !== "complete" && typeof step.duration_ms === "number",
    )
    .sort((a, b) => (b.duration_ms ?? 0) - (a.duration_ms ?? 0));
  const slowest = timed.slice(0, 3);
  const rest = timed.slice(3);
  const restTotal = rest.reduce(
    (sum, step) => sum + (step.duration_ms ?? 0),
    0,
  );
  const models = steps.filter(
    (step) =>
      typeof step.result?.model_called === "string" &&
      String(step.result.model_called).length > 0,
  );
  const usage = find("response").token_usage as
    | Record<string, number>
    | null
    | undefined;
  const text = (answer ?? "").replace(/<think>[\s\S]*?<\/think>/g, "").trim();
  const agentMode = steps.some((step) => step.id === "agent");
  // Agent 模式的资料有知识库 S、订单 O、业务数据 D、图谱关系 G 四种编号；固定流程有 S 和 G。
  const cited = citedIds(text, agentMode);
  const relationCount = Number(
    (find("context").relation_count as number | undefined) ?? 0,
  );
  const sourceCount = (sources?.length ?? 0) + relationCount;
  const route = String(
    find("router").route ?? (find("input_guard").blocked ? "blocked" : ""),
  );
  const routeLabel =
    route === "blocked"
      ? "已拦截"
      : (ROUTE_TARGETS[route]?.[0] ?? (route || "—"));
  const refused =
    find("sufficiency").refused === true ||
    (route === "knowledge" && sourceCount === 0);
  let topScore: number | null = null;
  for (const id of ["retrieval", "retrieval_retry"]) {
    const diagnostics = find(id).diagnostics as
      | RetrievalDiagnosticsData
      | undefined;
    for (const item of diagnostics?.candidates ?? []) {
      const score = item.rerank_probability ?? item.rrf_score;
      if (typeof score === "number" && (topScore === null || score > topScore))
        topScore = score;
    }
  }
  return (
    <div className={`result-grid ${styles.summary}`}>
      <div className="result-row">
        <span>耗时</span>
        <div className="result-value">
          <strong>共 {formatDuration(total)}</strong>
          <div className={styles.slow}>
            {slowest.map((step) => {
              const percent =
                total > 0
                  ? Math.round(((step.duration_ms ?? 0) / total) * 100)
                  : 0;
              return (
                <Fragment key={step.id}>
                  <span>{step.title}</span>
                  <span className={styles.slowTrack}>
                    <span style={{ width: `${percent}%` }} />
                  </span>
                  <strong>{formatDuration(step.duration_ms ?? 0)}</strong>
                  <small>{percent}%</small>
                </Fragment>
              );
            })}
          </div>
          {rest.length > 0 && (
            <small className="result-help">
              其余 {rest.length} 步合计 {formatDuration(restTotal)}
            </small>
          )}
        </div>
      </div>
      <div className="result-row">
        <span>模型调用</span>
        <div className="result-value">
          {models.length === 0 ? (
            <strong>本次没有调用大模型</strong>
          ) : (
            <>
              <strong>{models.length} 次</strong>
              <div className={styles.chips}>
                {models.map((step) => (
                  <Fragment key={step.id}>
                    {modelTags(step.result?.model_called).map((tag, index) => (
                      <StackTag
                        key={index}
                        kind="model"
                        variant={tag.variant}
                        title={step.title}
                      >
                        {step.title} · {tag.label}
                      </StackTag>
                    ))}
                  </Fragment>
                ))}
              </div>
              {usage && typeof usage.input === "number" && (
                <small className="result-help">
                  Token：输入 {usage.input} · 输出 {usage.output ?? 0}
                  （组织回答这一次；其他调用未记录用量）
                </small>
              )}
            </>
          )}
        </div>
      </div>
      {answer !== undefined && (
        <div className="result-row">
          <span>回答</span>
          <div className="result-value">
            <strong>{text.length} 字</strong>
            {sourceCount === 0 ? (
              <small className="result-help">没有检索来源</small>
            ) : cited.length > 0 ? (
              <small className="result-help">
                引用 {cited.join("、")}（共 {sourceCount} 条来源，用上{" "}
                {cited.length} 条）
              </small>
            ) : (
              <small className={`result-help ${styles.warning}`}>
                没有引用任何来源（共 {sourceCount} 条来源）
              </small>
            )}
          </div>
        </div>
      )}
      <div className="result-row">
        <span>结果保存</span>
        <div className="result-value">
          <div className={styles.store}>
            <StackTag kind="store">MySQL · runs 表</StackTag>
            <span>问题、回答与来源、{steps.length} 个处理阶段、追踪摘要</span>
          </div>
          <small className="result-help">
            追踪摘要：路由 {routeLabel} · {refused ? "已拒答" : "未拒答"} · 耗时{" "}
            {formatDuration(total)}
            {topScore !== null
              ? ` · 检索最高分 ${formatNumber(topScore, 2)}`
              : ""}
          </small>
          <div className={styles.store}>
            <StackTag kind="store">PostgreSQL · Checkpoint</StackTag>
            <span>本轮问答消息和滚动摘要</span>
          </div>
          <small className="result-help">
            {agentMode
              ? "在「写入会话记忆」时已写入，下一轮提问时作为对话记忆读取"
              : "在「Agent 组织回答」时已写入，下一轮提问时作为对话记忆读取"}
          </small>
          {agentMode && (
            <div className={styles.store}>
              <StackTag kind="store">
                MySQL · agent_runs / agent_rounds 表
              </StackTag>
              <span>Agent 循环的统计和每一轮的完整记录</span>
            </div>
          )}
          {traceId && <small className="result-help">链路编号 {traceId}</small>}
        </div>
      </div>
    </div>
  );
}
