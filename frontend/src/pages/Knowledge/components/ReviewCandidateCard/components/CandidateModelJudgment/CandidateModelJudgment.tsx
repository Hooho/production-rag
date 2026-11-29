import { Tag } from "../../../../../../components/Tag/Tag";
import type { GraphReviewEntity } from "../../../../../../types/api/graphReviews";
import type { ReviewStep } from "../../../../utils/graphReviewSteps";
import type { CandidateRow } from "../../../ReviewCandidateList/useReviewCandidateList";

type Entity = GraphReviewEntity;

function entityLabel(entity: Entity | undefined, fallback: string) {
  return entity ? entity.names.join(" / ") : fallback;
}

export function CandidateModelJudgment({
  row,
  step,
  entities,
  openText,
}: {
  row: CandidateRow;
  step: ReviewStep;
  entities: ReadonlyMap<string, Entity>;
  openText: (title: string, text: string) => void;
}) {
  const { candidate, judgment, verdict } = row;
  return (
    <div className="gr-layer">
      <span className="gr-layer-label">模型判断</span>
      {verdict === "running" && <p className="gr-small">等待模型判断…</p>}
      {judgment?.error && (
        <p className="field-error">{judgment.error}。此组不合并。</p>
      )}
      {judgment?.decision?.groups.map((group, index) => {
        const corrections = group.ids
          .map((key) => entities.get(key))
          .filter(
            (item): item is Entity =>
              !!item && !item.types.includes(group.type),
          );
        return (
          <div className="gr-proposal" key={index}>
            <span className="gr-proposal-line">
              {group.ids
                .map((key) => entityLabel(entities.get(key), key))
                .join(" + ")}
              <span className="gr-arrow">→</span>
              <strong>{group.name}</strong>
              <Tag size="sm" hue>
                {group.type}
              </Tag>
            </span>
            {corrections.length > 0 && (
              <span className="gr-small">
                类型纠正：
                {corrections
                  .map(
                    (item) =>
                      `${item.names[0]} ${item.types.join("、")} → ${group.type}`,
                  )
                  .join("；")}
              </span>
            )}
            <span className="gr-reason">理由：{group.reason}</span>
          </div>
        );
      })}
      {!!judgment?.decision?.ignored?.length && (
        <p className="gr-small">
          模型把{" "}
          {judgment.decision.ignored
            .map((key) => entityLabel(entities.get(key), key))
            .join("、")}{" "}
          单独列出，视为不合并。
        </p>
      )}
      {judgment?.decision?.separate_reason && (
        <p className="gr-reason">
          {verdict === "separate" ? "不合并的原因：" : "其余不合并的原因："}
          {judgment.decision.separate_reason}
        </p>
      )}
      {step === 2 && judgment && verdict !== "running" && (
        <div className="gr-card-foot">
          <span>
            {judgment.duration_ms ?? "—"} 毫秒 · Token{" "}
            {judgment.input_tokens ?? "—"} / {judgment.output_tokens ?? "—"}
          </span>
          {judgment.prompt && (
            <button
              type="button"
              className="link-button button-sm"
              onClick={() =>
                openText(
                  `#${candidate.id} 完整提示词`,
                  judgment
                    .prompt!.map((item) => `【${item.role}】\n${item.content}`)
                    .join("\n\n"),
                )
              }
            >
              提示词
            </button>
          )}
          {judgment.raw_output != null && (
            <button
              type="button"
              className="link-button button-sm"
              onClick={() =>
                openText(`#${candidate.id} 模型原始输出`, judgment.raw_output!)
              }
            >
              原始输出
            </button>
          )}
        </div>
      )}
    </div>
  );
}
