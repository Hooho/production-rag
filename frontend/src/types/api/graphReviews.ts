export type GraphReviewReport = {
  build_id: string;
  // queued 排队 / running 模型判断中 / stopped 已停止（可以继续）/ ready 可以逐条决定 / rewriting 正在重写图谱 / failed / idle 未开始
  status: string;
  // 这次检查开始的时间（进度条算已用时间）。
  started?: string;
  // 前面的检查步骤写入了新结果，这一步需要重新检查。
  stale?: boolean;
  error?: string;
  // 这次检查用的提示词版本（graph_review@v2）和全文；检查开始时定下，之后改提示词要「重新检查」才用新版本。
  prompt_tag?: string;
  system_prompt?: string;
  // 上次「按确认结果重写图谱」应用到图谱上的合并结果；之后每次写入图谱都按它应用。
  applied?: {
    groups: (GraphReviewChoice & {
      key: string;
      ids: string[];
      proposal_ids: string[];
      reason: string;
    })[];
    approved_ids: string[];
    by: string;
    at: string;
    records:
      | {
          id: string;
          status: string;
          name: string;
          type: string;
          from_names?: string[];
          mention_count?: number;
          relation_count?: number;
          type_corrections?: number;
          proposal_ids?: string[];
          reason: string;
        }[]
      | null;
  };
  approved_by?: string;
  approved_at?: string;
  approved_ids?: string[];
  resolutions?: Record<string, GraphReviewChoice>;
  // 人工逐条（或批量）记录的决定，「完成确认」时统一执行；键是建议编号「组号:序号」。
  decisions?: Record<
    string,
    { decision: "approved" | "rejected"; by: string; at: string }
  >;
  // 人工添加的合并（m1、m2……），添加即批准，提案编号是「m1:0」；manual_entities 是它们用到的实体卡片。
  manual?: {
    id: string;
    ids: string[];
    name: string;
    type: string;
    reason: string;
    by: string;
    at: string;
  }[];
  manual_entities?: Record<string, GraphReviewEntity>;
  scan?: {
    duration_ms?: number;
    status: string;
    entity_count: number;
    candidate_count: number;
    // 怎么找出候选：用哪个向量模型、拿什么文字算、门槛多少。旧报告没有。
    method?: {
      embedding: { mode: string; model: string; semantic: boolean } | null;
      text_format: string;
      metric: string;
      grouping?: string;
      top_k: number;
      min_similarity: number;
      max_group_size?: number;
      max_groups?: number;
      max_pairs?: number;
      error?: string;
    };
    stats?: {
      same_name: number;
      similar: number;
      total?: number;
      similar_total?: number;
    };
    candidates: {
      id: string;
      kind?: "same_name" | "similar";
      similarity?: number;
      similarity_max?: number;
      texts?: string[];
      // 组里两两的相似度：[第几个实体, 第几个实体, 分数]
      pairs?: [number, number, number][];
      ranks?: number[];
      reason: string;
      entities: GraphReviewEntity[];
    }[];
  };
  judgments: {
    candidate_id: string;
    status: string;
    error?: string;
    duration_ms?: number;
    input_tokens?: number;
    output_tokens?: number;
    prompt?: { role: string; content: string }[];
    raw_output?: string;
    decision?: {
      groups: { ids: string[]; name: string; type: string; reason: string }[];
      separate_reason?: string;
      // 模型单独列出（只有一个编号）的实体：视为不合并。
      ignored?: string[];
    };
  }[];
  // 旧流程的执行结果（新流程看 applied.records）。
  execution?: {
    status: string;
    records: {
      id: string;
      status: string;
      name: string;
      type: string;
      reason: string;
      mention_count?: number;
      from_names?: string[];
      type_corrections?: number;
      relation_count?: number;
      entity_id?: string;
      proposal_ids?: string[];
    }[];
  };
};

export type GraphReviewChoice = { name: string; type: string };

// 二次检查里的一个实体：编号在重写图谱后保持不变。
export type GraphReviewEntity = {
  id: string;
  names: string[];
  types: string[];
  descriptions: string[];
  evidence: { chunk_id: string; text: string }[];
};
