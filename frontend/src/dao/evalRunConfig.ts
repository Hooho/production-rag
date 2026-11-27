import type {
  RuntimeSettingItem,
  RuntimeSettingValue,
} from "./runtimeSettings";
import type { EvalMode } from "./evalAgentResults";
import { request } from "./request";

export type EvalConfig = {
  split: string | null;
  // 统一配置（版本 2）的记录才有：2 = 检索方式（methods）按这组配置自己定；旧记录没有这个字段。
  version?: number;
  suites: string[];
  // 自建题集：选了哪些题集（此时 split 固定是 all）和当时的名字；旧记录的名字由后端按当前题集补上。
  suite_ids?: string[];
  suite_names?: string[];
  special?: {
    suites: { id: string; name: string }[];
    compare_memory?: boolean;
  };
  dataset_size?: number;
  rrf_k?: number;
  pool_size?: number;
  return_limit?: number;
  min_score?: number | null;
  reranked?: boolean;
  fusion?: string;
  methods?: string[];
  model_mode?: string;
  embedding_mode?: string;
  embedding_model?: string;
  rerank_model?: string;
  rerank_mode?: string;
  query_source?: string[];
  // 检索评测跑了哪些模式（旧记录没有，都是只跑固定流程）；agent 是 Agent 的运行配置。
  modes?: EvalMode[];
  agent?: {
    tool_budget: number;
    timeout: number;
    prompt_version: string;
    prompt_identity?: string;
    model: string | null;
    // Agent 单独的检索参数（旧记录没有，当时和固定流程共用）。
    rerank_min_score?: number;
    return_limit?: number;
    excellent_score?: number;
    parent_context?: boolean;
  };
  // 固定流程怎么跑的：name=full 是完整检索（改写 + 判断，旧记录没有，是规则检索词、只检索）。
  flow?: {
    name: string;
    intent_prompt: string;
    model: string;
    rewrite_cached: number;
    rewrite_fresh: number;
    sufficiency: boolean;
  };
  // 这次评测用的全部设置页参数（评测记录里比较「参数改过」用）。
  settings?: Record<string, unknown>;
  // 这次用的评测语料（标题、内容指纹；跑完后是导入情况）。旧记录也有（当时目录里的全部语料）。
  corpus?: {
    title: string;
    sha256?: string;
    status?: string;
    chunks?: number;
  }[];
};

// 评测运行参数：发起评测时可以单独指定的模型、运行参数和提示词版本，只对那一次评测生效（app/evaluation/params.py）。
// 分三组：common 两种模式都用，fixed 只有固定流程用，agent 只有 Agent 用。
export type EvalParamGroup = "common" | "fixed" | "agent";
export type EvalModelChoice = { provider: string; model?: string };
export type EvalParams = {
  llm?: EvalModelChoice;
  judge?: EvalModelChoice;
  settings?: Record<string, RuntimeSettingValue>;
  prompts?: Record<string, number>;
};
export type EvalEffective = {
  llm?: { provider: string; model: string; base_url?: string };
  judge?: { provider: string; model: string };
  settings?: Record<string, RuntimeSettingValue>;
  prompts?: Record<string, string>;
};
export type EvalParamOptions = {
  groups: { key: EvalParamGroup; label: string }[];
  settings: (RuntimeSettingItem & { eval: EvalParamGroup })[];
  llm: {
    enabled: boolean;
    current: { provider: string; model: string };
    profiles: {
      provider: string;
      model: string;
      base_url: string;
      is_active: boolean;
    }[];
  };
  prompts: {
    id: string;
    label: string;
    eval: EvalParamGroup;
    active_version: number;
    active_label: string;
    versions: { version: number; label: string; note: string }[];
  }[];
};

// 一次评测跑多组配置（app/evaluation/batch.py）：每组就是一份完整的发起表单，按顺序各跑一遍，放进同一份批次报告。
export type EvalLaunchBody = {
  version?: 1 | 2;
  mode?: EvalMode;
  methods?: ("dense" | "keyword" | "graph")[];
  kind: "retrieval" | "generation" | "special";
  split?: string;
  suites?: string[];
  suite_ids?: string[];
  compare_memory?: boolean;
  modes: EvalMode[];
  corpus_ids: string[];
  params: EvalParams;
  label?: string;
};

export function getEvalParamOptions() {
  return request<EvalParamOptions>("/eval/params");
}
