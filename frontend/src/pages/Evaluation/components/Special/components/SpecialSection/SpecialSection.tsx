import { SpecialAgentResults } from "../../../SpecialAgentResults/SpecialAgentResults";
import type { EvalSpecialSection } from "../../../../../../types/api/evalSuiteResults";
import { Tag } from "../../../../../../components/Tag/Tag";
import { TypeStats } from "../../../TypeStats/TypeStats";
import { hueMap as typeHues } from "../../../../../../utils/hues";
import { formatTime } from "../../specialLabels";
import { SpecialQuestion } from "../SpecialQuestion/SpecialQuestion";

// 一个专项在一次评测里的结果：先看通过数和与上次相比的变化，没通过的排在前面；检索方式额外统计向量和关键词各找到几个计分项。
export function SpecialSection({ section }: { section: EvalSpecialSection }) {
  // 检索方式的专项勾了 Agent：换成两种模式的逐题对比（和调参评测的「对比」页同一个列表）。
  if (section.modes?.includes("agent"))
    return <SpecialAgentResults section={section} />;
  const questions = [...section.questions].sort(
    (a, b) => Number(a.passed) - Number(b.passed),
  );
  // 类型颜色按题目原来的顺序取，和题目列表里一致（上面排序只是把没通过的放前面）。
  const hues = typeHues(section.questions.map((question) => question.type));
  const fixed = section.questions.filter(
    (item) => item.passed && item.previous_passed === false,
  ).length;
  const regressed = section.questions.filter(
    (item) => !item.passed && item.previous_passed === true,
  ).length;
  return (
    <div className="rg-results">
      <div className="rg-summary">
        <span>
          <strong>
            {section.passed} / {section.count} 通过
          </strong>
          （
          {section.count
            ? Math.round((section.passed / section.count) * 100)
            : 0}
          %）
        </span>
        {section.search_mode_label && (
          <Tag size="sm" outline plain>
            {section.search_mode_label}
          </Tag>
        )}
        {section.evidence_total ? (
          <span>
            {section.evidence_total} 个计分项：
            {[
              section.search_mode !== "keyword"
                ? `向量找到 ${section.dense_found ?? 0}`
                : "",
              section.search_mode !== "dense"
                ? `关键词找到 ${section.keyword_found ?? 0}`
                : "",
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
        ) : null}
        {section.previous ? (
          <span title={formatTime(section.previous.created)}>
            上次 {section.previous.passed} / {section.previous.count} · 新通过{" "}
            {fixed} · 新失败{" "}
            <strong className={regressed ? "is-fail" : ""}>{regressed}</strong>
          </span>
        ) : (
          <span className="rg-muted">第一次跑</span>
        )}
      </div>
      {section.variants && (
        <ul className="sp-variants">
          {section.variants.map((variant, index) => (
            <li key={variant.name} className={index === 0 ? "is-current" : ""}>
              <strong>{variant.label}</strong>
              <span>
                {variant.passed} / {section.count} 通过
              </span>
              <span>
                触发压缩{" "}
                {variant.summarized_rate === null
                  ? "—"
                  : `${Math.round(variant.summarized_rate * 100)}%`}
              </span>
              <span>
                最后一问平均输入{" "}
                {variant.input_tokens_avg === null
                  ? "—"
                  : `${Math.round(variant.input_tokens_avg)} Token`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {section.by_type && (
        <TypeStats stats={section.by_type} hues={hues} both={false} />
      )}
      <ul className="rg-result-list">
        {questions.map((question) => (
          <SpecialQuestion
            key={question.id}
            question={question}
            hues={hues}
            method={section.method}
            searchMode={section.search_mode ?? "hybrid"}
          />
        ))}
      </ul>
    </div>
  );
}
