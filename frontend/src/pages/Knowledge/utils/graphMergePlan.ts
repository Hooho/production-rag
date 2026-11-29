import type {
  GraphReviewChoice,
  GraphReviewEntity,
  GraphReviewReport,
} from "../../../types/api/graphReviews";
import { diffPlan } from "./graphReviewDiff";

type Group = NonNullable<
  GraphReviewReport["judgments"][number]["decision"]
>["groups"][number];
type Entity = GraphReviewEntity;
export type Decision = "approved" | "rejected" | undefined;

// 每条建议的人工决定（只看 decisions；旧流程的 approved_ids 不再沿用，重新检查后按新规则决定）。
export function decisionsOf(report: GraphReviewReport) {
  const result: Record<string, Decision> = {};
  for (const [id, item] of Object.entries(report.decisions ?? {}))
    result[id] = item.decision;
  return result;
}

// 待处理的建议条数（模型建议合并、还没批准也没否决的）。
export function pendingCount(report: GraphReviewReport) {
  const decisions = report.decisions ?? {};
  return (report.judgments ?? []).reduce(
    (sum, item) =>
      sum +
      (item.status === "completed"
        ? (item.decision?.groups ?? []).filter(
            (_, index) => !decisions[`${item.candidate_id}:${index}`],
          ).length
        : 0),
    0,
  );
}

// 和后端 review.proposals 同一规则：模型给的建议「组号:序号」，人工添加的「m1:0」。
export function proposalsOf(report: GraphReviewReport) {
  const result = new Map<string, Group>();
  for (const judgment of report.judgments)
    if (judgment.status === "completed")
      judgment.decision?.groups.forEach((group, index) =>
        result.set(`${judgment.candidate_id}:${index}`, group),
      );
  for (const item of report.manual ?? []) result.set(`${item.id}:0`, item);
  return result;
}

// 报告里能看到的全部实体卡片：候选组里的，加上人工合并时搜出来加入的。
export function entityMap(report: GraphReviewReport) {
  const result = new Map<string, Entity>();
  for (const candidate of report.scan?.candidates ?? [])
    for (const item of candidate.entities) result.set(item.id, item);
  for (const [id, item] of Object.entries(report.manual_entities ?? {}))
    if (!result.has(id)) result.set(id, item);
  return result;
}

// 和后端 review.components 同一规则：共享实体的已批准建议连成一个合并结果；key 取组内字典序最小的建议编号。
export function mergeComponents(report: GraphReviewReport, approved: string[]) {
  const chosen = new Map<string, Group>();
  for (const [id, group] of proposalsOf(report))
    if (approved.includes(id)) chosen.set(id, group);
  const parents = new Map<string, string>();
  const root = (key: string): string => {
    if (!parents.has(key)) parents.set(key, key);
    let value = key;
    while (parents.get(value) !== value) value = parents.get(value)!;
    return value;
  };
  for (const group of chosen.values())
    for (const key of group.ids.slice(1))
      parents.set(root(key), root(group.ids[0]));
  const buckets = new Map<string, string[]>();
  for (const [id, group] of chosen) {
    const key = root(group.ids[0]);
    buckets.set(key, [...(buckets.get(key) ?? []), id]);
  }
  return [...buckets.values()]
    .map((ids) => {
      ids.sort();
      const options: GraphReviewChoice[] = [];
      for (const id of ids) {
        const { name, type } = chosen.get(id)!;
        if (!options.some((item) => item.name === name && item.type === type))
          options.push({ name, type });
      }
      return {
        key: ids[0],
        proposalIds: ids,
        entityIds: [...new Set(ids.flatMap((id) => chosen.get(id)!.ids))],
        options,
      };
    })
    .sort((a, b) => (a.key < b.key ? -1 : 1));
}

export type MergeResult = ReturnType<typeof mergeComponents>[number];

// 搜全文档实体：搜索框 + 结果卡片，每张卡片的按钮由调用方给。两个人工合并浮窗共用。

// 正在执行的是哪个操作：只给被点的那个按钮显示加载图标（AGENTS.md「前端交互约束 · 加载状态」）。
export function decideKey(
  ids: string[],
  decision: Decision | null | undefined,
) {
  return `decide:${ids.join(",")}:${decision ?? "undo"}`;
}

// 现在要写入的合并和上次写入的对比。没有变化（实体、名字都一样，也不用选名字）的不需要再确认；
// changes 是这次写入会改变图谱的地方：变化的结果 + 撤掉的旧结果。
export function planChanges(
  report: GraphReviewReport,
  approved: string[],
  choices: Record<string, GraphReviewChoice>,
) {
  const groups = mergeComponents(report, approved);
  const { diffs, dropped } = diffPlan(
    groups.map((group) => ({
      entityIds: group.entityIds,
      naming:
        group.options.length === 1 ? group.options[0] : choices[group.key],
    })),
    report.applied?.groups ?? [],
  );
  const unchanged = groups.map(
    (group, index) =>
      diffs[index].change.kind === "same" &&
      !diffs[index].rename &&
      (group.options.length === 1 || !!choices[group.key]),
  );
  const changes = unchanged.filter((value) => !value).length + dropped.length;
  return { groups, diffs, dropped, unchanged, changes };
}

// 每个实体现在在第 4 步的哪个合并结果里。
export function ownersOf(groups: MergeResult[]) {
  const owners = new Map<string, MergeResult>();
  for (const item of groups)
    for (const id of item.entityIds) owners.set(id, item);
  return owners;
}
export const ownerName = (item: MergeResult) =>
  item.options[0]?.name || item.entityIds[0];
