import type { ElementDefinition } from "cytoscape";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../../../types/api/graphRetrievalTypes";
import { typeColor } from "../../../../../GraphView/GraphView";

export const ROUTE_COLORS = {
  entity: "#2563eb",
  relation: "#16a34a",
  both: "#7c3aed",
  dropped: "#cbd5e1",
};
const DROPPED_EDGES = 8;

// 图上的一个实体：② 找到的实体（关键词匹配上的）。
type MapEntity = {
  id: string;
  name: string;
  type: string | null;
  degree: number;
};

export function buildRetrievalMap(graph: GraphTrace) {
  const routes = new Map<
    string,
    {
      relation: GraphRetrievalRelation;
      entity: boolean;
      theme: boolean;
      reason?: string | null;
    }
  >();
  const add = (relation: GraphRetrievalRelation, kind: "entity" | "theme") => {
    const item = routes.get(relation.relation_id) ?? {
      relation,
      entity: false,
      theme: false,
      reason: relation.reason,
    };
    if (relation.kept) item[kind] = true;
    else if (!item.entity && !item.theme) item.reason = relation.reason;
    routes.set(relation.relation_id, item);
  };
  for (const row of graph.entity_relations) add(row, "entity");
  for (const row of graph.relation_matches) add(row, "theme");
  let droppedCount = 0;
  const kept = [...routes.values()].filter((item) => item.entity || item.theme);
  const dropped = [...routes.values()]
    .filter((item) => !item.entity && !item.theme)
    .filter(() => droppedCount++ < DROPPED_EDGES);
  const found = new Set(graph.entities.map((entity) => entity.entity_id));
  const nodes = new Map<string, ElementDefinition>();
  const node = (
    id: string,
    name: string | null,
    type: string | null,
    faded: boolean,
  ) => {
    if (nodes.has(id)) {
      if (!faded) nodes.get(id)!.data.faded = 0;
      return;
    }
    const color = typeColor(type ?? "其他");
    nodes.set(id, {
      group: "nodes",
      data: {
        id,
        label: name ?? id,
        fill: color.fill,
        stroke: found.has(id) ? "#1d4ed8" : color.stroke,
        border: found.has(id) ? 4 : 1.5,
        text: color.text,
        faded: faded ? 1 : 0,
      },
    });
  };
  const edges: ElementDefinition[] = [];
  const groupedEdges = new Map<string, ElementDefinition>();
  for (const item of [...kept, ...dropped]) {
    const relation = item.relation;
    const faded = !item.entity && !item.theme;
    node(
      relation.source_entity_id,
      relation.source_entity ?? relation.source,
      relation.source_type,
      faded,
    );
    node(
      relation.target_entity_id,
      relation.target_entity ?? relation.target,
      relation.target_type,
      faded,
    );
    const route = faded
      ? "dropped"
      : item.entity && item.theme
        ? "both"
        : item.entity
          ? "entity"
          : "relation";
    const text = relation.description || relation.category;
    const key = JSON.stringify([
      relation.source_entity_id,
      relation.target_entity_id,
      relation.category,
    ]);
    const existing = groupedEdges.get(key);
    if (existing) {
      existing.data.count = Number(existing.data.count) + 1;
      existing.data.label = `${relation.category || "关系"} ×${existing.data.count}`;
      existing.data.title += `\n${text}`;
      if (!faded) {
        existing.data.dashed = 0;
        existing.data.color = ROUTE_COLORS[route];
      }
      continue;
    }
    const edge: ElementDefinition = {
      group: "edges",
      data: {
        id: relation.relation_id,
        source: relation.source_entity_id,
        target: relation.target_entity_id,
        color: ROUTE_COLORS[route],
        width: route === "both" ? 4 : faded ? 1.5 : 2.5,
        dashed: faded ? 1 : 0,
        // 合并相同方向和类别，线上显示关系与数量。
        count: 1,
        label: `${relation.category || "关系"} ×1`,
        category: relation.category || "关系",
        title: faded
          ? `${relation.category}：${text}（${item.reason ?? "去掉"}）`
          : `${relation.category}：${text}`,
      },
    };
    groupedEdges.set(key, edge);
    edges.push(edge);
  }
  // 列表只列 ② 找到的实体（关键词匹配上的），图里其他实体不占位置。
  // 每个实体连了几条边标在后面，点之前先看得到规模。
  const degree = new Map<string, number>();
  const categoryCount = new Map<string, number>();
  for (const edge of edges) {
    const source = String(edge.data.source);
    const target = String(edge.data.target);
    degree.set(source, (degree.get(source) ?? 0) + 1);
    degree.set(target, (degree.get(target) ?? 0) + 1);
    const name = String(edge.data.category);
    categoryCount.set(name, (categoryCount.get(name) ?? 0) + 1);
  }
  const entities: MapEntity[] = graph.entities
    .map((entity) => ({
      id: entity.entity_id,
      name: entity.name ?? entity.entity_id,
      type: entity.type,
      degree: degree.get(entity.entity_id) ?? 0,
    }))
    .filter((entity) => entity.degree > 0);
  // 关系类型：筛选框里的选项，按条数从多到少。
  const categories = [...categoryCount.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "zh"));
  return {
    elements: [...nodes.values(), ...edges],
    relations: new Map(
      [...routes.values()].map((item) => [
        item.relation.relation_id,
        item.relation,
      ]),
    ),
    entities,
    categories,
    edgeCount: edges.length,
  };
}
