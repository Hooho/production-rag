import type { ReactNode } from "react";
import type { GraphHopInfo } from "../../types/graphHops";
import type { GraphCanvasState } from "../../types/graphHistory";
import type { GraphEdge, GraphNode } from "../../types/api/graphBrowse";

export type GraphViewProps = {
  hopInfo?: GraphHopInfo | null;
  nodes: GraphNode[];
  edges: GraphEdge[];
  selected?: string | null;
  selectedEdge?: string | null;
  highlightedEdge?: string | null;
  highlightedEdgeCategory?: string | null;
  highlightedCategory?: string | null;
  onSelect?: (id: string) => void;
  onExpand?: (id: string) => void;
  onSelectEdge?: (edge: GraphEdge) => void;
  emptyText?: string;
  entityQuery?: string;
  navigation?: ReactNode;
  canvasRestore?: { token: number; state: GraphCanvasState } | null;
  onCanvasChange?: (state: GraphCanvasState) => void;
};
