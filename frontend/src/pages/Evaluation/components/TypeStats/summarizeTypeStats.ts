export type TypeStat = {
  type: string;
  count: number;
  passed: number;
  fixed_passed?: number;
  agent_passed?: number;
  // 证据命中：一共几条证据、两边各命中几条（旧记录没有）。
  evidence_total?: number;
  fixed_hits?: number;
  agent_hits?: number;
  fixed_direct?: number;
  fixed_extension?: number;
  agent_direct?: number;
  agent_extension?: number;
  // 两边每题得分的平均（规则见 score.ts，旧记录没有）。
  fixed_score?: number;
  agent_score?: number;
  // 平均交给模型的资料：段数和约多少 token。
  fixed_material_count?: number;
  fixed_material_tokens?: number;
  agent_material_count?: number;
  agent_material_tokens?: number;
};

export function summarizeTypeStats(stats: TypeStat[]): TypeStat {
  // 合计行的得分按题数加权平均（每道题分量一样）。
  const weighted = (
    key:
      | "fixed_score"
      | "agent_score"
      | "fixed_material_count"
      | "fixed_material_tokens"
      | "agent_material_count"
      | "agent_material_tokens",
  ) => {
    const rows = stats.filter((row) => row[key] !== undefined);
    const count = rows.reduce((value, row) => value + row.count, 0);
    return count
      ? rows.reduce((value, row) => value + (row[key] ?? 0) * row.count, 0) /
          count
      : undefined;
  };
  const sum = (key: keyof TypeStat) =>
    stats.some((row) => row[key] !== undefined)
      ? stats.reduce((value, row) => value + (Number(row[key]) || 0), 0)
      : undefined;
  return {
    type: "合计",
    count: sum("count") ?? 0,
    passed: sum("passed") ?? 0,
    fixed_passed: sum("fixed_passed"),
    agent_passed: sum("agent_passed"),
    evidence_total: sum("evidence_total"),
    fixed_hits: sum("fixed_hits"),
    agent_hits: sum("agent_hits"),
    fixed_direct: stats.every((row) => row.fixed_direct !== undefined)
      ? sum("fixed_direct")
      : undefined,
    agent_direct: stats.every((row) => row.agent_direct !== undefined)
      ? sum("agent_direct")
      : undefined,
    fixed_extension: stats.every((row) => row.fixed_extension !== undefined)
      ? sum("fixed_extension")
      : undefined,
    agent_extension: stats.every((row) => row.agent_extension !== undefined)
      ? sum("agent_extension")
      : undefined,
    fixed_score: weighted("fixed_score"),
    agent_score: weighted("agent_score"),
    fixed_material_count: weighted("fixed_material_count"),
    fixed_material_tokens: weighted("fixed_material_tokens"),
    agent_material_count: weighted("agent_material_count"),
    agent_material_tokens: weighted("agent_material_tokens"),
  };
}
