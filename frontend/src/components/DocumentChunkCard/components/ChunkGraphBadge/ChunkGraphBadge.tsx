import type { ChunkGraph } from "../../../../types/api/graphChunkTypes";
import { Tag } from "../../../Tag/Tag";

export function ChunkGraphBadge({ graph }: { graph: ChunkGraph }) {
  if (graph.status === "failed")
    return (
      <Tag size="sm" plain className="is-after" tone="danger">
        图谱：抽取失败
      </Tag>
    );
  if (graph.empty)
    return (
      <Tag size="sm" plain className="is-after" tone="neutral">
        图谱：没抽出实体
      </Tag>
    );
  return (
    <Tag size="sm" plain className="is-after" tone="info">
      图谱：{graph.mentions.length} 个名字 · {graph.relations.length} 条关系
    </Tag>
  );
}
