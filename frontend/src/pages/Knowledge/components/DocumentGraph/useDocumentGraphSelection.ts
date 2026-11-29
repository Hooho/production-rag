import { useRef, useState } from "react";
import type {
  GraphEdge,
  GraphRelationRow,
} from "../../../../types/api/graphBrowse";
import { useGraphExplorer } from "../../../../hooks/useGraphExplorer";
import { useGraphHistory } from "../../../../hooks/useGraphHistory";

export function useDocumentGraphSelection(
  documentId: string,
  entityType: string | null,
  category: string | null,
) {
  const [highlightedCategory, setHighlightedCategory] = useState<{
    entityId: string;
    category: string | null;
  } | null>(null);
  const explorer = useGraphExplorer(highlightedCategory);
  const [hopRoot, setHopRoot] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [highlightedRelation, setHighlightedRelation] =
    useState<GraphRelationRow | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<GraphEdge | null>(null);
  const knownNames = useRef(new Map<string, string>());
  const [relationScope, setRelationScope] = useState<"visible" | "all">(
    "visible",
  );
  const history = useGraphHistory(
    JSON.stringify([documentId, entityType, category]),
    {
      selected,
      category: highlightedCategory,
      relation: highlightedRelation,
      edge: selectedEdge,
      scope: relationScope,
    },
    explorer.snapshot,
    (entry, exploration) => {
      setSelected(entry.selected);
      setHighlightedCategory(entry.category);
      setHighlightedRelation(entry.relation);
      setSelectedEdge(entry.edge);
      setRelationScope(entry.scope);
      explorer.restore(exploration);
    },
  );
  return {
    explorer,
    hopRoot,
    setHopRoot,
    selected,
    setSelected,
    highlightedCategory,
    setHighlightedCategory,
    highlightedRelation,
    setHighlightedRelation,
    selectedEdge,
    setSelectedEdge,
    knownNames,
    relationScope,
    setRelationScope,
    history,
  };
}
