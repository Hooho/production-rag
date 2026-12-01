import type cytoscape from "cytoscape";
import type { Core, ElementDefinition } from "cytoscape";
import type { GraphEdge, GraphNode } from "../../types/api/graphBrowse";
import { labelHue } from "../../utils/hues";

// 颜色写成逗号分隔的 hsl(h, s%, l%)：Cytoscape 不认空格分隔的新写法。
// 默认清单里的实体类型用固定的颜色，文档页签和全局页面一致；其他类型按名字从分类色里取（避开红色）。
const TYPE_HUES: Record<string, number> = {
  人物: 28,
  组织: 215,
  产品: 145,
  作品: 270,
  地点: 185,
  事件: 50,
  概念: 300,
};

export function typeColor(type: string) {
  if (type === "其他")
    return {
      fill: "hsl(215, 15%, 92%)",
      stroke: "hsl(215, 12%, 50%)",
      text: "hsl(215, 15%, 30%)",
    };
  const hue = TYPE_HUES[type] ?? labelHue(type);
  return {
    fill: `hsl(${hue}, 75%, 90%)`,
    stroke: `hsl(${hue}, 45%, 42%)`,
    text: `hsl(${hue}, 55%, 26%)`,
  };
}

function size(neighbors: number) {
  if (neighbors <= 2) return 28;
  if (neighbors <= 5) return 38;
  if (neighbors <= 10) return 50;
  if (neighbors <= 20) return 66;
  return 84;
}

// 节点和边转成 Cytoscape 的元素。颜色、大小、标签都算好放进 data，样式表里直接取。
// 初始位置按顺序排在圆上，再用 cose 布局（randomize: false），同一组数据每次画出来都一样。
export function elements(
  nodes: GraphNode[],
  edges: GraphEdge[],
): ElementDefinition[] {
  const neighbors = new Map(nodes.map((node) => [node.id, new Set<string>()]));
  for (const edge of edges) {
    if (edge.source === edge.target) continue;
    if (!neighbors.has(edge.source) || !neighbors.has(edge.target)) continue;
    neighbors.get(edge.source)!.add(edge.target);
    neighbors.get(edge.target)!.add(edge.source);
  }
  const count = Math.max(1, nodes.length);
  const radius = 60 + count * 12;
  const result: ElementDefinition[] = nodes.map((node, index) => {
    const color = typeColor(node.type);
    const neighborCount = neighbors.get(node.id)!.size + node.hidden_neighbors;
    const name =
      node.name.length > 12 ? `${node.name.slice(0, 12)}…` : node.name;
    return {
      group: "nodes",
      data: {
        id: node.id,
        baseLabel:
          node.hidden_neighbors > 0
            ? `${name}  +${node.hidden_neighbors}`
            : name,
        label:
          node.hidden_neighbors > 0
            ? `${name}  +${node.hidden_neighbors}`
            : name,
        title: `${node.name}（${node.type}）：连接 ${neighborCount} 个实体，${node.relation_count} 条关系，出现 ${node.mention_count} 次`,
        fill: color.fill,
        stroke: color.stroke,
        text: color.text,
        size: size(neighborCount),
        focus: node.focus ? 1 : 0,
      },
      position: {
        x: radius * Math.cos((2 * Math.PI * index) / count),
        y: radius * Math.sin((2 * Math.PI * index) / count),
      },
    };
  });
  const ids = new Set(nodes.map((node) => node.id));
  for (const edge of edges) {
    if (!ids.has(edge.source) || !ids.has(edge.target)) continue;
    result.push({
      group: "edges",
      data: {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        label: `${edge.categories.join("、")}${edge.count > 1 ? ` ×${edge.count}` : ""}`,
        title: `${edge.categories.join("、")}（${edge.count} 条）\n${edge.descriptions.join("\n")}`,
        width: Math.min(5, 1 + Math.log2(edge.count + 1)),
        relationColor:
          edge.categories.length === 1
            ? `hsl(${labelHue(edge.categories[0])}, 62%, 30%)`
            : "#64748b",
      },
    });
  }
  return result;
}

export const STYLE: cytoscape.StylesheetJson = [
  {
    selector: "node",
    style: {
      "background-color": "data(fill)",
      "border-color": "data(stroke)",
      "border-width": 1.5,
      width: "data(size)",
      height: "data(size)",
      label: "data(label)",
      color: "data(text)",
      "font-size": 13,
      "text-valign": "bottom",
      "text-margin-y": 4,
      "text-outline-color": "#fbfcfe",
      "text-outline-width": 2,
    },
  },
  { selector: "node[focus = 1]", style: { "border-width": 2.5 } },
  {
    selector: "node.is-selected",
    style: { "border-width": 3, "font-weight": "bold" },
  },
  {
    selector: "edge",
    style: {
      width: "data(width)",
      "line-color": "data(relationColor)",
      "target-arrow-color": "data(relationColor)",
      "target-arrow-shape": "triangle",
      "arrow-scale": 0.9,
      "curve-style": "bezier",
      "control-point-step-size": 48,
      "edge-distances": "node-position",
    },
  },
  {
    selector: "edge:loop",
    style: {
      "curve-style": "bezier",
      "loop-direction": "-45deg",
      "loop-sweep": "70deg",
      "control-point-step-size": 60,
    },
  },
  {
    selector: "edge.is-near",
    style: {
      label: "data(label)",
      "font-size": 10,
      color: "data(relationColor)",
      "text-rotation": "none",
      "text-background-color": "#fbfcfe",
      "text-background-opacity": 0.95,
      "text-background-padding": "3px",
      "text-background-shape": "roundrectangle",
      "text-outline-color": "#fbfcfe",
      "text-outline-width": 2,
      "line-color": "data(relationColor)",
      "target-arrow-color": "data(relationColor)",
    },
  },
  {
    selector: "edge.is-highlighted",
    style: {
      width: 5,
      "line-color": "data(relationColor)",
      "target-arrow-color": "data(relationColor)",
      "font-weight": "bold",
      color: "data(relationColor)",
      "z-index": 10,
    },
  },
  { selector: ".is-dim", style: { opacity: 0.18 } },
  { selector: ".is-layout-hidden", style: { display: "none" } },
];

export function focusRelation(instance: Core, edgeId: string) {
  const edge = instance.getElementById(edgeId);
  if (edge.empty()) return false;
  const target = edge.union(edge.connectedNodes());
  instance.resize();
  instance.fit(target, 72);
  // Keep the pair readable without excessively magnifying short edges or loops.
  if (instance.zoom() > 1.3) instance.zoom(1.3);
  instance.center(target);
  return true;
}

export function arrangeGraph(instance: Core, highlightedOnly = false) {
  instance.elements().removeClass("is-layout-hidden");
  if (highlightedOnly)
    instance.elements(".is-dim").addClass("is-layout-hidden");
  const displayed = instance.elements().not(".is-layout-hidden");
  const layoutNodes = displayed.nodes();
  const count = Math.max(1, layoutNodes.length);
  const radius = 60 + count * 12;
  layoutNodes.positions((_node, index) => ({
    x: radius * Math.cos((2 * Math.PI * index) / count),
    y: radius * Math.sin((2 * Math.PI * index) / count),
  }));
  // Parallel category edges should not multiply the attraction between two nodes.
  const connectedPairs = new Set<string>();
  const layoutEdges = displayed.edges().filter((edge) => {
    if (edge.source().id() === edge.target().id()) return false;
    const pair = [edge.source().id(), edge.target().id()].sort().join("|");
    if (connectedPairs.has(pair)) return false;
    connectedPairs.add(pair);
    return true;
  });
  layoutNodes
    .union(layoutEdges)
    .layout({
      name: "cose",
      randomize: false,
      animate: false,
      fit: false,
      padding: 64,
      nodeRepulsion: (node: cytoscape.NodeSingular) =>
        22000 + Number(node.data("size")) * 350,
      idealEdgeLength: (edge: cytoscape.EdgeSingular) =>
        150 + Math.max(edge.source().width(), edge.target().width()),
      componentSpacing: 180,
      nodeOverlap: 40,
      numIter: 1600,
      nodeDimensionsIncludeLabels: true,
    } as cytoscape.LayoutOptions)
    .run();
  // Fit all displayed category curves after the node positions have settled.
  instance.fit(displayed, 64);
  instance.center(displayed);
  // 只有几个节点时 fit 会放得很大，限制一下。
  if (instance.zoom() > 1.6) {
    instance.zoom(1.6);
    instance.center(displayed);
  }
}
