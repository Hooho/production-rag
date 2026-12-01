import type {
  GraphRetrievalRelation,
  GraphRetrievalTable,
} from "../../../../types/api/graphRetrievalTypes";
import { buildHaystack } from "../../../../utils/searchText";
import { type NameMatch, type Dim, type RelationRow } from "./traceTypes";

export const MATCH_LABELS = {
  exact: "字面相同",
  contains: "字面包含",
  vector: "向量",
};
// 结果这一维：留下的算一类，去掉的按原因分开（原因里带具体数字，但同一次检索里是稳定的）。

export const resultLabel = (item: { kept: boolean; reason?: string | null }) =>
  item.kept ? "留下" : item.reason || "去掉";

export const NAME_DIMS: Dim<NameMatch>[] = [
  { key: "keyword", label: "按关键词", value: (item) => item.keyword },
  {
    key: "match",
    label: "按匹配方式",
    value: (item) => MATCH_LABELS[item.match ?? "vector"],
  },
  {
    key: "entity",
    label: "按实体",
    value: (item) => item.entity_name ?? "—",
  },
  {
    key: "result",
    label: "按结果",
    value: resultLabel,
  },
];

export const ENTITY_RELATION_DIMS: Dim<RelationRow>[] = [
  {
    key: "entity",
    label: "按实体",
    value: (item) => item.entity_name ?? "—",
  },
  {
    key: "category",
    label: "按关系类型",
    value: (item) => item.category,
    hue: true,
  },
  {
    key: "result",
    label: "按结果",
    value: resultLabel,
  },
];

export const RELATION_MATCH_DIMS: Dim<RelationRow>[] = [
  { key: "keyword", label: "按关键词", value: (item) => item.keyword ?? "—" },
  {
    key: "category",
    label: "按关系类型",
    value: (item) => item.category,
    hue: true,
  },
  {
    key: "result",
    label: "按结果",
    value: resultLabel,
  },
];

// 搜索只看这一行看得见的文字：把每个单元格的内容拼起来，任何一处命中就显示这一行。
export function nameHaystack(match: NameMatch) {
  return buildHaystack([
    match.keyword,
    match.name,
    match.entity_name,
    match.entity_type,
    match.vector_text,
    match.title,
    match.version_number ? `图 v${match.version_number}` : "",
    MATCH_LABELS[match.match ?? "vector"],
    match.score,
    match.gap,
    match.kept ? "留下" : match.reason || "去掉",
  ]);
}

export function relationHaystack(row: RelationRow, first: string) {
  return buildHaystack([
    first,
    row.source,
    row.source_entity,
    row.source_type,
    row.target,
    row.target_entity,
    row.target_type,
    row.category,
    row.description,
    row.evidence,
    row.title,
    row.version_number ? `图 v${row.version_number}` : "",
    row.kept ? "留下" : row.reason || "去掉",
    row.score,
    row.vector_score,
    row.keyword_score,
    row.fusion_score,
    row.rerank_score,
    row.vector_rank,
    row.keyword_rank,
    row.fusion_rank,
    row.rerank_rank,
  ]);
}

export function chunkHaystack(
  row: GraphRetrievalTable,
  relations: Map<string, GraphRetrievalRelation>,
) {
  const linked = row.relation_ids
    .map((id) => relations.get(id))
    .filter((item): item is GraphRetrievalRelation => !!item);
  return buildHaystack([
    row.title,
    row.heading,
    row.text,
    row.chunk_id,
    row.relation_ids.join(" "),
    row.rank,
    row.score,
    row.version,
    row.reason,
    // 「来自哪些关系」这一列里看得见的名字和关系类型，也算这一行的内容。
    ...linked.flatMap((item) => [
      item.source,
      item.target,
      item.category,
      item.description,
      item.evidence,
    ]),
  ]);
}
