import type { ReactNode } from "react";
import { Tag } from "../../../../components/Tag/Tag";
import { InfoPopover } from "../../../../components/InfoPopover/InfoPopover";
import type { GraphReviewEntity } from "../../../../types/api/graphReviews";
import { ReviewEvidenceList } from "../ReviewEvidenceList/ReviewEvidenceList";

type Entity = GraphReviewEntity;

// 一个实体的卡片：名字、类型、描述、原文。各步骤和人工合并的浮窗共用。
// 有 onEvidence 时「原文」打开浮窗；没有时（已经在浮窗里）用跟随按钮的气泡显示。
export function ReviewEntityItem({
  entity,
  code,
  onEvidence,
  actions,
  note,
  muted = false,
}: {
  entity: Entity;
  code?: string;
  onEvidence?: (entity: Entity) => void;
  actions?: ReactNode;
  note?: ReactNode;
  // 置灰：例如搜索结果里已经在组内、不能再加的实体。
  muted?: boolean;
}) {
  const label = `原文 ${entity.evidence.length}`;
  return (
    <li className={muted ? "is-muted" : undefined}>
      <div className="gr-entity-name">
        {code && (
          <span
            className="gr-code"
            title="发给模型时的编号，模型的理由里会用它指代这个实体"
          >
            {code}
          </span>
        )}
        <strong>{entity.names.join(" / ")}</strong>
        {entity.types.map((type) => (
          <Tag key={type} size="sm" hue>
            {type}
          </Tag>
        ))}
        {/* 右侧工具区：「原文」和卡片操作放在一起靠右，气泡打开时也不会挤乱布局。 */}
        {(entity.evidence.length > 0 || actions) && (
          <span className="gr-entity-tools">
            {entity.evidence.length > 0 &&
              (onEvidence ? (
                <button
                  type="button"
                  className="link-button button-sm gr-source"
                  onClick={() => onEvidence(entity)}
                >
                  {label}
                </button>
              ) : (
                // 浮窗里不能再开浮窗（最多两层），原文用跟随按钮的气泡显示。
                <InfoPopover
                  title={`原文依据 · ${entity.names.join(" / ")}`}
                  content={() => <ReviewEvidenceList entity={entity} />}
                >
                  <button
                    type="button"
                    className="link-button button-sm gr-source"
                  >
                    {label}
                  </button>
                </InfoPopover>
              ))}
            {actions}
          </span>
        )}
      </div>
      {note}
      {entity.descriptions.length > 0 && (
        <p className="gr-desc" title={entity.descriptions.join("；")}>
          {entity.descriptions.join("；")}
        </p>
      )}
    </li>
  );
}
