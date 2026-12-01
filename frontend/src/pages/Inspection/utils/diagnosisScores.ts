import type { InspectionDiagnosis } from "../../../types/api/inspectionDetails";

// 诊断结果：每个问题用一句话说明重新检索看到了什么、为什么得出这个结论。
// 原来只列"提问人可见范围最高分 0.01 · 全库最高分 0.01"，不知道分数代表什么、多少才算够。
// 分数落在哪一段：达标（≥ 阈值）、接近（≥ 阈值 × 「差一点就找到」的比例）、沾边（≥ 超出范围分数线）、无关。
// 原来的说明按类别套固定模板，比如全库最高 0.69 分也一律说「知识库里没有，需要补文档」，其实已经接近 0.85 的要求，
// 更可能是表述不同或权限问题；现在按分数段换说法，并写出差多少分。
type ScoreLimits = {
  min_score: number;
  near_miss: number;
  out_of_scope: number;
};
type Band = "pass" | "close" | "weak" | "none";
export function bandOf(value: number | null, limits: ScoreLimits): Band {
  const score = value ?? 0;
  if (score >= limits.min_score) return "pass";
  if (score >= limits.near_miss) return "close";
  if (score >= limits.out_of_scope) return "weak";
  return "none";
}

export function diagnosisSentence(
  item: InspectionDiagnosis["questions"][number],
  limits: ScoreLimits,
) {
  const score = (value: number | null) => (value ?? 0).toFixed(2);
  const gap = (value: number | null) =>
    (limits.min_score - (value ?? 0)).toFixed(2);
  const pass = `要达到 ${limits.min_score.toFixed(2)} 才算相关，满分 1`;
  const who = item.owner;
  const userBand = bandOf(item.user_top, limits);
  const fullBand = bandOf(item.full_top, limits);
  switch (item.category) {
    case "routing":
      return `问题提到了「${item.routing?.data_types.join("、")}」，像是在查业务数据，但现在仍会被分到${item.routing?.route_label ?? "知识库检索"}，不会去查数据库。`;
    case "answerable":
      if (item.rerouted)
        return `问题提到了「${item.routing?.data_types.join("、")}」，按现在的分流规则会分到数据查询，不再去知识库检索。`;
      return `现在按 ${who} 的权限重新检索，能找到相关资料（最相关的一段得分 ${score(item.user_top)}，${pass}），这个问题已经能答。`;
    case "permission":
      return `${who} 能看到的资料里最高只有 ${score(item.user_top)} 分，但整个知识库里有 ${score(item.full_top)} 分的资料，在下面这份文档里，${who} 没有权限看到（${pass}）。`;
    case "retrieval":
      if (userBand === "close")
        return `${who} 能看到的资料里最相关的一段 ${score(item.user_top)} 分，只差 ${gap(item.user_top)} 分就达到要求（${pass}）。资料很可能就在这里，只是问法和文档的说法不一样，看下面这段能不能回答。`;
      return `用户反馈过「资料里有却说找不到」，但 ${who} 能看到的资料里最高只有 ${score(item.user_top)} 分（${pass}）。如果资料确实在，多半是用了不同的叫法（同义词、简称），需要在文档里补上用户的说法。`;
    case "content":
      if (fullBand === "close")
        return `全库最接近的一段 ${score(item.full_top)} 分，差 ${gap(item.full_top)} 分达到要求，但 ${who} 看不到这份文档（${pass}）。先看下面这段能不能回答：能回答就是权限加表述的问题，不一定要补文档。`;
      return `整个知识库里和这个问题最相关的资料只有 ${score(item.full_top)} 分，只是沾边（${pass}），知识库里大概率没有能回答它的内容，需要补文档。`;
    case "out_of_scope":
      return `整个知识库里和这个问题最相关的资料只有 ${score(item.full_top)} 分（${pass}），几乎没有任何沾边的内容，多半是和业务无关的问题。`;
    default:
      return item.reason ?? "无法判断。";
  }
}

// 系统问题的验证结果：巡检时（或管理员手动）用最近一条记录的原问题、以原提问人身份重新提问，看还会不会出错或被拦截。
