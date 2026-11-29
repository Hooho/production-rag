import { Tag } from "../../../../components/Tag/Tag";
import { HighlightedText } from "../../../../components/HighlightedText/HighlightedText";
import type { GraphReviewEntity } from "../../../../types/api/graphReviews";

type Entity = GraphReviewEntity;

// 原文里高亮这个实体的名字；others 是同组其他实体的名字（浅色），方便对比是不是同一个。
export function ReviewEvidenceList({
  entity,
  others = [],
}: {
  entity: Entity;
  others?: string[];
}) {
  return (
    <div className="gr-evidence">
      {entity.evidence.map((item, index) => (
        <section key={`${item.chunk_id}-${index}`}>
          <Tag mono size="sm" title={item.chunk_id}>
            分片 {item.chunk_id.split(":").at(-1)}
          </Tag>
          <HighlightedText
            text={item.text}
            groups={[
              { kind: "entity", texts: entity.names },
              { kind: "entity-weak", texts: others },
            ]}
          />
        </section>
      ))}
    </div>
  );
}
