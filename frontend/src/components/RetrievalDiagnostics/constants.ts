export const METHOD_LABELS: Record<string, string> = {
  dense: "向量",
  keyword: "关键词",
  graph: "图检索",
};
export const RAW_SCORE_LABELS: Record<string, string> = {
  dense: "语义相似度",
  keyword: "BM25",
  graph: "关系相似度",
};

export const STATUS_INFO: Record<
  string,
  { icon: string; label: string; hint: string }
> = {
  returned: {
    icon: "✓",
    label: "已返回",
    hint: "通过相关性阈值，作为来源交给回答模型",
  },
  // 并入父块的分片：内容已经在上一条来源里，不单独成源，也不占返回名额。
  merged: {
    icon: "⇢",
    label: "已并入",
    hint: "和上一条命中在同一小节，内容已并入那条来源，不单独成源",
  },
  // 去向列展示最终处理结果；用“被过滤排除”说明它没有进入来源，而不是只暴露内部数量限制。
  beyond_budget: {
    icon: "…",
    label: "预算不足",
    hint: "原始分片超出剩余原文 token 预算，未单独入选",
  },
  beyond_limit: {
    icon: "…",
    label: "被过滤排除",
    hint: "排序靠后，超过最多返回数量，因此未作为来源返回",
  },
  filtered_low_score: {
    icon: "✕",
    label: "低于阈值",
    hint: "重排相关概率低于阈值，被丢弃",
  },
  in_pool: { icon: "·", label: "候选池", hint: "进入了重排候选池" },
  not_in_pool: {
    icon: "–",
    label: "未进重排",
    hint: "RRF 名次不在候选池内（只被图找到的：超过按图名次进重排的上限），没有交给重排模型",
  },
};

// 候选明细每页六条：表格在弹窗里自己上下滚，表头吸在框顶，分页翻得少一点。
export const DIAGNOSTICS_PAGE_SIZE = 6;
