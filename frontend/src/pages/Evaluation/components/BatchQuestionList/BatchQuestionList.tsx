import { fixedParams } from "../../utils/fixedRetrievalParams";
import { useState } from "react";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { AgentError } from "../AgentError/AgentError";
import { ScoringItems } from "../ScoringItems/ScoringItems";
import { TypeTag } from "../TypeTag/TypeTag";
import { hueMap as typeHues } from "../../../../utils/hues";
import {
  type BatchColumn,
  columnQuestion,
} from "../../utils/evaluationBatchColumns";
import { agentVerdict, fixedVerdict } from "../../utils/evaluationVerdicts";
import { Verdict } from "../Verdict/Verdict";
import { FixedLog } from "../FixedLog/FixedLog";
import { AgentLog } from "../AgentLog/AgentLog";
import { FilterChips } from "../FilterChips/FilterChips";

// 逐题：和单次报告同一个列表，每列一个结论，展开后每列并排一份检索日志。
export function BatchQuestionList({
  columns,
  order,
}: {
  columns: BatchColumn[];
  order: string[];
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [resultFilter, setResultFilter] = useState("all");
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const first = (key: string) =>
    columns.map((column) => column.questions.get(key)).find(Boolean)!;
  const types: string[] = [];
  for (const key of order) {
    const type = first(key).type;
    if (!types.includes(type)) types.push(type);
  }
  const hues = typeHues(types);
  const verdictOf = (column: BatchColumn, key: string) => {
    const question = columnQuestion(column, key);
    if (!question) return null;
    if (column.kind === "generation") {
      const judgement = question.judgement;
      if (!judgement) return { key: "none", label: "尚未评分" };
      return {
        key:
          judgement.correctness === 1
            ? "good"
            : judgement.correctness > 0
              ? "warn"
              : "bad",
        label: `回答${judgement.correctness === 1 ? "正确" : judgement.correctness > 0 ? "部分正确" : "未通过"} · ${judgement.correctness * 100} 分`,
      };
    }
    return column.mode === "fixed"
      ? fixedVerdict(question)
      : agentVerdict(question);
  };
  const visible = order.filter((key) => {
    if (typeFilter !== "all" && first(key).type !== typeFilter) return false;
    const verdicts = columns.map((column) => verdictOf(column, key)?.label);
    if (resultFilter === "diff") return new Set(verdicts).size > 1;
    if (resultFilter === "problem")
      return columns.some((column) => {
        const verdict = verdictOf(column, key);
        return verdict && verdict.key !== "good";
      });
    return true;
  });
  const grid = {
    gridTemplateColumns: `56px minmax(240px, 2fr) repeat(${columns.length}, minmax(120px, 1fr)) 32px`,
  };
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
          options={[
            ["all", "全部"],
            ["diff", "各列结论不同"],
            ["problem", "有一列没拿全"],
          ]}
          onChange={setResultFilter}
        />
        <span className="ev-filter-count">
          {visible.length} / {order.length} 题
        </span>
      </div>
      <div className="ag-batch-scroll">
        <div className="ag-q-columns" style={grid} aria-hidden="true">
          <span>编号</span>
          <span>问题</span>
          {columns.map((column) => (
            <span key={column.key}>{column.title}</span>
          ))}
          <span />
        </div>
        <div className="ev-question-list">
          {visible.map((key, index) => {
            const open = expanded.has(key);
            const question = first(key);
            const texts = question.agent?.evidence?.length
              ? question.agent.evidence
              : question.evidence;
            return (
              <article
                className={`ev-question ${open ? "is-open" : ""}`}
                key={key}
              >
                <button
                  className="ag-q-head"
                  style={grid}
                  aria-expanded={open}
                  onClick={() =>
                    setExpanded((current) => {
                      const next = new Set(current);
                      if (open) next.delete(key);
                      else next.add(key);
                      return next;
                    })
                  }
                >
                  <span className="ev-qid" title={question.id}>
                    {question.seq ?? index + 1}
                  </span>
                  <span className="ev-question-text">
                    {question.question}
                    <small>
                      <TypeTag type={question.type} hues={hues} />
                      {question.evidence_count > 1
                        ? ` ${question.evidence_count} 个计分项`
                        : ""}
                    </small>
                  </span>
                  {columns.map((column) => {
                    const verdict = verdictOf(column, key);
                    return (
                      <span className="ag-verdict-cell" key={column.key}>
                        {verdict ? (
                          <Verdict verdict={verdict} />
                        ) : (
                          <span className="ev-muted-note">没跑</span>
                        )}
                      </span>
                    );
                  })}
                  <span className="collapse-icon">{open ? "−" : "＋"}</span>
                </button>
                {open && (
                  <div className="ev-question-body">
                    {question.prelude?.length ? (
                      <details>
                        <summary>
                          前置对话（{question.prelude.length} 轮）
                        </summary>
                        {question.prelude.map((turn, index) => (
                          <div key={index}>
                            <p>
                              <strong>问：</strong>
                              {turn.question}
                            </p>
                            <p>
                              <strong>答：</strong>
                              {turn.answer}
                            </p>
                          </div>
                        ))}
                      </details>
                    ) : null}
                    {question.answerable ? (
                      <ScoringItems items={texts} />
                    ) : (
                      <p className="ev-muted-note">
                        没有答案的题，拿到的资料越少越好。
                      </p>
                    )}
                    <div
                      className="ag-columns"
                      style={{
                        gridTemplateColumns: `repeat(${columns.length}, minmax(360px, 1fr))`,
                      }}
                    >
                      {columns.map((column) => {
                        const item = columnQuestion(column, key);
                        return (
                          <div className="ag-batch-column" key={column.key}>
                            <div className="ag-batch-column-title">
                              {column.title}
                            </div>
                            {!item ? (
                              <p className="ev-muted-note">这一列没跑这题。</p>
                            ) : column.mode === "fixed" ? (
                              <>
                                {column.kind === "generation" && (
                                  <section className="ag-evidence-card">
                                    <h4>生成回答</h4>
                                    <p style={{ whiteSpace: "pre-wrap" }}>
                                      {item.answer || "尚无回答"}
                                    </p>
                                    {item.reference_answer && (
                                      <details>
                                        <summary>参考答案</summary>
                                        <p>{item.reference_answer}</p>
                                      </details>
                                    )}
                                    {item.judgement && (
                                      <dl>
                                        {(
                                          [
                                            ["correctness", "答案正确性"],
                                            ["faithfulness", "忠实度"],
                                            ["citation", "引用有效性"],
                                          ] as const
                                        ).map(([key, label]) => (
                                          <div key={key}>
                                            <dt>
                                              {label}：
                                              {item.judgement![key] * 100}%
                                            </dt>
                                            <dd>
                                              {item.judgement![`${key}_reason`]}
                                            </dd>
                                          </div>
                                        ))}
                                      </dl>
                                    )}
                                  </section>
                                )}
                                <FixedLog
                                  question={item}
                                  params={
                                    column.config
                                      ? fixedParams(column.config)
                                      : []
                                  }
                                  config={
                                    (column.config ?? {}) as EvalRun["config"]
                                  }
                                />
                              </>
                            ) : (
                              <>
                                {item.agent?.error && (
                                  <AgentError
                                    title="Agent 运行失败"
                                    message={item.agent.error}
                                  />
                                )}
                                <AgentLog
                                  question={item}
                                  graphEnabled={column.config?.methods?.includes(
                                    "graph",
                                  )}
                                />
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
