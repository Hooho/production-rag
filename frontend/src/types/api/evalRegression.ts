// ---- 线上回归集 ----
// 管理员自建的评测集，题目多数从知识巡检加入，按提问人的权限在线上知识库里跑。
export type EvalSetExpect = "answer" | "refuse";

export type EvalSetKind = "retrieval" | "generation";

export type EvalSetRunSummary = {
  total?: number;
  done?: number;
  passed?: number;
  failed?: number;
  pass_rate?: number | null;
  by_expect?: Partial<Record<EvalSetExpect, { total: number; passed: number }>>;
  previous?: { id: string; started: string } | null;
  changes?: Partial<Record<"fixed" | "regressed" | "new", number>>;
};

export type EvalSetLatest = {
  id: string;
  status: string;
  summary: EvalSetRunSummary;
  started: string;
  finished: string | null;
};

export type EvalSetBrief = {
  id: string;
  name: string;
  description: string | null;
  created_by: string;
  created: string;
  updated: string;
  item_count: number;
  latest: Partial<Record<EvalSetKind, EvalSetLatest>>;
};

export type EvalSetDocument = {
  doc_key: string;
  title: string;
  score?: number | null;
};

export type EvalSetItem = {
  id: string;
  set_id: string;
  question: string;
  asker: string;
  expect: EvalSetExpect;
  expect_label: string;
  documents: EvalSetDocument[];
  reference_answer: string | null;
  note: string | null;
  issue_id: string | null;
  created_by: string;
  created: string;
};

export type EvalSetRun = {
  id: string;
  set_id: string;
  kind: EvalSetKind;
  kind_label: string;
  status: "running" | "completed" | "failed" | "interrupted";
  triggered_by: string | null;
  summary: EvalSetRunSummary;
  error: string | null;
  started: string;
  finished: string | null;
};

export type EvalSetResult = {
  item_id: string;
  question: string;
  asker: string;
  expect: EvalSetExpect;
  passed: boolean;
  reason: string;
  top_score?: number | null;
  documents?: EvalSetDocument[];
  route?: string;
  refused?: boolean;
  answer?: string;
  judge?: { correctness?: number; correctness_reason?: string } | null;
  change?: "fixed" | "regressed" | "new";
  error?: boolean;
};

export type EvalSetRunFull = EvalSetRun & { results: EvalSetResult[] };

export type EvalSetFull = EvalSetBrief & {
  items: EvalSetItem[];
  runs: EvalSetRun[];
};

export type EvalSetItemInput = {
  question: string;
  asker: string;
  expect: EvalSetExpect;
  documents?: string[];
  reference_answer?: string | null;
  note?: string | null;
  issue_id?: string | null;
};
