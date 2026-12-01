import { formatDuration } from "../../../../utils/format";
import { STATUS_LABELS } from "../../utils/agentTraceLabels";
import { toolHue } from "../../utils/agentTraceLabels";
import { count } from "../../utils/agentTraceNumbers";
import { parseArguments } from "../../utils/agentTraceArguments";
import { evidenceIds } from "../../utils/agentToolEvidenceIds";
import type { CSSProperties } from "react";
import type { AgentToolResult } from "../../../../types/api/agent";
import type { GraphRetrievalTrace as GraphRetrievalTraceData } from "../../../../types/api/graphRetrievalTypes";
import type { ContextRelation } from "../../../../types/api/retrievalTypes";
import { ContextRelationList } from "../../../../components/ContextRelations/ContextRelations";
import { GraphRetrievalTrace } from "../../../../components/RetrievalDiagnostics/components/GraphRetrievalTrace/GraphRetrievalTrace";
import { Tag } from "../../../../components/Tag/Tag";
import { JsonView } from "../../../../components/JsonView/JsonView";
import { AgentToolTag } from "../AgentToolTag/AgentToolTag";
import { AgentEvidenceId } from "../AgentEvidenceId/AgentEvidenceId";
import { AgentRetrievalFunnel } from "../AgentRetrievalFunnel/AgentRetrievalFunnel";

export function AgentProgramItem({ result }: { result: AgentToolResult }) {
  const trace = result.trace ?? {};
  const retrieval = trace.retrieval as
    | {
        stats?: Record<string, unknown>;
        diagnostics?: { graph?: GraphRetrievalTraceData };
      }
    | undefined;
  const graphTrace = retrieval?.diagnostics?.graph;
  const stats = retrieval?.stats ?? {};
  const ids = evidenceIds(result);
  // 每次工具调用一张可折叠的卡片，默认展开；标题行写工具、执行状态、耗时、剩余预算和返回了几条资料，收起后也能看个大概。
  return (
    <details
      className="agent-prog-item tool-tinted"
      open
      style={{ "--tool-h": toolHue(result.name) } as CSSProperties}
    >
      <summary className="agent-prog-head">
        <AgentToolTag name={result.name} />
        <Tag
          size="sm"
          plain
          tone={result.status === "ok" ? "success" : "danger"}
        >
          {STATUS_LABELS[result.status] ?? result.status}
        </Tag>
        {typeof result.duration_ms === "number" && (
          <small>{formatDuration(result.duration_ms)}</small>
        )}
        {typeof result.budget_left === "number" && (
          <small>剩余预算 {result.budget_left} 次</small>
        )}
        {ids.length > 0 && <small>返回 {ids.length} 条资料</small>}
      </summary>
      <div className="agent-block-label">
        模型给出的参数<code>tool_calls.arguments</code>
      </div>
      <JsonView value={parseArguments(result.arguments)} />
      <ul className="agent-prog-list">
        {result.status === "duplicate" && (
          <li>工具名和参数都和之前某一轮完全相同，程序没有再执行，不占预算</li>
        )}
        {result.status === "skipped" && (
          <li>这一轮调用的工具超过了剩余预算，超出的部分没有执行</li>
        )}
        {result.name === "read_context" && Array.isArray(trace.positions) && (
          <li>
            读取 {String(trace.source_id)} 的
            {trace.direction === "before" ? "前文" : "后文"}：第{" "}
            {(trace.positions as number[]).join("、")} 片
          </li>
        )}
        {result.name === "lookup_order" && trace.found === false && (
          <li>
            没有找到：订单不存在，或者当前用户没有权限查看（两种情况返回同一句话）
          </li>
        )}
        {typeof trace.error === "string" && (
          <li className="agent-warn">{trace.error}</li>
        )}
      </ul>
      {result.name === "search_knowledge" && retrieval && (
        <AgentRetrievalFunnel
          stats={stats}
          topK={trace.top_k}
          given={ids.length}
        />
      )}
      {/* 打开图检索时：这次调用的图检索明细（从检索词里提出的关键词、找到哪些实体和关系、带回哪些分片）。 */}
      {result.name === "search_knowledge" && graphTrace && (
        <details className="agent-graph-trace">
          <summary>
            图检索
            <small>
              {graphTrace.status === "ok"
                ? `${graphTrace.counts?.chunks ?? 0} 个分片 · 关键词：${[...(graphTrace.keywords?.entities ?? []), ...(graphTrace.keywords?.themes ?? [])].join("、") || "—"}`
                : graphTrace.reason}
            </small>
          </summary>
          <div className="diag">
            <GraphRetrievalTrace graph={graphTrace} />
          </div>
        </details>
      )}
      {result.name === "query_data" && trace.plan != null && result.ok && (
        <>
          <div className="agent-block-label">
            程序校验后，实际用来生成 SQL 的查询计划
            <span>
              校验字段、操作符、权限，并补上默认值；按它执行后查到{" "}
              {count(trace.total)} 条
            </span>
          </div>
          <JsonView value={trace.plan} />
        </>
      )}
      {/* 这次放进上下文的图谱关系：编号换成整次问答的 G 编号。 */}
      {result.name === "search_knowledge" &&
        toolRelations(result).length > 0 && (
          <>
            <div className="agent-block-label">
              放进上下文的图谱关系
              <span>
                {toolRelations(result).length} 条，接在资料后面交给模型
              </span>
            </div>
            <ContextRelationList relations={toolRelations(result)} />
          </>
        )}
      {/* 工具的最终结果放在最后：这次返回了哪几条资料、编号是什么（资料池是整次问答所有工具查到的资料的总清单）。 */}
      {ids.length > 0 && (
        <div className="agent-evidence-result">
          <span>本次返回 {ids.length} 条资料，编号</span>
          {ids.map((id) => (
            <AgentEvidenceId key={id} id={id} />
          ))}
          <small>
            模型回答时用这些编号标注出处，最后的引用检查也按它们核对
          </small>
        </div>
      )}
    </details>
  );
}

// search_knowledge 这次放进上下文的图谱关系，编号换成整次问答的 G 编号（relation_ids 和关系一一对应）。
function toolRelations(result: AgentToolResult): ContextRelation[] {
  const trace = result.trace ?? {};
  const retrieval = trace.retrieval as
    | { relations?: ContextRelation[] }
    | undefined;
  const ids = Array.isArray(trace.relation_ids)
    ? (trace.relation_ids as string[])
    : [];
  return (retrieval?.relations ?? []).map((relation, index) => ({
    ...relation,
    id: ids[index] ?? relation.id,
  }));
}
