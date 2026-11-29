import { useEffect, useRef } from "react";
import cytoscape, { type Core } from "cytoscape";
import type { GraphCanvasState } from "../../hooks/useGraphHistory";
import { STYLE, arrangeGraph, elements, focusRelation } from "./graphCanvas";
import type { GraphViewProps } from "./graphViewProps";
import { useGraphHighlight } from "./useGraphHighlight";

export function useGraphCanvas(props: GraphViewProps) {
  const {
    nodes,
    edges,
    selected,
    selectedEdge,
    highlightedEdge,
    onSelect,
    onExpand,
    onSelectEdge,
    canvasRestore,
    onCanvasChange,
  } = props;
  const container = useRef<HTMLDivElement>(null);
  const selectionHalo = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const canvasHandler = useRef(onCanvasChange);
  canvasHandler.current = onCanvasChange;
  const applyingCanvas = useRef(false);
  const restoreRequest = useRef(canvasRestore);
  restoreRequest.current = canvasRestore;
  const appliedRestore = useRef<number | null>(null);
  const activeRelation = useRef<string | null>(null);
  activeRelation.current = selectedEdge || highlightedEdge || null;
  // 事件回调总是用最新的 props，不用每次重新绑定。
  const handlers = useRef({ onSelect, onExpand, onSelectEdge, edges });
  handlers.current = { onSelect, onExpand, onSelectEdge, edges };
  const hasNodes = nodes.length > 0;
  const key =
    nodes
      .map(
        (node) =>
          `${node.id}:${node.hidden_neighbors}:${node.focus}:${node.name}:${node.type}`,
      )
      .join(",") +
    "|" +
    edges.map((edge) => `${edge.id}:${edge.count}`).join(",");
  // 创建和销毁 Cytoscape 实例。
  useEffect(() => {
    if (!container.current) return;
    const instance = cytoscape({
      container: container.current,
      style: STYLE,
      minZoom: 0.05,
      maxZoom: 4,
      wheelSensitivity: 0.3,
    });
    instance.on("tap", "node", (event) =>
      handlers.current.onSelect?.(event.target.id()),
    );
    instance.on("dbltap", "node", (event) =>
      handlers.current.onExpand?.(event.target.id()),
    );
    instance.on("tap", "edge", (event) => {
      const edge = handlers.current.edges.find(
        (item) => item.id === event.target.id(),
      );
      if (edge) handlers.current.onSelectEdge?.(edge);
    });
    // 鼠标停在节点、边上时用浏览器的提示框显示详情。
    instance.on("mouseover", "node, edge", (event) => {
      if (container.current)
        container.current.title = event.target.data("title") ?? "";
    });
    instance.on("mouseout", "node, edge", () => {
      if (container.current) container.current.title = "";
    });
    cy.current = instance;
    function saveCanvas() {
      if (
        applyingCanvas.current ||
        (restoreRequest.current &&
          appliedRestore.current !== restoreRequest.current.token)
      )
        return;
      const positions: GraphCanvasState["positions"] = {};
      instance.nodes().forEach((node) => {
        positions[node.id()] = { ...node.position() };
      });
      canvasHandler.current?.({
        zoom: instance.zoom(),
        pan: { ...instance.pan() },
        positions,
        edges: instance
          .edges()
          .map((edge) => edge.id())
          .sort(),
      });
    }
    instance.on("pan zoom dragfree layoutstop", saveCanvas);
    let resizeFrame = 0;
    let focused = Boolean(
      container.current?.closest(".graph-workspace.is-focused"),
    );
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        instance.resize();
        const nextFocused = Boolean(
          container.current?.closest(".graph-workspace.is-focused"),
        );
        const modeChanged = nextFocused !== focused;
        focused = nextFocused;
        // Cards and hop labels may change available space; preserve the camera.
        // Only switching focus mode automatically reframes the whole viewport.
        if (!modeChanged) return;
        if (instance.nodes().empty()) return;
        if (restoreRequest.current) return;
        if (
          activeRelation.current &&
          focusRelation(instance, activeRelation.current)
        )
          return;
        instance.fit(undefined, 48);
        if (instance.zoom() > 1.2) {
          instance.zoom(1.2);
          instance.center();
        }
      });
    });
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(resizeFrame);
      instance.destroy();
      cy.current = null;
    };
  }, [hasNodes]);

  // 数据变了重新放元素、重新布局。
  useEffect(() => {
    const instance = cy.current;
    if (!instance) return;
    instance.batch(() => {
      instance.elements().remove();
      instance.add(elements(nodes, edges));
    });
    arrangeGraph(instance);
  }, [key, hasNodes]);

  useGraphHighlight(cy, key, props);

  useEffect(() => {
    const instance = cy.current;
    if (
      !instance ||
      !canvasRestore ||
      appliedRestore.current === canvasRestore.token
    )
      return;
    const state = canvasRestore.state;
    const ids = instance
      .nodes()
      .map((node) => node.id())
      .sort();
    if (
      JSON.stringify(ids) !==
        JSON.stringify(Object.keys(state.positions).sort()) ||
      JSON.stringify(
        instance
          .edges()
          .map((edge) => edge.id())
          .sort(),
      ) !== JSON.stringify(state.edges)
    )
      return;
    applyingCanvas.current = true;
    instance.batch(() => {
      instance.nodes().positions((node) => state.positions[node.id()]);
      instance.viewport({ zoom: state.zoom, pan: state.pan });
    });
    appliedRestore.current = canvasRestore.token;
    applyingCanvas.current = false;
  }, [canvasRestore, key, hasNodes]);

  // The pulse is a DOM overlay: animate only transform/opacity, never the graph layout.
  useEffect(() => {
    const instance = cy.current;
    const halo = selectionHalo.current;
    if (!instance || !halo || !selected || selectedEdge) return;
    function syncHalo() {
      const node = instance!.getElementById(selected!);
      halo!.style.visibility = node.empty() ? "hidden" : "visible";
      if (node.empty()) return;
      const position = node.renderedPosition();
      const diameter = node.renderedWidth();
      halo!.style.width = `${diameter}px`;
      halo!.style.height = `${diameter}px`;
      halo!.style.transform = `translate(${position.x - diameter / 2}px, ${position.y - diameter / 2}px)`;
      halo!.style.color = node.data("stroke");
    }
    syncHalo();
    instance.on("pan zoom resize layoutstop", syncHalo);
    instance.on("position", "node", syncHalo);
    return () => {
      instance.off("pan zoom resize layoutstop", syncHalo);
      instance.off("position", "node", syncHalo);
    };
  }, [selected, selectedEdge, key, hasNodes]);

  function zoom(factor: number) {
    const instance = cy.current;
    if (!instance) return;
    instance.zoom({
      level: instance.zoom() * factor,
      renderedPosition: { x: instance.width() / 2, y: instance.height() / 2 },
    });
  }

  return { container, selectionHalo, cy, zoom, hasNodes };
}
