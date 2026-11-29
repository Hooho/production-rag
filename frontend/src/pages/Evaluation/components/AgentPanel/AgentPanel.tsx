import Table from "../../../../components/Table/Table";
import type { EvalRun } from "../../../../types/api/evalRuns";
import type { EvalSummary } from "../../../../types/api/evalMetrics";
import { SCORE_RULE, bandsText, formatPoints } from "../../utils/score";
import { formatDuration as formatMs } from "../../../../utils/format";
import { percent, number } from "../../utils/evaluationNumbers";
import { AgentMetricCard } from "../AgentMetricCard/AgentMetricCard";
import { AgentQuestionList } from "../AgentQuestionList/AgentQuestionList";

// 「Agent」页签：Agent 自己的命中、检索过程和成本，逐题只看 Agent 的检索日志。
export function AgentPanel({ run }: { run: EvalRun }) {
  const summary: EvalSummary = run.summary ?? {};
  const config = run.config.agent;
  // 卡片说明写成「共 N 个计分项，有 X 条……」「N 道……题，有 X 道……」，和固定流程的卡片同一种写法。
  const agentQuestions = (run.questions ?? []).filter(
    (question) => question.agent,
  );
  const answerable = agentQuestions.filter((question) => question.answerable);
  const unanswerable = agentQuestions.filter(
    (question) => !question.answerable,
  );
  const evidenceTotal = answerable.reduce(
    (sum, question) => sum + (question.agent?.evidence ?? []).length,
    0,
  );
  const evidenceFound = answerable.reduce(
    (sum, question) =>
      sum +
      (question.agent?.evidence ?? []).filter((item) => item.found).length,
    0,
  );
  const rejected = answerable.filter(
    (question) => (question.agent?.returned ?? 0) === 0,
  ).length;
  // 扩展命中：Agent 拿到的计分项里，只在父块扩展拼进来的分片里的（读前后文拿到的单独算）。
  const viaCount = (kind: string) =>
    answerable.reduce(
      (sum, question) =>
        sum +
        (question.agent?.evidence ?? []).filter(
          (item) => item.found && item.via === kind,
        ).length,
      0,
    );
  const hasVia = answerable.some((question) =>
    (question.agent?.evidence ?? []).some((item) => item.via !== undefined),
  );
  const accepted = unanswerable.filter(
    (question) => (question.agent?.returned ?? 0) > 0,
  ).length;
  return (
    <div className="ev-overview ag-eval">
      <p className="ev-muted-note">
        只看 Agent 最后拿到的资料里有没有计分项。
        {config && (
          <>
            {" "}
            工具预算 {config.tool_budget} 次 · 超时 {config.timeout} 秒 · 提示词{" "}
            {config.prompt_version}
            {config.model ? ` · ${config.model}` : ""}
          </>
        )}
      </p>
      <div className="ev-section-title">
        命中
        <small>
          {summary.answerable_count ?? 0} 道能回答 ·{" "}
          {summary.unanswerable_count ?? 0} 道无法回答
        </small>
      </div>
      <div className="ev-cards">
        <AgentMetricCard
          label="得分"
          value={formatPoints(summary.agent_score)}
          note={
            summary.agent_score_bands
              ? bandsText(
                  summary.agent_score_bands as unknown as Record<
                    string,
                    number
                  >,
                )
              : SCORE_RULE
          }
        />
        <AgentMetricCard
          label="资料命中率"
          value={percent(summary.agent_recall)}
          note={
            agentQuestions.length
              ? `共 ${evidenceTotal} 个计分项，Agent 找到的资料里有 ${evidenceFound} 条`
              : "Agent 找到资料，包含题目的计分项的比例"
          }
        />
        <AgentMetricCard
          label="检索命中率"
          value={hasVia ? percent(summary.agent_direct_recall) : "—"}
          note={
            hasVia
              ? `共 ${evidenceTotal} 个计分项，有 ${viaCount("direct")} 条是检索本身命中的（不算扩展和读前后文）`
              : "这次评测没记录（加扩展命中统计之前跑的），重跑后才有"
          }
        />
        <AgentMetricCard
          label="扩展命中率"
          value={percent(summary.agent_ext_hit_rate)}
          note={
            hasVia
              ? `拿到的 ${evidenceFound} 个计分项里，有 ${viaCount("extension")} 条在扩展的分片里${viaCount("context") ? `，${viaCount("context")} 条靠读前后文` : ""}`
              : "拿到的计分项里，只在父块扩展拼进来的分片里的比例"
          }
        />
        <AgentMetricCard
          label="误杀率"
          value={percent(summary.agent_false_reject_rate)}
          note={
            agentQuestions.length
              ? `${answerable.length} 道有答案的题，有 ${rejected} 道一段资料都没拿到`
              : "有答案却没拿到资料"
          }
        />
        <AgentMetricCard
          label="漏放率"
          value={percent(summary.agent_false_accept_rate)}
          note={
            agentQuestions.length
              ? `${unanswerable.length} 道没答案的题，有 ${accepted} 道还拿到了资料`
              : "没答案却拿到资料"
          }
        />
        {summary.agent_failed ? (
          <AgentMetricCard
            label="运行失败"
            value={`${summary.agent_failed} 题`}
            note="模型调用失败等，点逐题看原因"
          />
        ) : null}
      </div>
      <div className="ev-section-title">
        检索过程<small>每题平均</small>
      </div>
      <div className="ev-cards">
        <AgentMetricCard
          label="检索次数"
          value={number(summary.agent_avg_searches)}
          note={`其中空检索 ${number(summary.agent_avg_empty_searches)} 次`}
        />
        <AgentMetricCard
          label="无新增检索"
          value={number(summary.agent_avg_wasted_searches)}
          note={`一个新分块都没拿到的检索，占全部检索 ${percent(summary.agent_wasted_rate)}（越低越好）`}
        />
        <AgentMetricCard
          label="读前后文"
          value={number(summary.agent_avg_reads)}
        />
        <AgentMetricCard
          label="工具调用"
          value={number(summary.agent_avg_tool_calls)}
          note={`重复调用被拦下 ${summary.agent_duplicates ?? 0} 次`}
        />
        <AgentMetricCard
          label="模型轮数"
          value={number(summary.agent_avg_rounds)}
          note={`强制回答 ${summary.agent_forced ?? 0} 题 · 引用重写 ${summary.agent_citation_retried ?? 0} 题`}
        />
      </div>
      <div className="ev-section-title">
        成本<small>每题平均</small>
      </div>
      <div className="ev-cards">
        <AgentMetricCard
          label="输入 token"
          value={number(summary.agent_avg_prompt_tokens, 0)}
          note={`缓存命中 ${percent(summary.agent_cache_hit_rate)}`}
        />
        <AgentMetricCard
          label="输出 token"
          value={number(summary.agent_avg_completion_tokens, 0)}
        />
        <AgentMetricCard
          label="检索耗时"
          value={formatMs(
            summary.agent_search_latency_avg_ms ?? summary.agent_latency_avg_ms,
          )}
          note={
            summary.agent_search_latency_avg_ms !== undefined &&
            summary.agent_search_latency_avg_ms !== null
              ? `不含写回答；写回答另需 ${formatMs(summary.agent_answer_latency_avg_ms)}，合计 ${formatMs(summary.agent_latency_avg_ms)}`
              : `含写回答（旧记录分不开）· P95 ${formatMs(summary.agent_latency_p95_ms)}`
          }
        />
      </div>
      <div className="ev-section-title">按题目类型</div>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th>题型</th>
            <th className="num">题数</th>
            <th className="num">资料命中率</th>
            <th className="num">平均检索次数</th>
            <th className="num">平均耗时</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(run.by_type ?? {}).map(([type, row]) => (
            <tr key={type}>
              <td>{type}</td>
              <td className="num">{row.count ?? row.agent_count ?? "—"}</td>
              <td className="num">{percent(row.agent_recall)}</td>
              <td className="num">{number(row.agent_avg_searches)}</td>
              <td className="num">{formatMs(row.agent_latency_avg_ms)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="ev-section-title">
        逐题<small>点开看 Agent 的检索日志</small>
      </div>
      <AgentQuestionList run={run} hasFixed={false} />
    </div>
  );
}
