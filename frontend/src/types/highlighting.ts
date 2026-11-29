export type HighlightKind = "entity" | "entity-weak" | "evidence";

export type HighlightGroup = {
  kind: HighlightKind;
  texts: (string | null | undefined)[];
};
