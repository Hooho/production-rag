import type { GraphEdge, GraphRelationRow } from "./api/graphBrowse";

export type GraphCanvasState = {
  zoom: number;
  pan: { x: number; y: number };
  positions: Record<string, { x: number; y: number }>;
  edges: string[];
};

export type GraphSelection = {
  selected: string | null;
  category: { entityId: string; category: string | null } | null;
  relation: GraphRelationRow | null;
  edge: GraphEdge | null;
  scope: "visible" | "all";
};

export type GraphExploration = {
  entitySearch?: { entityId: string; query: string } | null;
  query: string;
  search: string;
  center: string | null;
  focus: string[];
  limit: number;
};

export type GraphHistoryEntry = {
  selection: GraphSelection;
  exploration: GraphExploration;
  canvas?: GraphCanvasState;
};
