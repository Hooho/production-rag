import { useEffect, useRef, useState } from "react";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { formatDuration as formatMs } from "../../../../utils/format";
import { hueMap as typeHues } from "../../../../utils/hues";
import { COMPARE_LABELS } from "../../utils/agentComparisonLabels";
import { fixedParams } from "../../utils/fixedRetrievalParams";
import { agentVerdict, fixedVerdict } from "../../utils/evaluationVerdicts";
import { Verdict } from "../Verdict/Verdict";
import { TypeTag } from "../TypeTag/TypeTag";
import { FilterChips } from "../FilterChips/FilterChips";
import "../../../../components/EvalEvidenceAnnotation/EvalEvidenceAnnotation.css";
import "../../styles/retrieval/index.css";
import { AgentQuestionDetail } from "../AgentQuestionDetail/AgentQuestionDetail";

export function AgentQuestionList({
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
        <FilterChips
          value={typeFilter}
          options={[
            ["all", "全部题型"],
            ...types.map((type): [string, string] => [type, type]),
          ]}
          onChange={setTypeFilter}
        />
        <FilterChips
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
                <AgentQuestionDetail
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
