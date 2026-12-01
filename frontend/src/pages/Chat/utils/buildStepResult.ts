import type { AnswerContext } from "../types/answerContext";
import { normalizeModelFields, sortFields } from "./stepResultFields";
import { routeSummary } from "./routeSummary";
import {
  DEFAULT_INPUT_RULES,
  DEFAULT_OUTPUT_CHECKS,
  guardConclusion,
  outputGuardConclusion,
} from "./guardStepResult";
import { sufficiencyConclusion } from "./sufficiencyConclusion";

export function buildStepResult(
  raw: Record<string, unknown>,
  detail?: string,
  order?: string[],
) {
  const normalized = normalizeModelFields(raw);
  const result: Record<string, unknown> = detail ? { step_detail: detail } : {};
  for (const [key, value] of Object.entries(normalized)) {
    if (key !== "purpose" && key !== "process_purpose") result[key] = value;
  }
  // 以前"读取 Memory"没有 ai_memory_sent 时补一行"未保存模型实际输入"；现在发送的记忆记在实际调用模型的步骤里，不再补。
  // stats 与检索诊断重复、total_duration_ms 已显示在标题栏，数据仍保存（追踪摘要要用），这里不单独显示。
  // 有识别过程时，最终意图、置信度、分类器、模型名和调用方式都已经写在标"采纳"的那一环里，不再单独显示；
  // 数据仍保存（追踪摘要要用）。前一版保存的记录里这些字段还在，这里一并隐藏。
  const traced = Object.hasOwn(result, "trace");
  const tracedHidden = new Set([
    "intent",
    "confidence",
    "classifier",
    "model_called",
    "call_method",
  ]);
  // 检索充分性判断：以前直接列出 checked、verdict、missing、refused、retried、judgements 等英文原始字段，
  // 看不出判断了什么、为什么没补充检索、最后怎么处理。现在整理成"判断过程 + 结论"，原始字段不再单独显示（数据照常保存）。
  const judged = Array.isArray(result.judgements) && result.checked === true;
  const judgedHidden = new Set([
    "checked",
    "verdict",
    "missing",
    "refused",
    "retried",
    "retry_query",
    "retry_used",
    "judgements",
    "model_called",
    "call_method",
  ]);
  // 回答步骤：以前"各次模型调用收到的上下文"只列出滚动摘要和两个问题，看不出两者什么关系；
  // "本轮是否生成摘要""本轮模型输入消息数"又单独成行。现在合成一行"回答模型收到的对话历史"，
  // 按时间顺序写明：更早对话的摘要 → 最近几轮问答原文 → 本轮问题。原始字段照常保存，不再单独显示。
  // 输入安全检查：以前只有"是否拦截 false / 命中规则 无"，看不出查了什么。
  // 现在写成"检查结果"一句话，并列出检查的每类规则、是否命中；原始字段不再单独显示。
  const guarded =
    Object.hasOwn(result, "blocked") && Array.isArray(result.rules);
  // 输出安全检查：和输入安全检查同一种写法——"检查结果"一句话 + 检查的每一类、是否命中、怎么处理的。
  const outputGuarded = Array.isArray(result.issues);
  const guardedHidden = new Set([
    "blocked",
    "rules",
    "checked_rules",
    "process_method",
    "process_purpose",
  ]);
  // Router 分流：以前"分流结果 knowledge / 执行目标 / 判断依据 / 处理方式"四行各带含义说明，
  // 现在合成"分流到：知识问答 → 文档检索（DocumentSearchTool）"和"判断依据"两行，原始字段照常保存。
  const routed =
    typeof result.route === "string" && Object.hasOwn(result, "destination");
  const routedHidden = new Set([
    "route",
    "destination",
    "reason",
    "basis",
    "process_method",
    "step_detail",
  ]);
  // Query Rewrite：显示原问题、独立问题（写明有没有补全）、多路检索词（写明从不同角度检索）、处理方式（在意图识别中由谁改写）；
  // 不再显示通用的"含义 / 用途"，本步结果与标题重复也不显示。
  const queried =
    Object.hasOwn(result, "input_question") &&
    Object.hasOwn(result, "standalone_query");
  // 混合检索：模型和调用方式已经写进"检索过程"的对应环节，这两行不再单独显示。
  const diagnosed = Object.hasOwn(result, "diagnostics");
  // 组装模型上下文：以前 8 个零散数字各带"含义 / 用途"，看不出哪个数属于哪一块；
  // 现在写成"上下文组成"（摘要 → 最近问答 → 检索来源）和"记忆用量"（已用 / 上限 + 进度条）两行，原始字段照常保存。
  const assembled =
    Object.hasOwn(result, "memory_token_budget") &&
    Object.hasOwn(result, "source_count");
  const assembledHidden = new Set([
    "memory_token_budget",
    "estimated_memory_tokens",
    "recent_turns",
    "summary_characters",
    "keep_messages",
    "keep_tokens",
    "source_count",
    "source_characters",
    "memory_managed_by",
    "process_method",
    "recent_characters",
    "source_layout",
    "relation_count",
    "relation_characters",
    "relations",
    "relation_reason",
  ]);
  // 读取 Memory：以前 MySQL 历史、滚动摘要、Checkpoint 存储、Checkpoint 消息数各占一行，看不出哪些是完整记录、
  // 哪些是发给模型的记忆。现在分成"审计历史"（MySQL，完整记录，不发给模型）和"模型记忆"（Checkpoint，发给模型）两块。
  const memoryRead =
    Array.isArray(result.mysql_history) &&
    Object.hasOwn(result, "checkpoint_messages");
  const memoryHidden = new Set([
    "mysql_history_count",
    "mysql_history",
    "rolling_summary",
    "checkpoint_backend",
    "checkpoint_messages",
    "process_method",
    "redis_short_term",
    "memory_trigger_tokens",
    "memory_keep_messages",
    "memory_keep_tokens",
    "summary_model",
    "long_term_memory",
  ]);
  const answered = Object.hasOwn(result, "summary_updated");
  const answeredHidden = new Set([
    "ai_memory_sent",
    "summary_updated",
    "checkpoint_messages_before",
    "checkpoint_messages_sent",
    "memory_trigger_tokens",
    "current_question",
    "answer_context",
  ]);
  const filtered = sortFields(Object.entries(result), order).filter(
    ([key]) =>
      key !== "total_duration_ms" &&
      !(key === "stats" && Object.hasOwn(result, "diagnostics")) &&
      !(traced && tracedHidden.has(key)) &&
      !(judged && judgedHidden.has(key)) &&
      !(answered && answeredHidden.has(key)) &&
      !(guarded && guardedHidden.has(key)) &&
      !(
        outputGuarded &&
        (guardedHidden.has(key) || key === "issues" || key === "step_detail")
      ) &&
      // 输入安全检查和充分性判断已经有"检查结果""结论"，本步结果与之重复，不再显示。
      !(key === "step_detail" && (guarded || judged || queried)) &&
      !(diagnosed && (key === "model_called" || key === "call_method")) &&
      !(assembled && assembledHidden.has(key)) &&
      !(memoryRead && memoryHidden.has(key)) &&
      !(routed && routedHidden.has(key)),
  );
  let entries: Array<[string, unknown]> = judged
    ? [
        ["sufficiency_trace", result],
        ["sufficiency_conclusion", sufficiencyConclusion(result)],
        ...filtered,
      ]
    : filtered;
  if (memoryRead) {
    entries = [...entries, ["audit_history", result], ["model_memory", result]];
    if (result.redis_short_term)
      entries.push(["short_state", result.redis_short_term]);
    if (Array.isArray(result.long_term_memory))
      entries.push(["long_memory", result.long_term_memory]);
  }
  if (assembled)
    entries = [...entries, ["context_parts", result], ["memory_usage", result]];
  if (routed)
    entries = [
      ["route_summary", routeSummary(result)],
      ["route_basis", result.basis ?? result.reason],
      ...entries,
    ];
  if (guarded) {
    const data = {
      ...result,
      checked_rules: result.checked_rules ?? DEFAULT_INPUT_RULES,
    };
    entries = [
      ["guard_conclusion", guardConclusion(data)],
      ["guard_rules", data],
      ...entries,
    ];
  }
  if (outputGuarded) {
    const hits = (result.issues as Array<Record<string, unknown>>).map(
      (issue) => ({ rule: issue.type, text: issue.text }),
    );
    const mapped = {
      rules: hits,
      checked_rules: result.checked_rules ?? DEFAULT_OUTPUT_CHECKS,
    };
    entries = [
      ["guard_conclusion", outputGuardConclusion(mapped)],
      ["guard_rules", mapped],
      ...entries,
    ];
  }
  // 回答模型收到的资料放在对话历史前面：系统说明后面先拼资料，对话历史作为历史消息发送。
  const answerRows: Array<[string, unknown]> = [];
  if (
    answered &&
    result.answer_context &&
    typeof result.answer_context === "object"
  )
    // 回答里引用了哪些编号：图谱关系里被引用的标「已引用」。
    answerRows.push([
      "answer_sources",
      {
        ...(result.answer_context as AnswerContext),
        cited:
          (result.citation_check as { cited?: string[] } | undefined)?.cited ??
          [],
      },
    ]);
  if (
    answered &&
    Array.isArray(result.ai_memory_sent) &&
    result.ai_memory_sent.length > 0
  )
    answerRows.push(["answer_history", result]);
  if (answerRows.length > 0) {
    const index = entries.findIndex(([key]) => key === "prompt_version");
    entries =
      index < 0
        ? [...entries, ...answerRows]
        : [...entries.slice(0, index), ...answerRows, ...entries.slice(index)];
  }
  return { entries, queried, result };
}
