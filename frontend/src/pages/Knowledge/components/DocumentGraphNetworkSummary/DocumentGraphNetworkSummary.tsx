import type { GraphNetwork } from "../../../../types/api/graphBrowse";

export function DocumentGraphNetworkSummary({
  network,
}: {
  network: GraphNetwork;
}) {
  return (
    <p className="graph-note">
      显示 {network.nodes.length} / {network.total_entities} 个实体、
      {network.edges.length} 条边（
      {network.total_relations}{" "}
      条关系，同一对实体之间按分类分线，同分类关系合并计数）。
      {network.center_id
        ? "当前为中心实体的一跳关系及手动展开的邻居。"
        : `当前概览最多显示 ${network.limit} 个核心实体。`}
    </p>
  );
}
