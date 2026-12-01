import { useEffect, type RefObject } from "react";
import type { Core } from "cytoscape";
import { matchesEntityName } from "../../utils/graphEntitySearch";
import { labelHue } from "../../utils/hues";
import { focusRelation } from "./graphCanvas";
import type { GraphViewProps } from "./graphViewProps";

export function useGraphHighlight(
  cy: RefObject<Core | null>,
  key: string,
  {
    hopInfo,
    nodes,
    edges,
    selected,
    selectedEdge,
    highlightedEdge,
    highlightedEdgeCategory,
    highlightedCategory,
    entityQuery = "",
  }: GraphViewProps,
) {
  const hasNodes = nodes.length > 0;
  // Updating hop labels must not recreate elements, rerun layout or move the camera.
  useEffect(() => {
    const instance = cy.current;
    if (!instance) return;
    instance.batch(() =>
      instance.nodes().forEach((node) => {
        const distance = hopInfo?.distances.get(node.id());
        const suffix = hopInfo
          ? ` · ${distance === undefined ? "未连通" : `${distance}跳`}`
          : "";
        node.data("label", `${node.data("baseLabel")}${suffix}`);
      }),
    );
  }, [hopInfo, key, hasNodes]);

  // 选中某个实体时，突出它和它的邻居，其他的淡化；相连的边显示关系分类。
  useEffect(() => {
    const instance = cy.current;
    if (!instance) return;
    instance.batch(() => {
      instance
        .elements()
        .removeClass(
          "is-dim is-selected is-near is-highlighted is-layout-hidden",
        );
      for (const edge of edges) {
        const category =
          !selectedEdge &&
          edge.id === highlightedEdge &&
          highlightedEdgeCategory
            ? highlightedEdgeCategory
            : highlightedCategory &&
                edge.categories.includes(highlightedCategory)
              ? highlightedCategory
              : edge.categories.length === 1
                ? edge.categories[0]
                : null;
        instance
          .getElementById(edge.id)
          .data(
            "relationColor",
            category ? `hsl(${labelHue(category)}, 62%, 30%)` : "#64748b",
          );
      }
      const activeEdge = selectedEdge || highlightedEdge;
      if (activeEdge && !instance.getElementById(activeEdge).empty()) {
        const edge = instance.getElementById(activeEdge);
        edge.addClass("is-near is-highlighted");
        edge.connectedNodes().addClass("is-selected");
        instance
          .elements()
          .not(edge.union(edge.connectedNodes()))
          .addClass("is-dim");
        return;
      }
      if (!selected) return;
      const node = instance.getElementById(selected);
      if (node.empty()) return;
      if (highlightedCategory || entityQuery.trim()) {
        const ids = new Set(
          edges
            .filter((edge) => {
              if (
                highlightedCategory &&
                !edge.categories.includes(highlightedCategory)
              )
                return false;
              const neighbor =
                edge.source === selected ? edge.target : edge.source;
              return matchesEntityName(
                nodes.find((node) => node.id === neighbor)?.name ?? "",
                entityQuery,
              );
            })
            .map((edge) => edge.id),
        );
        const matching = node
          .connectedEdges()
          .filter((edge) => ids.has(edge.id()));
        const visible = matching.union(matching.connectedNodes()).union(node);
        node.addClass("is-selected");
        matching.addClass("is-near is-highlighted");
        if (entityQuery.trim())
          matching.connectedNodes().addClass("is-selected");
        instance.elements().not(visible).addClass("is-dim");
        return;
      }
      const near = node.closedNeighborhood();
      node.addClass("is-selected");
      node.connectedEdges().addClass("is-near");
      instance.elements().not(near).addClass("is-dim");
    });
    const activeEdge = selectedEdge || highlightedEdge;
    if (activeEdge) focusRelation(instance, activeEdge);
  }, [
    selected,
    selectedEdge,
    highlightedEdge,
    highlightedCategory,
    entityQuery,
    highlightedEdgeCategory,
    edges,
    key,
    hasNodes,
  ]);
}
