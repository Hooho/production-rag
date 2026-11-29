import Table from "../../../../components/Table/Table";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { formatPercent } from "../../utils/evalMetrics";
import { formatScore } from "../../utils/evalMetrics";

// 多轮对话评测结果（旧记录）：每组对话记忆参数一行，看最后一问答对了多少、有没有触发压缩、输入多长；展开看每段对话。
export function MemoryResults({ run }: { run: EvalRun }) {
  const variants = run.memory ?? [];
  return (
    <div className="ev-memory">
      <p className="ev-muted-note">
        共 {run.config.dataset_size ?? "—"}{" "}
        段对话，最后一问要用到开头的内容。正确性：1 一致，0.5 部分，0 错误。
      </p>
      <Table
        containerProps={{ className: "diag-table-wrap" }}
        className="diag-table ev-table"
      >
        <thead>
          <tr>
            <th>参数</th>
            <th className="num">最后一问正确性</th>
            <th className="num">忠实度</th>
            <th className="num">触发了压缩</th>
            <th className="num">最后一问平均输入</th>
          </tr>
        </thead>
        <tbody>
          {variants.map((variant, index) => (
            <tr key={variant.name} className={index === 0 ? "is-current" : ""}>
              <td>{variant.label}</td>
              <td className="num">
                {formatScore(variant.summary.correctness, 2)}
              </td>
              <td className="num">
                {formatScore(variant.summary.faithfulness, 2)}
              </td>
              <td className="num">
                {formatPercent(variant.summary.summarized_rate)}
              </td>
              <td className="num">
                {variant.summary.input_tokens_avg !== null
                  ? `${Math.round(variant.summary.input_tokens_avg)} Token`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {variants.map((variant) => (
        <details key={variant.name} className="ev-table-view">
          <summary>{variant.label}：逐段对话</summary>
          <ul className="ev-memory-dialogues">
            {variant.dialogues.map((dialogue) => (
              <li key={dialogue.id}>
                <div>
                  <strong>{dialogue.question}</strong>
                  <span className="ev-muted-note">
                    （第 {dialogue.turns} 轮 ·{" "}
                    {dialogue.summarized ? "触发了压缩" : "没有压缩"} · 正确性{" "}
                    {formatScore(dialogue.judgement.correctness ?? null, 1)}）
                  </span>
                </div>
                <div className="ev-memory-answer">{dialogue.answer}</div>
                {dialogue.judgement.correctness_reason && (
                  <div className="ev-muted-note">
                    评审：{dialogue.judgement.correctness_reason}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}
