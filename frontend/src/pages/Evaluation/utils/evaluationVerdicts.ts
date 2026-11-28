import type { EvalQuestion } from "../../../dao/evalQuestions";
import { questionScore } from "../../../score";

// 一道题 Agent 的结果：能回答的题看计分项拿到多少；无法回答的题看有没有拿到资料（拿到了就可能硬凑答案）。
export function agentVerdict(question: EvalQuestion) {
  const agent = question.agent;
  if (!agent) return { key: "none", label: "—" };
  if (agent.status !== "completed") return { key: "bad", label: "运行失败" };
  if (!question.answerable)
    return agent.returned === 0
      ? { key: "good", label: "没拿到资料 · 100 分" }
      : { key: "warn", label: `拿到 ${agent.returned} 段 · -20 分` };
  // 写出拿到几个计分项：「命中 3 / 3」「部分 1 / 3」「未命中 0 / 3」。
  const total = agent.evidence.length || question.evidence_count;
  const found = agent.evidence.length
    ? agent.evidence.filter((item) => item.found).length
    : Math.round((agent.recall ?? 0) * total);
  return countVerdict(found, total);
}

// 后面带上这题的得分（规则见 score.ts）。
function countVerdict(found: number, total: number) {
  const score = questionScore(true, found, total);
  const count = `${found} / ${total}${score === null ? "" : ` · ${score} 分`}`;
  if (total > 0 && found >= total)
    return { key: "good", label: `命中 ${count}` };
  if (found > 0) return { key: "warn", label: `部分 ${count}` };
  return { key: "bad", label: `未命中 ${count}` };
}

// 一道题的检索词是谁给的。
export function rewriteLabel(question: {
  rewrite?: EvalQuestion["rewrite"];
  query_source?: string;
}) {
  const classifier = question.rewrite?.classifier ?? question.query_source;
  if (classifier === "llm")
    return question.rewrite?.cached
      ? "大模型改写（来自改写缓存）"
      : "大模型改写";
  if (classifier === "small_model")
    return "本地小模型只分类不改写，用原问题检索";
  if (classifier === "rewrite_cache") return "来自改写缓存";
  // 没用上大模型：写出原因（大模型调用失败、输出格式不对、命中规则……），这时只用原问题检索一路。
  const reason = question.rewrite?.fallback_reason;
  return reason
    ? `没用上大模型改写：${reason}，只用原问题检索`
    : "没用上大模型改写，只用原问题检索（这次评测没记原因）";
}

export function fixedVerdict(question: EvalQuestion) {
  if (!question.stages) return { key: "none", label: "—" };
  if (!question.answerable)
    return question.returned === 0 || question.cleared
      ? {
          key: "good",
          label: `${question.cleared ? "被清空，没拿到资料" : "没拿到资料"} · 100 分`,
        }
      : {
          key: "warn",
          label: `拿到 ${question.sufficiency?.source_count ?? question.returned} 段 · -20 分`,
        };
  // 被充分性判断清空：模型什么资料都拿不到。
  if (question.cleared)
    return {
      key: "bad",
      label: `被清空 0 / ${question.evidence_count} · ${questionScore(true, 0, question.evidence_count)} 分`,
    };
  // 和 Agent 比较时按「最终交给模型的资料」（含父块扩展、补充检索）算；旧记录没有，用过滤后 Recall。
  const recall = question.given_recall ?? question.stages.final.recall ?? 0;
  const total = question.evidence_count;
  return countVerdict(question.given_hits ?? Math.round(recall * total), total);
}
