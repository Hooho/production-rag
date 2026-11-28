import { percent, number } from "./pages/Evaluation/utils/evaluationNumbers";
import {
  agentVerdict,
  fixedVerdict,
} from "./pages/Evaluation/utils/evaluationVerdicts";
import { Verdict } from "./pages/Evaluation/components/Verdict/Verdict";
import { textTokens } from "./pages/Evaluation/utils/evaluationMaterial";
import { fromSpecial } from "./pages/Evaluation/utils/specialQuestionResult";
import { fixedParams } from "./pages/Evaluation/utils/fixedRetrievalParams";
import "./EvalEvidenceAnnotation.css";
import Table from "./components/Table/Table";
import "./pages/Evaluation/styles/retrieval/index.css";
import { FixedLog } from "./pages/Evaluation/components/FixedLog/FixedLog";
import { useEffect, useRef, useState } from "react";
import type { EvalCompareKey } from "./dao/evalAgentResults";
import type { EvalConfig } from "./dao/evalRunConfig";
import type { EvalQuestion } from "./dao/evalQuestions";
import type { EvalMaterial } from "./dao/evalRetrievalResults";
import type { EvalRun } from "./dao/evalRuns";
import type {
  EvalSpecialQuestion,
  EvalSpecialSection,
} from "./dao/evalSuiteResults";
import type { EvalSummary } from "./dao/evalMetrics";
import { AgentError } from "./pages/Evaluation/components/AgentError/AgentError";
import { ModeCards } from "./pages/Evaluation/components/ModeCards/ModeCards";
import { ScoringItems } from "./ScoringItems";
import "./pages/Evaluation/styles/agentEvidence.css";
import { AgentLog } from "./pages/Evaluation/components/AgentLog/AgentLog";
import { formatDuration as formatMs } from "./format";
import { Tag } from "./components/Tag/Tag";
import { TypeStats } from "./pages/Evaluation/components/TypeStats/TypeStats";
import type { TypeStat } from "./pages/Evaluation/components/TypeStats/summarizeTypeStats";
import { TypeTag } from "./pages/Evaluation/components/TypeTag/TypeTag";
import { hueMap as typeHues } from "./utils/hues";
import type { Tone } from "./utils/tags";
import { SCORE_RULE, bandsText, formatPoints, questionScore } from "./score";

// Agent 检索评测的结果页（后端 app/evaluation/agent_retrieval.py）。
// Agent 每道题用新会话跑一遍，只看它最后拿到的资料里有没有计分项（最后命中），口径和固定流程的「交给模型的资料命中率」一致
// （两边都算父块扩展拼进来的相邻分片，Agent 另外加上读前后文读到的）；
// 答案照样生成，但这一步不评分。和固定流程一起跑时，逐题对比两边是否命中，点开看两边的检索日志。

const COMPARE_LABELS: Record<EvalCompareKey, string> = {
  agent_only: "只有 Agent 命中",
  fixed_only: "只有固定流程命中",
  neither: "都没命中",
  both: "都命中",
};

const COMPARE_HINTS: Record<EvalCompareKey, string> = {
  agent_only: "Agent 找到，固定流程没有",
  fixed_only: "固定流程找到，Agent 没有：重点看",
  neither: "两边都没拿全",
  both: "两边都拿全了",
};

function Card({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note?: string;
}) {
  return (
    <div className="ev-card">
      <span className="ev-card-label">{label}</span>
      <strong className="ev-card-value">{value}</strong>
      {note && (
        <div className="ev-card-explanation">
          <span>{note}</span>
        </div>
      )}
    </div>
  );
}

// 两边都跑时，能回答的题按两边是否命中分成四类，一行标签。
function CompareLine({ counts }: { counts: Record<EvalCompareKey, number> }) {
  const tones: Record<EvalCompareKey, Tone> = {
    agent_only: "info",
    fixed_only: "warning",
    neither: "danger",
    both: "success",
  };
  return (
    <div className="ag-compare-line">
      <span>逐题对比</span>
      {(Object.keys(COMPARE_LABELS) as EvalCompareKey[]).map((key) => (
        <Tag key={key} tone={tones[key]} title={COMPARE_HINTS[key]}>
          {COMPARE_LABELS[key]} {counts[key] ?? 0}
        </Tag>
      ))}
    </div>
  );
}

// 「对比」页签（固定流程和 Agent 一起跑时默认打开）：两边的核心指标左右并排，下面是逐题对比，点开看两边的检索日志。
export function ComparePanel({ run }: { run: EvalRun }) {
  const summary: EvalSummary = run.summary ?? {};
  return (
    <div className="ev-overview ag-eval">
      <p className="ev-muted-note">
        {summary.answerable_count ?? 0} 道能回答 ·{" "}
        {summary.unanswerable_count ?? 0}{" "}
        道无法回答，比的是最后交给模型的资料里有没有计分项。
      </p>
      <ModeCards
        questions={run.questions ?? []}
        config={run.config}
        params={run.params}
        hasFixed
        hasAgent
      />
      {run.comparison && <CompareLine counts={run.comparison} />}
      <div className="ev-section-title">
        按题目类型<small>得分和资料命中率</small>
      </div>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th>题型</th>
            <th className="num">题数</th>
            <th className="num">固定流程得分</th>
            <th className="num">Agent 得分</th>
            <th className="num">固定流程命中率</th>
            <th className="num">Agent 命中率</th>
            <th className="num">固定流程资料</th>
            <th className="num">Agent 资料</th>
            <th className="num">Agent 平均检索次数</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(run.by_type ?? {}).map(([type, row]) => (
            <tr key={type}>
              <td>{type}</td>
              <td className="num">{row.count ?? row.agent_count ?? "—"}</td>
              <td className="num">{formatPoints(row.score)}</td>
              <td className="num">{formatPoints(row.agent_score)}</td>
              <td className="num">
                {percent(row.recall_given ?? row.recall_final)}
              </td>
              <td className="num">{percent(row.agent_recall)}</td>
              <td className="num">
                {row.material_avg_count === undefined ||
                row.material_avg_count === null
                  ? "—"
                  : `${number(row.material_avg_count)} 段 · 约 ${Math.round(row.material_avg_tokens ?? 0).toLocaleString()} token`}
              </td>
              <td className="num">
                {row.agent_material_avg_count === undefined ||
                row.agent_material_avg_count === null
                  ? "—"
                  : `${number(row.agent_material_avg_count)} 段 · 约 ${Math.round(row.agent_material_avg_tokens ?? 0).toLocaleString()} token`}
              </td>
              <td className="num">{number(row.agent_avg_searches)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className="ev-section-title">
        逐题<small>点开看两边的检索日志</small>
      </div>
      <AgentQuestionList run={run} hasFixed />
    </div>
  );
}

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
        <Card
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
        <Card
          label="资料命中率"
          value={percent(summary.agent_recall)}
          note={
            agentQuestions.length
              ? `共 ${evidenceTotal} 个计分项，Agent 找到的资料里有 ${evidenceFound} 条`
              : "Agent 找到资料，包含题目的计分项的比例"
          }
        />
        <Card
          label="检索命中率"
          value={hasVia ? percent(summary.agent_direct_recall) : "—"}
          note={
            hasVia
              ? `共 ${evidenceTotal} 个计分项，有 ${viaCount("direct")} 条是检索本身命中的（不算扩展和读前后文）`
              : "这次评测没记录（加扩展命中统计之前跑的），重跑后才有"
          }
        />
        <Card
          label="扩展命中率"
          value={percent(summary.agent_ext_hit_rate)}
          note={
            hasVia
              ? `拿到的 ${evidenceFound} 个计分项里，有 ${viaCount("extension")} 条在扩展的分片里${viaCount("context") ? `，${viaCount("context")} 条靠读前后文` : ""}`
              : "拿到的计分项里，只在父块扩展拼进来的分片里的比例"
          }
        />
        <Card
          label="误杀率"
          value={percent(summary.agent_false_reject_rate)}
          note={
            agentQuestions.length
              ? `${answerable.length} 道有答案的题，有 ${rejected} 道一段资料都没拿到`
              : "有答案却没拿到资料"
          }
        />
        <Card
          label="漏放率"
          value={percent(summary.agent_false_accept_rate)}
          note={
            agentQuestions.length
              ? `${unanswerable.length} 道没答案的题，有 ${accepted} 道还拿到了资料`
              : "没答案却拿到资料"
          }
        />
        {summary.agent_failed ? (
          <Card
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
        <Card
          label="检索次数"
          value={number(summary.agent_avg_searches)}
          note={`其中空检索 ${number(summary.agent_avg_empty_searches)} 次`}
        />
        <Card
          label="无新增检索"
          value={number(summary.agent_avg_wasted_searches)}
          note={`一个新分块都没拿到的检索，占全部检索 ${percent(summary.agent_wasted_rate)}（越低越好）`}
        />
        <Card label="读前后文" value={number(summary.agent_avg_reads)} />
        <Card
          label="工具调用"
          value={number(summary.agent_avg_tool_calls)}
          note={`重复调用被拦下 ${summary.agent_duplicates ?? 0} 次`}
        />
        <Card
          label="模型轮数"
          value={number(summary.agent_avg_rounds)}
          note={`强制回答 ${summary.agent_forced ?? 0} 题 · 引用重写 ${summary.agent_citation_retried ?? 0} 题`}
        />
      </div>
      <div className="ev-section-title">
        成本<small>每题平均</small>
      </div>
      <div className="ev-cards">
        <Card
          label="输入 token"
          value={number(summary.agent_avg_prompt_tokens, 0)}
          note={`缓存命中 ${percent(summary.agent_cache_hit_rate)}`}
        />
        <Card
          label="输出 token"
          value={number(summary.agent_avg_completion_tokens, 0)}
        />
        <Card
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

function AgentQuestionList({
  run,
  hasFixed,
}: {
  run: EvalRun;
  hasFixed: boolean;
}) {
  const questions = run.questions ?? [];
  const [typeFilter, setTypeFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  // 每道题各自展开 / 收起，可以同时展开好几道对照着看。
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const types: string[] = [];
  for (const question of questions)
    if (!types.includes(question.type)) types.push(question.type);
  const hues = typeHues(types);
  const resultOptions: [string, string][] = hasFixed
    ? [
        ["all", "全部"],
        ["agent_only", COMPARE_LABELS.agent_only],
        ["fixed_only", COMPARE_LABELS.fixed_only],
        ["neither", COMPARE_LABELS.neither],
        ["both", COMPARE_LABELS.both],
        ["unanswerable", "无法回答的题"],
      ]
    : [
        ["all", "全部"],
        ["problem", "只看有问题"],
        ["good", "只看通过"],
      ];
  const visible = questions.filter((question) => {
    if (typeFilter !== "all" && question.type !== typeFilter) return false;
    if (resultFilter === "all") return true;
    if (resultFilter === "unanswerable") return !question.answerable;
    if (resultFilter === "problem")
      return agentVerdict(question).key !== "good";
    if (resultFilter === "good") return agentVerdict(question).key === "good";
    return question.compare === resultFilter;
  });
  const layout = hasFixed ? "" : "is-agent-only";
  // 表头吸顶后加阴影：在表头前放一个 1px 的标记，标记滚到表头上方，说明表头已经贴在顶部了。
  // 页面的滚动可能发生在某个内层容器里，所以在捕获阶段监听所有滚动。
  const sentinel = useRef<HTMLDivElement>(null);
  const header = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    function check() {
      if (!sentinel.current || !header.current) return;
      setStuck(
        sentinel.current.getBoundingClientRect().top <
          header.current.getBoundingClientRect().top - 1,
      );
    }
    check();
    document.addEventListener("scroll", check, true);
    window.addEventListener("resize", check);
    return () => {
      document.removeEventListener("scroll", check, true);
      window.removeEventListener("resize", check);
    };
  }, []);
  return (
    <div>
      <div className="ev-filters">
        <Chips
          value={typeFilter}
          options={[
            ["all", "全部题型"],
            ...types.map((type): [string, string] => [type, type]),
          ]}
          onChange={setTypeFilter}
        />
        <Chips
          value={resultFilter}
          options={resultOptions}
          onChange={setResultFilter}
        />
        <span className="ev-filter-count">
          {visible.length} / {questions.length} 题
        </span>
      </div>
      {/* 表头固定在顶部：题目多、展开详情后往下翻，仍然知道每一列是什么。 */}
      <div ref={sentinel} className="ag-sticky-sentinel" aria-hidden="true" />
      <div
        ref={header}
        className={`ag-q-columns ${layout} ${stuck ? "is-stuck" : ""}`}
        aria-hidden="true"
      >
        <span>编号</span>
        <span>问题</span>
        {hasFixed && (
          <>
            <span>固定流程</span>
            <span>固定流程耗时</span>
          </>
        )}
        <span>Agent</span>
        <span>Agent 检索次数</span>
        <span>Agent 检索耗时</span>
        <span />
      </div>
      <div className="ev-question-list">
        {visible.map((question) => {
          const open = expanded.has(question.id);
          const agent = question.agent;
          return (
            <article
              className={`ev-question ${open ? "is-open" : ""}`}
              key={question.id}
            >
              <button
                className={`ag-q-head ${layout}`}
                aria-expanded={open}
                onClick={() =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (open) next.delete(question.id);
                    else next.add(question.id);
                    return next;
                  })
                }
              >
                <span className="ev-qid" title={question.id}>
                  {question.seq ?? question.id}
                </span>
                <span className="ev-question-text">
                  {question.question}
                  <small>
                    <TypeTag type={question.type} hues={hues} />
                    {question.evidence_count > 1
                      ? ` ${question.evidence_count} 个计分项`
                      : ""}
                    {question.compare
                      ? ` · ${COMPARE_LABELS[question.compare]}`
                      : ""}
                    {question.note ? ` · ${question.note}` : ""}
                  </small>
                </span>
                {hasFixed && (
                  <>
                    <Verdict verdict={fixedVerdict(question)} />
                    <span className="ag-num">
                      {formatMs(
                        question.flow_latency_ms ?? question.latency_ms,
                      )}
                    </span>
                  </>
                )}
                <span className="ag-verdict-cell">
                  <Verdict verdict={agentVerdict(question)} />
                </span>
                <span className="ag-num ag-search-cell">
                  {agent ? `${agent.searches} 次` : "—"}
                </span>
                <span className="ag-num">
                  {agent ? formatMs(agent.search_ms ?? agent.latency_ms) : "—"}
                </span>
                <span className="collapse-icon">{open ? "−" : "＋"}</span>
              </button>
              {open && (
                <QuestionDetail
                  question={question}
                  hasFixed={hasFixed}
                  params={fixedParams(run.config)}
                  config={run.config}
                />
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export function Chips({
  value,
  options,
  onChange,
}: {
  value: string;
  options: [string, string][];
  onChange: (value: string) => void;
}) {
  return (
    <div className="ev-chips" role="group">
      {options.map(([key, label]) => (
        <button
          key={key}
          className={value === key ? "active" : ""}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// Agent 某次调用的某个结果是不是靠父块扩展才含这个计分项：结果检索命中的分片不在计分项所在分片里。
function QuestionDetail({
  question,
  hasFixed,
  params,
  config,
}: {
  question: EvalQuestion;
  hasFixed: boolean;
  params: string[];
  config: EvalRun["config"];
}) {
  const agent = question.agent;
  // 所有报告使用同一计分项组件；历史字段在接口层统一。
  const texts = (agent?.evidence ?? []).length
    ? agent!.evidence
    : question.evidence;
  return (
    <div className="ev-question-body">
      {agent?.error && (
        <AgentError title="Agent 运行失败" message={agent.error} />
      )}
      {question.answerable ? (
        <ScoringItems items={texts} />
      ) : (
        <p className="ev-muted-note">没有答案的题，拿到的资料越少越好。</p>
      )}

      <div className={`ag-columns ${hasFixed ? "" : "is-single"}`}>
        {hasFixed && (
          <FixedLog question={question} params={params} config={config} />
        )}
        {agent && (
          <AgentLog
            question={question}
            graphEnabled={config.methods?.includes("graph")}
          />
        )}
      </div>
    </div>
  );
}

// 和上次比：上次没通过、这次通过算新通过，反过来算新失败；上次没跑过这个模式就不标。
// 按类型统计：从逐题结果现算（通过数、计分项命中条数、得分），旧记录后端没存计分项命中和得分也能显示。
function specialTypeStats(
  questions: EvalSpecialQuestion[],
  hasFixed: boolean,
  hasAgent: boolean,
): TypeStat[] | null {
  const groups = new Map<
    string,
    TypeStat & {
      fixedDirectKnown: boolean;
      agentDirectKnown: boolean;
      fixedScores: number[];
      agentScores: number[];
      fixedMaterials: EvalMaterial[];
      agentMaterials: EvalMaterial[];
    }
  >();
  for (const question of questions) {
    if (!question.type) continue;
    const group = groups.get(question.type) ?? {
      type: question.type,
      count: 0,
      passed: 0,
      fixedDirectKnown: true,
      agentDirectKnown: true,
      fixedScores: [],
      agentScores: [],
      fixedMaterials: [],
      agentMaterials: [],
    };
    if (hasFixed && question.material)
      group.fixedMaterials.push(question.material);
    else if (hasFixed && question.cleared)
      group.fixedMaterials.push({ count: 0, chars: 0, tokens: 0 });
    else if (hasFixed && question.sources)
      group.fixedMaterials.push({
        count: question.sources.length,
        chars: 0,
        tokens: question.sources.reduce(
          (sum, source) => sum + textTokens(source.text ?? ""),
          0,
        ),
      });
    if (hasAgent && question.agent?.material)
      group.agentMaterials.push(question.agent.material);
    groups.set(question.type, group);
    const total =
      question.evidence_count ??
      question.fixed_evidence?.length ??
      question.agent?.evidence.length ??
      0;
    group.count += 1;
    group.passed += question.passed ? 1 : 0;
    group.evidence_total = (group.evidence_total ?? 0) + total;
    if (hasFixed) {
      const hits = question.cleared
        ? 0
        : question.fixed_evidence?.length
          ? question.fixed_evidence.filter((item) => item.given).length
          : (question.given_hits ?? 0);
      group.fixed_passed =
        (group.fixed_passed ?? 0) + (question.fixed_passed ? 1 : 0);
      group.fixed_hits = (group.fixed_hits ?? 0) + hits;
      const found = (question.fixed_evidence ?? []).filter(
        (item) => item.given,
      );
      if (
        hits > 0 &&
        (found.length !== hits || found.some((item) => !item.via))
      )
        group.fixedDirectKnown = false;
      group.fixed_direct =
        (group.fixed_direct ?? 0) +
        (question.cleared
          ? 0
          : found.filter((item) => item.via === "direct").length);
      group.fixed_extension =
        (group.fixed_extension ?? 0) +
        (question.cleared
          ? 0
          : found.filter((item) => item.via === "extension").length);
      const score = questionScore(true, hits, total);
      if (score !== null) group.fixedScores.push(score);
    }
    if (hasAgent && question.agent) {
      const hits = question.agent.evidence.filter((item) => item.found).length;
      group.agent_passed =
        (group.agent_passed ?? 0) + (question.agent_passed ? 1 : 0);
      group.agent_hits = (group.agent_hits ?? 0) + hits;
      const found = question.agent.evidence.filter((item) => item.found);
      if (found.some((item) => !item.via)) group.agentDirectKnown = false;
      group.agent_direct =
        (group.agent_direct ?? 0) +
        found.filter((item) => item.via === "direct").length;
      group.agent_extension =
        (group.agent_extension ?? 0) +
        found.filter((item) => item.via === "extension").length;
      const score = questionScore(
        true,
        hits,
        question.agent.evidence.length || total,
      );
      if (score !== null) group.agentScores.push(score);
    }
  }
  const average = (values: number[]) =>
    values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : undefined;
  const stats = [...groups.values()].map(
    ({
      fixedDirectKnown,
      agentDirectKnown,
      fixedScores,
      agentScores,
      fixedMaterials,
      agentMaterials,
      ...group
    }) => ({
      ...group,
      fixed_direct: fixedDirectKnown ? group.fixed_direct : undefined,
      fixed_extension: fixedDirectKnown ? group.fixed_extension : undefined,
      agent_direct: agentDirectKnown ? group.agent_direct : undefined,
      agent_extension: agentDirectKnown ? group.agent_extension : undefined,
      fixed_score: average(fixedScores),
      agent_score: average(agentScores),
      fixed_material_count: average(fixedMaterials.map((item) => item.count)),
      fixed_material_tokens: average(fixedMaterials.map((item) => item.tokens)),
      agent_material_count: average(agentMaterials.map((item) => item.count)),
      agent_material_tokens: average(agentMaterials.map((item) => item.tokens)),
    }),
  );
  return stats.length ? stats : null;
}

// 检索方式的专项勾了 Agent 时的结果：两边的通过数（和上次比）、对比分类，下面是逐题对比列表。
export function SpecialAgentResults({
  section,
}: {
  section: EvalSpecialSection;
}) {
  const modes = section.modes ?? ["fixed"];
  const hasFixed = modes.includes("fixed");
  const questions = section.questions.map((question, index) =>
    fromSpecial(question, hasFixed, index + 1),
  );
  const counts = {
    both: 0,
    fixed_only: 0,
    agent_only: 0,
    neither: 0,
  } as Record<EvalCompareKey, number>;
  for (const question of section.questions)
    if (question.compare) counts[question.compare] += 1;
  const run = {
    questions,
    config: {
      ...section.run_config,
      split: null,
      suites: [],
      modes,
      search_label: section.search_mode_label,
    },
  } as unknown as EvalRun;
  const typeStats = specialTypeStats(
    section.questions,
    hasFixed,
    modes.includes("agent"),
  );
  return (
    <div className="ev-overview ag-eval ag-special">
      {hasFixed && section.search_mode && section.search_mode !== "hybrid" && (
        <p className="ev-settings-diff">
          这个专项设置了「{section.search_mode_label}」，和 Agent
          比不公平，请用混合检索。
        </p>
      )}
      <ModeCards
        questions={questions}
        config={
          {
            ...section.run_config,
            agent: section.agent ?? section.run_config?.agent,
            search_label: section.search_mode_label,
          } as EvalConfig
        }
        hasFixed={hasFixed}
        hasAgent={modes.includes("agent")}
      />
      {hasFixed && <CompareLine counts={counts} />}
      {typeStats && (
        <>
          <div className="ev-section-title">
            按类型<small>哪类题 Agent 更强、哪类固定流程就够了</small>
          </div>
          <TypeStats
            stats={typeStats}
            hues={typeHues(section.questions.map((question) => question.type))}
            both={hasFixed}
          />
        </>
      )}
      <AgentQuestionList run={run} hasFixed={hasFixed} />
    </div>
  );
}
