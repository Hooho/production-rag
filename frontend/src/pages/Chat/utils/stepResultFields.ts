// 历史记录里的旧格式把模型信息分成"模型调用：是 / 模型名称 / 模型类型"三行，没调用模型时还显示"否 / 无 / 无"。
// 统一转换成新格式：调用了模型只显示一行"模型调用：名称（类型）"；没调用模型时去掉模型字段，改称处理方式和处理目的。
export function normalizeModelFields(result: Record<string, unknown>) {
  if (!("model_name" in result) && !("model_type" in result)) return result;
  const normalized: Record<string, unknown> = {};
  const called = String(result.model_called ?? "");
  for (const [key, value] of Object.entries(result)) {
    if (key === "model_name" || key === "model_type") continue;
    if (called.startsWith("否") || called === "") {
      if (key === "model_called") continue;
      if (key === "call_method") {
        normalized.process_method = value;
        continue;
      }
      if (key === "purpose") {
        normalized.process_purpose = value;
        continue;
      }
    }
    if (key === "model_called" && called.startsWith("是")) {
      // 旧的检索步骤把向量和重排写在一起（"向量：…；重排：…"），类型也是组合说明，这时只显示模型名称。
      const kind = called.includes("；")
        ? ""
        : String(result.model_type ?? "").replace("（LLM）", "");
      normalized.model_called = kind
        ? `${String(result.model_name)}（${kind}）`
        : String(result.model_name);
      continue;
    }
    normalized[key] = value;
  }
  return normalized;
}

// 步骤的处理目的（调用模型的步骤叫 purpose，没调用模型的叫 process_purpose）。
// 以前处理目的放在展开后的最后一行，标题下面是本步结果；现在标题下面直接写这一步是做什么的，
// 本步结果挪到展开后的第一行"本步结果"。旧记录同样适用。
export function stepPurpose(result?: Record<string, unknown>) {
  const value = result?.process_purpose ?? result?.purpose;
  return typeof value === "string" && value.trim() ? value : undefined;
}

// 把结构化结果转为适合人阅读的键值行；detail 是原来标题下面的本步结果，传入时作为第一行显示。
// 字段排序：有 field_order（后端记录的原始顺序）时按它排；旧记录没有，MySQL 读回来的顺序是按键名长度排的，
// 这时至少把处理方式、模型、Token 这类通用信息固定放在最后，其余保持读到的顺序。
const FIELD_ALIASES: Record<string, string> = {
  process_method: "call_method",
  process_purpose: "purpose",
};
const FIELD_TAIL = [
  "process_method",
  "model_called",
  "call_method",
  "token_usage",
  "prompt_version",
];

export function sortFields(
  entries: Array<[string, unknown]>,
  order?: string[],
) {
  const rank = (key: string) => {
    if (key === "step_detail") return -1;
    if (order) {
      const index =
        order.indexOf(key) >= 0
          ? order.indexOf(key)
          : order.indexOf(FIELD_ALIASES[key] ?? "");
      return index >= 0 ? index : order.length;
    }
    const tail = FIELD_TAIL.indexOf(key);
    return tail >= 0 ? 1000 + tail : 0;
  };
  return entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => rank(a.entry[0]) - rank(b.entry[0]) || a.index - b.index)
    .map((item) => item.entry);
}
