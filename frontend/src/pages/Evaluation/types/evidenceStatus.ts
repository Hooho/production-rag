export type EvidenceStatusEntry = {
  label: string;
  tone: "success" | "danger" | "neutral" | "info";
  dashed?: boolean;
  hue?: number;
  detail: string;
  count?: number;
};
export type EvidenceStatusRow = EvidenceStatusEntry & {
  matches?: EvidenceStatusEntry[];
  hitCount?: number;
};
