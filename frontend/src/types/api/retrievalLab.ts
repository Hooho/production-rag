export type LabItem = {
  chunk_id: string;
  title: string;
  summary: string;
  methods: string[];
};

export type LabResult = {
  baseline: string;
  graph: boolean;
  return_limit: number | null;
  token_budget: number | null;
  items: LabItem[];
};
