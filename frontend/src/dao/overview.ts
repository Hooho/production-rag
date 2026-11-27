import { request } from "./request";

export type OverviewDay = {
  date: string;
  requests: number;
  errors: number;
  error_rate: number | null;
  knowledge: number;
  refused: number;
  refusal_rate: number | null;
  p50_ms: number | null;
  p95_ms: number | null;
  tokens: number;
  up: number;
  down: number;
};
export type Overview = {
  days: number;
  timezone: string;
  from: string;
  to: string;
  totals: {
    requests: number;
    runs: number;
    errors: number;
    error_rate: number | null;
    knowledge: number;
    refused: number;
    refusal_rate: number | null;
    p50_ms: number | null;
    p95_ms: number | null;
    tokens: {
      input: number;
      output: number;
      total: number;
      runs_with_usage: number;
    };
    avg_tokens: number | null;
    feedback: number;
    up: number;
    down: number;
    down_rate: number | null;
  };
  daily: OverviewDay[];
  stages: {
    stage: string;
    label: string;
    count: number;
    p50_ms: number | null;
    p95_ms: number | null;
  }[];
  routes: { route: string; label: string; count: number }[];
  retrieval: {
    runs: number;
    returned_zero: number;
    returned_zero_rate: number | null;
    top_score_p50: number | null;
    below_threshold: number;
    min_score: number;
  };
  intent: {
    runs: number;
    stages: {
      stage: string;
      label: string;
      reached: number;
      accepted: number;
      hit_rate: number | null;
      share: number | null;
    }[];
    fallback_causes: { cause: string; label: string; count: number }[];
  };
  refusals: {
    total: number;
    partial: number;
    reasons: { reason: string; label: string; count: number }[];
  };
  security: {
    runs: number;
    blocked: number;
    blocked_rate: number | null;
    rules: { key: string; label: string; count: number }[];
    redacted_runs: number;
    redacted: number;
    output_runs: number;
    issues: { key: string; label: string; count: number }[];
    vector: { checked: number; blocked: number; logged: number };
    model: { checked: number; blocked: number; logged: number };
  };
  errors: {
    stages: { stage: string; label: string; count: number }[];
    codes: { code: string; count: number }[];
  };
  feedback_reasons: { reason: string; label: string; count: number }[];
  // 文档导入：这段时间上传的版本（不含评测账号）。
  imports: {
    versions: number;
    retried: number;
    results: { key: string; label: string; count: number }[];
    steps: {
      step: string;
      label: string;
      count: number;
      avg_ms: number;
      p50_ms: number | null;
      p95_ms: number | null;
      share: number | null;
    }[];
    slowest: {
      document_id: string;
      title: string | null;
      total_ms: number;
      slowest_step: string;
      slowest_ms: number;
    }[];
    savings: {
      reused_vectors: number;
      embedded_vectors: number;
      context_generated: number;
      context_cached: number;
      copied: number;
      vector_reuse_rate: number | null;
      context_cache_rate: number | null;
    };
  };
};

export function getOverview(days: number) {
  return request<Overview>(`/overview?days=${days}`);
}
