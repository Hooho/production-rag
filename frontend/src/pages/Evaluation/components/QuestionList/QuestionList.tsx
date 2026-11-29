import { useState, type ComponentType } from "react";
import type { EvalRun } from "../../../../types/api/evalRuns";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import { questionVerdict } from "../../utils/questionVerdict";
import { FilterChips } from "../FilterChips/FilterChips";
import { QuestionResult } from "../QuestionResult/QuestionResult";

// 逐题明细：命中情况、计分项名次、丢失阶段；无法回答题展开后直接查看被漏放的 chunk。
export function QuestionList({
  run,
  Diagnostics,
}: {
  run: EvalRun;
  Diagnostics: ComponentType<{ data: RetrievalDiagnosticsData }>;
}) {
  const questions = run.questions ?? [];
  const [typeFilter, setTypeFilter] = useState("all");
  const [verdictFilter, setVerdictFilter] = useState("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  // 每个漏放来源默认只展示三行正文，展开状态按 chunk 独立保存，便于逐条核对内容。
  const [expandedLeaks, setExpandedLeaks] = useState<Record<string, boolean>>(
    {},
  );
  const types: string[] = [];
  for (const question of questions)
    if (!types.includes(question.type)) types.push(question.type);
  const visible = questions.filter((question) => {
    if (typeFilter !== "all" && question.type !== typeFilter) return false;
    const verdict = questionVerdict(question);
    if (verdictFilter === "problem" && verdict.key === "good") return false;
    if (verdictFilter === "good" && verdict.key !== "good") return false;
    return true;
  });
  const topLimit = run.config.return_limit ?? 6;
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
          value={verdictFilter}
          options={[
            ["all", "全部结果"],
            ["problem", "只看有问题"],
            ["good", "只看通过"],
          ]}
          onChange={setVerdictFilter}
        />
        <span className="ev-filter-count">
          {visible.length} / {questions.length} 题
        </span>
      </div>
      <div className="ev-question-columns" aria-hidden="true">
        <span>编号</span>
        <span>问题</span>
        <span>检索结果</span>
        <span>计分项位置（RRF / 重排 / 来源）</span>
        <span>丢失阶段</span>
        <span />
      </div>
      <div className="ev-question-list">
        {" "}
        {visible.map((question) => (
          <QuestionResult
            key={question.id}
            question={question}
            run={run}
            topLimit={topLimit}
            open={expanded === question.id}
            onToggle={() =>
              setExpanded(expanded === question.id ? null : question.id)
            }
            expandedLeaks={expandedLeaks}
            setExpandedLeaks={setExpandedLeaks}
            Diagnostics={Diagnostics}
          />
        ))}
      </div>
    </div>
  );
}
