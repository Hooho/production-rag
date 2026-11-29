import { Tag } from "../../../../components/Tag/Tag";
import type {
  GraphReviewChoice,
  GraphReviewReport,
} from "../../../../types/api/graphReviews";
import type { Tone } from "../../../../types/tags";
import type { PlanDiff } from "../../utils/graphReviewDiff";
import {
  decideKey,
  entityMap,
  planChanges,
  type MergeResult,
} from "../../utils/graphMergePlan";

const loadingClass = (on: boolean) => (on ? " is-loading" : "");

// 第 4 步「确认」的内容：已批准的建议按实际结果合起来；连在一起且名字不一致的，必须先选一个。
// 和上次已写入的对比（规则见 graphReviewDiff）：每条标出不变/新增/扩大/缩小/接成/拆出/改名，
// 只有和现在任何一条都不重叠的旧结果才单独列为「撤掉」（结果只取决于现在批准了哪些）。
export function MergePlan({
  report,
  approved,
  choices,
  onChoose,
  onRemove,
  onView,
  busy = false,
  loading = null,
}: {
  report: GraphReviewReport;
  approved: string[];
  choices: Record<string, GraphReviewChoice>;
  onChoose: (key: string, choice: GraphReviewChoice) => void;
  // 打开「加入新实体」浮窗；传结果里的一个实体编号（结果的 key 加实体后可能变）。
  onView?: (entityId: string) => void;
  // 移除一个合并结果：撤销它对应的批准，建议回到第 3 步「待处理」。
  onRemove?: (proposalIds: string[]) => void;
  busy?: boolean;
  loading?: string | null;
}) {
  const entities = entityMap(report);
  const label = (ids: string[]) =>
    ids.map((id) => entities.get(id)?.names[0] ?? id).join("、");
  const { groups, diffs, dropped, unchanged, changes } = planChanges(
    report,
    approved,
    choices,
  );
  const changeTag = ({ change, rename }: PlanDiff) => {
    const tags: [string, Tone, string?][] = [];
    if (change.kind === "new") tags.push(["新增", "info"]);
    if (change.kind === "same") tags.push(["已在图谱中", "neutral"]);
    if (change.kind === "grow")
      tags.push([`扩大：+${label(change.added)}`, "info"]);
    if (change.kind === "shrink")
      tags.push([`缩小：−${label(change.removed)}（拆出）`, "warning"]);
    if (change.kind === "adjust")
      tags.push([
        `调整：+${label(change.added)}，−${label(change.removed)}（拆出）`,
        "warning",
      ]);
    if (change.kind === "join")
      tags.push([
        `合并了 ${change.sources.length} 个已有结果${change.added.length ? `，+${label(change.added)}` : ""}`,
        "info",
        change.sources.map(label).join(" ／ "),
      ]);
    if (change.kind === "split")
      tags.push([`从 ${label(change.source)} 拆出`, "warning"]);
    if (rename)
      tags.push([
        `改名：${rename.from.name}（${rename.from.type}）→ ${rename.to.name}（${rename.to.type}）`,
        "accent",
      ]);
    return tags.map(([text, tone, title]) => (
      <Tag key={text} size="sm" tone={tone} title={title}>
        {text}
      </Tag>
    ));
  };
  if (groups.length === 0 && dropped.length === 0)
    return (
      <p className="graph-note">还没有批准任何合并建议，去第 3 步决定。</p>
    );
  const kept = groups.filter((_, index) => unchanged[index]);
  const renderGroup = (group: MergeResult) => {
    const index = groups.indexOf(group);
    const choice = choices[group.key];
    return (
      <li key={group.key}>
        <span>
          {label(group.entityIds)}
          <span className="gr-arrow">→</span>
          {group.options.length === 1 ? (
            <strong>
              {group.options[0].name}（{group.options[0].type}）
            </strong>
          ) : (
            <span className="gr-choose">
              <span className="gr-warn-inline">名字不一致，请选一个：</span>
              {group.options.map((option) => (
                <label key={`${option.name}|${option.type}`}>
                  <input
                    type="radio"
                    name={`gr-choice-${group.key}`}
                    checked={
                      choice?.name === option.name &&
                      choice?.type === option.type
                    }
                    onChange={() => onChoose(group.key, option)}
                  />
                  {option.name}（{option.type}）
                </label>
              ))}
            </span>
          )}
          {changeTag(diffs[index])}
          {onView && (
            <button
              type="button"
              className="link-button gr-view"
              title="看这个结果里的实体，搜索别的实体加进来"
              onClick={() => onView(group.entityIds[0])}
            >
              加入新实体
            </button>
          )}
          {onRemove && (
            <button
              type="button"
              className={`link-button gr-remove${loadingClass(loading === decideKey(group.proposalIds, null))}`}
              disabled={busy}
              title="撤销对应建议的批准，回到第 3 步待处理；写入后不会合并"
              onClick={() => onRemove(group.proposalIds)}
            >
              移除
            </button>
          )}
        </span>
        {group.proposalIds.length > 1 && (
          <small>
            来自 {group.proposalIds.length} 条建议：
            {group.proposalIds
              .map((id) =>
                id.startsWith("m")
                  ? `人工 ${id.split(":")[0]}`
                  : `#${id.split(":")[0]}`,
              )
              .join("、")}
          </small>
        )}
      </li>
    );
  };
  return (
    <>
      {changes === 0 ? (
        <p className="graph-note">和上次写入相比没有新改动，不需要再写入。</p>
      ) : (
        <ol className="gr-plan">
          {groups.filter((_, index) => !unchanged[index]).map(renderGroup)}
          {dropped.map((old) => (
            <li key={`drop-${old.key}`} className="gr-dropped">
              <span>
                {label(old.ids)}
                <span className="gr-arrow">→</span>
                <s>
                  {old.name}（{old.type}）
                </s>
                <Tag size="sm" tone="warning">
                  撤掉：写入后拆开
                </Tag>
              </span>
            </li>
          ))}
        </ol>
      )}
      {kept.length > 0 && (
        <details className="gr-kept">
          <summary>已写入图谱、没有变化的 {kept.length} 个合并</summary>
          <ol className="gr-plan">{kept.map(renderGroup)}</ol>
        </details>
      )}
    </>
  );
}
