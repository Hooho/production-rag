import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import cytoscape, { type Core, type ElementDefinition } from "cytoscape";
import type { GraphRetrievalRelation } from "../../../../../../types/api/graphRetrievalTypes";

// 画布是宽的（宽 > 高），布局算完按画布比例把节点横向撑开，
// 否则 cose 排出来是一团圆，挤在中间，宽度全浪费了。
// 只撑开窄的那一维，不压缩另一边，节点间距不会被挤在一起。
function stretchToCanvas(instance: Core, box: HTMLElement) {
  const nodes = instance.nodes();
  if (nodes.length === 0) return;
  const width = box.clientWidth;
  const height = box.clientHeight;
  if (width < 80 || height < 80) return;
  const bb = nodes.boundingBox({ includeLabels: true });
  if (!bb.w || !bb.h) return;
  const layoutAspect = bb.w / bb.h;
  const canvasAspect = width / height;
  const scaleX =
    layoutAspect < canvasAspect
      ? Math.min(canvasAspect / layoutAspect, 2.4)
      : 1;
  const scaleY =
    layoutAspect > canvasAspect
      ? Math.min(layoutAspect / canvasAspect, 2.4)
      : 1;
  if (scaleX !== 1 || scaleY !== 1) {
    const cx = (bb.x1 + bb.x2) / 2;
    const cy = (bb.y1 + bb.y2) / 2;
    nodes.forEach((item) => {
      const pos = item.position();
      item.position({
        x: cx + (pos.x - cx) * scaleX,
        y: cy + (pos.y - cy) * scaleY,
      });
    });
  }
  // 顺带把图整个收进画布：布局算完不 fit 的话，上面的节点会被画布顶边切掉。
  instance.fit(undefined, 20);
}

export function useRetrievalMapCanvas({
  elements,
  relations,
  focus,
  category,
  setFocus,
  setOpenRelation,
}: {
  elements: ElementDefinition[];
  relations: Map<string, GraphRetrievalRelation>;
  focus: string | null;
  category: string;
  setFocus: Dispatch<SetStateAction<string | null>>;
  setOpenRelation: Dispatch<SetStateAction<GraphRetrievalRelation | null>>;
}) {
  const container = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const focusRef = useRef<string | null>(null);
  focusRef.current = focus;
  useEffect(() => {
    if (!container.current) return;
    const instance = cytoscape({
      container: container.current,
      elements,
      wheelSensitivity: 0.2,
      layout: {
        name: "cose",
        animate: false,
        randomize: false,
        nodeRepulsion: () => 9000,
        idealEdgeLength: () => 120,
      },
      style: [
        {
          selector: "node",
          style: {
            label: "data(label)",
            "background-color": "data(fill)",
            "border-color": "data(stroke)",
            "border-width": "data(border)",
            color: "data(text)",
            "font-size": 11,
            "text-valign": "center",
            "text-halign": "center",
            width: "label",
            height: 26,
            padding: "8px",
            shape: "round-rectangle",
          },
        },
        { selector: "node[faded = 1]", style: { opacity: 0.55 } },
        {
          selector: "edge",
          style: {
            "line-color": "data(color)",
            "target-arrow-color": "data(color)",
            "target-arrow-shape": "triangle",
            width: "data(width)",
            "curve-style": "bezier",
            label: "data(label)",
            color: "#475569",
            "font-size": 9,
            "text-background-color": "#ffffff",
            "text-background-opacity": 0.9,
            "text-background-padding": "2px",
            "text-rotation": "none",
          },
        },
        {
          // 鼠标停在边上、聚焦的实体相邻的边、点中的边，才显示这条边的关系类别。
          selector: "edge.is-hover, edge:selected, edge.is-focus-edge",
          style: {
            label: "data(label)",
            "font-weight": "bold",
            "text-background-opacity": 1,
            "z-index": 10,
          },
        },
        {
          // 聚焦一个实体时，和它无关的部分淡到几乎看不见。
          selector: "node.is-dim",
          style: { opacity: 0.12 },
        },
        {
          selector: "edge.is-dim",
          style: { opacity: 0.07 },
        },
        {
          selector: "node.is-focus",
          style: { "border-width": 5, "border-color": "#1d4ed8", opacity: 1 },
        },
        {
          selector: "edge.is-focus-edge",
          style: { "z-index": 20, opacity: 1 },
        },
        {
          // 关系类型筛选：不是选中类型的边直接不画。
          selector: ".is-hidden",
          style: { display: "none" },
        },
        {
          selector: "edge[dashed = 1]",
          style: { "line-style": "dashed", color: "#94a3b8" },
        },
        {
          selector: "edge:selected",
          style: { "overlay-opacity": 0.12, "overlay-color": "#2563eb" },
        },
      ],
    });
    instance.on("tap", "edge", (event) => {
      const relation = relations.get(event.target.id());
      if (relation) setOpenRelation(relation);
    });
    // 鼠标停在边上：显示这条边的关系类别，提示框里给完整描述。
    instance.on("mouseover", "edge", (event) => {
      event.target.addClass("is-hover");
      if (container.current)
        container.current.title = event.target.data("title") ?? "";
    });
    instance.on("mouseout", "edge", (event) => {
      event.target.removeClass("is-hover");
      if (container.current) container.current.title = "";
    });
    instance.on("tap", "node", (event) => {
      // 点实体：只看和它相连的关系（进来的、出去的），再点一次恢复全部。
      const id = event.target.id();
      instance.edges().unselect();
      setFocus((current) => (current === id ? null : id));
    });
    // 点空白处：取消聚焦。
    instance.on("tap", (event) => {
      if (event.target === instance) {
        instance.edges().unselect();
        setFocus(null);
      }
    });
    cy.current = instance;
    // 布局算完按画布比例横向铺开，再整个收进画布。
    stretchToCanvas(instance, container.current);
    return () => {
      instance.destroy();
      cy.current = null;
    };
  }, [elements]);

  // 聚焦的实体：它相邻的边留着并显示关系类别，其余淡掉。
  // 关系类型筛选 + 聚焦实体，一起算，图上只留要看的部分。
  useEffect(() => {
    const instance = cy.current;
    if (!instance) return;
    instance.elements().removeClass("is-dim is-focus is-focus-edge is-hidden");
    // 不是选中类型的边不画。
    if (category) {
      instance.edges().forEach((edge) => {
        if (edge.data("category") !== category) edge.addClass("is-hidden");
      });
    }
    // 聚焦的实体：它相邻的边留着并显示关系类别，其余淡掉。
    const node = focus ? instance.getElementById(focus) : null;
    const hasFocus = Boolean(node && !node.empty());
    if (hasFocus && node) {
      const edgeIds = new Set<string>();
      const nodeIds = new Set<string>([focus as string]);
      node.connectedEdges().forEach((edge) => {
        edgeIds.add(edge.id());
      });
      node.connectedNodes().forEach((item) => {
        nodeIds.add(item.id());
      });
      instance.nodes().forEach((item) => {
        if (!nodeIds.has(item.id())) item.addClass("is-dim");
      });
      instance.edges().forEach((edge) => {
        if (!edgeIds.has(edge.id())) edge.addClass("is-dim");
      });
      node.addClass("is-focus");
      node.connectedEdges().addClass("is-focus-edge");
    }
    // 边被藏掉之后，两头都不剩边的点也一起藏，不然会剩一堆孤零零的点。
    let changed = true;
    while (changed) {
      changed = false;
      instance.nodes().forEach((item) => {
        if (item.hasClass("is-hidden") || item.hasClass("is-focus")) return;
        const visible = item
          .connectedEdges()
          .filter(
            (edge) =>
              !edge.hasClass("is-hidden") &&
              !edge.source().hasClass("is-hidden") &&
              !edge.target().hasClass("is-hidden"),
          );
        if (!visible.length) {
          item.addClass("is-hidden");
          changed = true;
        }
      });
    }
    // 选中的实体移到画布中间：它可能在边上，缩着图看不清楚。
    if (hasFocus && node) {
      instance.animate({
        center: { eles: node },
        zoom: instance.zoom(),
        duration: 220,
        easing: "ease-out",
      });
    }
  }, [focus, category, elements]);

  // 换了关系类型：把剩下的关系收进画布（聚焦实体时以它为中心，不重新收）。
  useEffect(() => {
    const instance = cy.current;
    if (!instance || focusRef.current) return;
    // 只收还画着的部分：藏起来的边和它们两头的点不算。
    const visible = instance.elements().filter((ele) => {
      if (ele.hasClass("is-hidden")) return false;
      if (ele.isEdge())
        return (
          !ele.source().hasClass("is-hidden") &&
          !ele.target().hasClass("is-hidden")
        );
      return true;
    });
    if (visible.length) instance.fit(visible, 20);
  }, [category, elements]);

  // 面板展开/收起、窗口变宽变窄时重新按画布比例铺一次。
  useEffect(() => {
    const box = container.current;
    if (!box) return;
    let last = "";
    const observer = new ResizeObserver(() => {
      const size = `${box.clientWidth}x${box.clientHeight}`;
      if (size === last) return;
      last = size;
      if (cy.current) stretchToCanvas(cy.current, box);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  return container;
}
