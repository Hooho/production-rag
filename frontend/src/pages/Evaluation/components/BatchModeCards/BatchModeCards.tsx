import { Fragment, useState } from "react";
import { EvidenceFilterSummary } from "../EvidenceFilterSummary/EvidenceFilterSummary";
import { Tag } from "../../../../components/Tag/Tag";
import { SCORE_RULE } from "../../utils/score";
import {
  batchColumnColor,
  type BatchColumn,
} from "../../utils/evaluationBatchColumns";
import { ModeDetailToggle } from "../ModeDetailToggle/ModeDetailToggle";
import { percent } from "../../utils/evaluationNumbers";
import type { ModeRow } from "../../utils/modeSummary/types";
import { modeRows } from "../../utils/modeSummary/modeRows";
import { CustomTag } from "../CustomTag/CustomTag";

// 「得分」「通过」「计分项命中」这类数字越大越好：取格子里开头的数字比，几列不一样时最大的那列标 ✓。
const BEST_LABELS = ["得分", "通过", "计分项命中", "检索命中"];

function leadingNumber(text: string) {
  const match = text.match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

// 汇总卡片：和单次报告的「固定流程 / Agent」卡片一样，一列一张。
export function BatchModeCards({ columns }: { columns: BatchColumn[] }) {
  const [detailOpen, setDetailOpen] = useState(false);
  // 每份配置一套浅色，和下面「按类型」的表对应（同一份配置同一套颜色）。
  const colorOf = batchColumnColor(columns);
  const cards = columns.map((column) => {
    const questions = [...column.questions.values()];
    const rows = modeRows(
      questions,
      column.config,
      column.mode === "fixed",
      column.mode === "agent",
      column.params,
    );
    if (column.kind === "generation") {
      const generationRows: ModeRow[] = (
        [
          ["correctness", "答案正确性"],
          ["faithfulness", "忠实度"],
          ["citation_validity", "引用有效性"],
          ["refusal_accuracy", "拒答正确率"],
        ] as const
      ).map(([key, label]) => ({
        label,
        group: "result",
        [column.mode]: {
          value: percent(column.summary?.[key]),
          note: "按生成评测规则统计",
        },
      }));
      rows.unshift(...generationRows);
    }
    return { column, questions, rows };
  });
  const best = new Map<string, number>();
  for (const label of BEST_LABELS) {
    const values = cards
      .map(
        ({ column, rows }) =>
          rows.find((row) => row.label === label)?.[column.mode]?.value,
      )
      .map((value) => (value ? leadingNumber(value) : null))
      .filter((value): value is number => value !== null);
    if (new Set(values).size > 1) best.set(label, Math.max(...values));
  }
  return (
    <>
      <p className="ev-muted-note">
        得分：{SCORE_RULE}；无法回答的题拿到资料扣
        20。每列是一组配置的一个模式。
      </p>
      <div className="ag-batch-scroll">
        <div
          className={`ag-mode-cards ag-batch-cards batch-config-colors${detailOpen ? "" : " is-collapsed"}`}
          style={{
            gridTemplateColumns: `repeat(${cards.length}, minmax(300px, 1fr))`,
          }}
        >
          {cards.map(({ column, questions, rows }) => (
            <section
              className={`ag-mode-card ${colorOf(column)}`}
              key={column.key}
            >
              <h4>{column.title}</h4>
              {rows.map((row, index) => {
                const cell = row[column.mode];
                if (!cell) return null;
                const isBest =
                  best.has(row.label) &&
                  leadingNumber(cell.value) === best.get(row.label);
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
                        {isBest && (
                          <Tag tone="success" size="sm">
                            {row.label === "得分" ? "✓ 最高" : "✓ 最多"}
                          </Tag>
                        )}
                        {cell.note && <small>{cell.note}</small>}
                      </span>
                    </div>
                    {row.label === "扩展命中" && (
                      <EvidenceFilterSummary
                        questions={questions}
                        mode={column.mode}
                      />
                    )}
                  </Fragment>
                );
              })}
            </section>
          ))}
        </div>
      </div>
      <ModeDetailToggle open={detailOpen} onToggle={setDetailOpen} />
    </>
  );
}
