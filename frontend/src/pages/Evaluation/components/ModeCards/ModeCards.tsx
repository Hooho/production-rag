import { Fragment, useState } from "react";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type {
  EvalConfig,
  EvalParams,
} from "../../../../types/api/evalRunConfig";
import { Tag } from "../../../../components/Tag/Tag";
import { EvidenceFilterSummary } from "../EvidenceFilterSummary/EvidenceFilterSummary";
import { SCORE_RULE } from "../../utils/score";
import { ModeDetailToggle } from "../ModeDetailToggle/ModeDetailToggle";
import { CustomTag } from "../CustomTag/CustomTag";
import { modeRows } from "../../utils/modeSummary/modeRows";
import { fixedParams } from "../../utils/fixedRetrievalParams";

export function ModeCards({
  questions,
  config,
  params,
  hasFixed,
  hasAgent,
}: {
  questions: EvalQuestion[];
  config?: EvalConfig;
  params?: EvalParams;
  hasFixed: boolean;
  hasAgent: boolean;
}) {
  const rows = modeRows(questions, config, hasFixed, hasAgent, params);
  // 资料量、检索、耗时这些过程指标和模型配置默认收起，先看结果；两张卡片一起展开，行还能对齐。
  const [detailOpen, setDetailOpen] = useState(false);
  const card = (side: "fixed" | "agent", title: string) => (
    <section className="ag-mode-card">
      <h4>{title}</h4>
      {rows.map((row, index) => {
        const cell = row[side];
        if (!cell) return null;
        return (
          <Fragment key={row.label}>
            <div
              className={`ag-mode-row is-${row.group}${index > 0 && rows[index - 1].group !== row.group ? " is-break" : ""}${cell.disabled ? " is-disabled" : ""}`}
              title={cell.reason}
            >
              <span className="ag-mode-label">{row.label}</span>
              <span className="ag-mode-value">
                <b>{cell.value}</b>
                <CustomTag cell={cell} />
                {cell.best && (
                  <Tag tone="success" size="sm">
                    {row.label === "得分" ? "✓ 更高" : "✓ 更多"}
                  </Tag>
                )}
                {cell.note && <small>{cell.note}</small>}
              </span>
            </div>
            {row.label === "扩展命中" && (
              <EvidenceFilterSummary questions={questions} mode={side} />
            )}
          </Fragment>
        );
      })}
    </section>
  );
  return (
    <>
      <p className="ev-muted-note">
        得分：{SCORE_RULE}；无法回答的题拿到资料扣 20。
      </p>
      {config && (
        <p className="ev-muted-note">
          {hasFixed && hasAgent ? "两边共用的检索参数" : "检索参数"}：
          {fixedParams(config).join(" · ")}。
          {hasAgent
            ? "Agent 每次检索也走这一套，只是可以自己选检索方式、少取几段。"
            : ""}
        </p>
      )}
      <div
        className={`ag-mode-cards${hasFixed && hasAgent ? " is-two" : ""}${detailOpen ? "" : " is-collapsed"}`}
      >
        {hasFixed && card("fixed", "固定流程")}
        {hasAgent && card("agent", "Agent")}
      </div>
      <ModeDetailToggle open={detailOpen} onToggle={setDetailOpen} />
    </>
  );
}
