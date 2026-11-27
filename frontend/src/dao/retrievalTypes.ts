// 放进回答上下文的图谱关系（G 编号），后端 app/tools/search.py 的 select_relations。
// 检索诊断里的 context_relations.items 也是这个结构，多了 status（放入 / 额度不够 / 没放）和 context_id。
export type ContextRelation = {
  id?: string | null;
  context_id?: string | null;
  status?: "context" | "beyond_budget" | "off";
  relation_id: string;
  text: string;
  source: string;
  target: string;
  category: string;
  description?: string | null;
  evidence?: string | null;
  chunk_id?: string | null;
  document_id?: string | null;
  title?: string | null;
  version?: number | null;
  rerank_score?: number | null;
  rerank_rank?: number | null;
  tokens?: number | null;
  injection?: unknown[];
};
