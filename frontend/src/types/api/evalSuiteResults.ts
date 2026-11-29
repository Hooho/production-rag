import type { EvalEvidenceGroup } from "./evalEvidence";
import type { EvalJudgement, EvalSufficiency } from "./evalQuestions";
import type { EvalFlowFields } from "./evalRetrievalResults";
import type {
  EvalMode,
  EvalCompareKey,
  EvalAgentQuestion,
} from "./evalAgentResults";
import type { EvalConfig } from "./evalRunConfig";
import type { EvalSuiteMethod, EvalSuiteSearchMode } from "./evalSuites";
import type { Source } from "./chat";

// 一道专项题的结果。检索 / 回答：每条证据在向量、关键词检索里排第几、最后有没有返回；多轮对话：最后一问的回答和评审。
export type EvalSpecialQuestion = {
  id: string;
  question: string;
  // 题目类型（可选，专项里自己起的名字）。
  type?: string | null;
  passed: boolean;
  previous_passed?: boolean | null;
  reference_answer?: string | null;
  evidence?: (EvalEvidenceGroup & {
    text: string;
    dense_rank: number | null;
    keyword_rank: number | null;
    rerank_rank: number | null;
    status: string | null;
  })[];
  found?: boolean;
  lost_stage?: "recall" | "rerank" | "threshold" | null;
  returned?: number;
  answer?: string;
  judgement?: Partial<EvalJudgement>;
  turns?: string[];
  summarized?: boolean;
  input_tokens?: number | null;
  // 检索方式的专项勾了 Agent 时：两边各自是否通过、上次是否通过、对比分类、Agent 的检索日志，
  // 以及固定流程逐题对比要用的召回、证据去向、来源、检索词和耗时。
  evidence_count?: number;
  fixed_passed?: boolean;
  agent_passed?: boolean;
  previous_agent_passed?: boolean | null;
  compare?: EvalCompareKey;
  agent?: EvalAgentQuestion;
  recall_final?: number;
  given_recall?: number | null;
  fixed_evidence?: (EvalEvidenceGroup & {
    filter_stages?: string[];
    filter_reranked?: boolean;
    text: string;
    chunk_id: string | null;
    source_id: string | null;
    status: string | null;
    given?: boolean;
    first_given?: boolean;
    via?: "direct" | "extension" | "relation" | null;
    rrf_rank?: number | null;
    rerank_rank?: number | null;
    rerank_probability?: number | null;
  })[];
  sources?: (Source & {
    chunk_id?: string | null;
    position?: number | null;
    parent_chunk_ids?: string[];
  })[];
  queries?: string[];
  rerank_query?: string;
  latency_ms?: number;
  sufficiency?: EvalSufficiency | null;
} & EvalFlowFields;
export type EvalSpecialSection = {
  suite_id: string;
  name: string;
  description: string;
  method: EvalSuiteMethod;
  method_label: string;
  search_mode?: EvalSuiteSearchMode;
  search_mode_label?: string;
  count: number;
  passed: number;
  evidence_total?: number;
  dense_found?: number;
  keyword_found?: number;
  questions: EvalSpecialQuestion[];
  variants?: {
    name: string;
    label: string;
    passed: number;
    correctness: number | null;
    summarized_rate: number | null;
    input_tokens_avg: number | null;
  }[];
  previous?: { id: string; created: string; passed: number; count: number };
  // 勾了 Agent 时：跑了哪些模式、Agent 通过数、Agent 的上一次、Agent 运行配置。
  modes?: EvalMode[];
  agent_passed?: number;
  previous_agent?: {
    id: string;
    created: string;
    passed: number | null;
    count: number;
  };
  agent?: {
    tool_budget: number;
    timeout: number;
    prompt_version: string;
    model: string | null;
  };
  // 按题目类型的通过数（没有题标类型时没有）。
  by_type?:
    | {
        type: string;
        count: number;
        passed: number;
        fixed_passed?: number;
        agent_passed?: number;
        evidence_total?: number;
        fixed_hits?: number;
        agent_hits?: number;
        fixed_score?: number;
        agent_score?: number;
      }[]
    | null;
  // 两边的平均得分和分档计数（规则见 app/evaluation/score.py，旧记录没有）。
  fixed_score?: number | null;
  agent_score?: number | null;
  // 前端补上的：这次评测的配置（检索参数、改写缓存），给模式卡片显示。
  run_config?: EvalConfig;
};
