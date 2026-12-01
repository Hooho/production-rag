import type {
  GraphRetrievalRelation,
  GraphRetrievalTable,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../types/api/graphRetrievalTypes";

export type ChunkInfo = Pick<
  GraphRetrievalTable,
  "chunk_id" | "title" | "text" | "heading" | "version"
>;

export type NameMatch = GraphTrace["name_matches"][number];
// hue：这个维度的值是关系类型，按 hues.ts 的 labelHue 上色，和图谱里的关系类型一个颜色。

export type Dim<T> = {
  key: string;
  label: string;
  value: (item: T) => string;
  hue?: boolean;
};

export type RelationRow = GraphRetrievalRelation &
  Partial<{
    entity_name: string | null;
    keyword: string;
    also_entity: boolean;
  }>;
