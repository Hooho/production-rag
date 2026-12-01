export type Detail =
  | {
      kind:
        | "names"
        | "entityFilter"
        | "entityRelations"
        | "relationMatches"
        | "relationCandidates"
        | "relationGrouping";
      dim?: string;
      value?: string;
      stage?: "candidates" | "pool" | "eligible" | "kept";
    }
  | { kind: "chunks"; table: "entity" | "relation" }
  | { kind: "chunksAll" };
