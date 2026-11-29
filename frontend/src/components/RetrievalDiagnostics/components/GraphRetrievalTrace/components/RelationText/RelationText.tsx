import { EvalEvidenceAnnotation } from "../../../../../EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import type { GraphRetrievalRelation } from "../../../../../../types/api/graphRetrievalTypes";
import { SearchText } from "../../../../../SearchText/SearchText";
import { categoryStyle } from "../../formatTrace";

// 关系按三行显示：先是谁和谁之间有什么关系（起点 → 关系类型 → 终点），
// 再是这条关系自己的描述，最后是原文引用。实体名字可以点开看详情。
export function RelationText({
  relation,
  onEntity,
  query,
}: {
  relation: GraphRetrievalRelation;
  onEntity?: (entityId: string, documentId: string) => void;
  query?: string;
}) {
  const renamed = (name: string, entity: string | null) =>
    entity && entity !== name ? (
      <small className="grt-entity-of" title={`归到实体「${entity}」`}>
        （<SearchText text={entity} query={query ?? ""} />）
      </small>
    ) : null;
  const entityName = (text: string, entityId: string, entity: string | null) =>
    onEntity && entityId ? (
      <button
        type="button"
        className="link-button button-sm grt-entity-name"
        title={`看实体「${entity ?? text}」的详情`}
        onClick={() => onEntity(entityId, relation.document_id)}
      >
        <SearchText text={text} query={query ?? ""} />
      </button>
    ) : (
      <b>
        <SearchText text={text} query={query ?? ""} />
      </b>
    );
  return (
    <span className="grt-rel">
      <EvalEvidenceAnnotation
        chunkId={relation.chunk_id}
        relationEvidence={relation.evidence ?? null}
        relationId={relation.relation_id}
      />
      <span className="grt-rel-line">
        {entityName(
          relation.source,
          relation.source_entity_id,
          relation.source_entity,
        )}
        {renamed(relation.source, relation.source_entity)}
        <span className="grt-arrow">→</span>
        <small
          className="grt-category is-hue"
          style={categoryStyle(relation.category)}
        >
          <SearchText text={relation.category} query={query ?? ""} />
        </small>
        <span className="grt-arrow">→</span>
        {entityName(
          relation.target,
          relation.target_entity_id,
          relation.target_entity,
        )}
        {renamed(relation.target, relation.target_entity)}
      </span>
      {relation.description && (
        <small className="grt-rel-desc">
          <SearchText text={relation.description} query={query ?? ""} />
        </small>
      )}
      {relation.evidence && (
        <small className="grt-evidence" title="原文引用">
          「<SearchText text={relation.evidence} query={query ?? ""} />」
        </small>
      )}
    </span>
  );
}
