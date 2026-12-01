import type { ReactNode } from "react";
import type { CheckStepName } from "../../../../../../types/api/graphChecks";
import { Tag } from "../../../../../../components/Tag/Tag";
import { text, type Item } from "../../checkItemDisplay";

const VERDICTS: Record<
  string,
  { label: string; tone: "success" | "warning" | "danger" }
> = {
  supported: { label: "原文支持", tone: "success" },
  partial: { label: "部分支持", tone: "warning" },
  unsupported: { label: "原文不支持", tone: "danger" },
};

export function CheckItemJudgment({
  step,
  item,
  value,
  edit,
  setEdit,
  editable,
}: {
  step: CheckStepName;
  item: Item;
  value: Record<string, unknown>;
  edit: Record<string, unknown> | null;
  setEdit: (value: Record<string, unknown> | null) => void;
  editable: boolean;
}): ReactNode {
  if (step === "glean") {
    const entities =
      (value.entities as {
        name: string;
        type: string;
        description?: string;
      }[]) ?? [];
    const relations =
      (value.relations as {
        source: string;
        target: string;
        description?: string;
        evidence?: string;
      }[]) ?? [];
    // 程序过滤：只有真的去掉了东西才显示，用引用样式写明查了什么、去掉了什么。
    const dropped =
      (value.dropped as
        | { kind?: string; name: string; reason: string }[]
        | undefined) ?? [];
    const droppedCount = Number(value.dropped_count ?? dropped.length);
    const droppedNote = droppedCount > 0 && (
      <blockquote className="gc-filter-note">
        <strong>程序过滤（不调用模型）：去掉了 {droppedCount} 个</strong>
        <span>
          检查了：实体名字在不在这一片原文里；关系的起点、终点是不是实体，原文引用在不在这一片里，这两个实体之间是不是已经有关系。
        </span>
        <ul>
          {dropped.map((row, index) => (
            <li key={index}>
              {(row.kind ??
                (row.name.includes("→") ? "relation" : "entity")) === "relation"
                ? "关系"
                : "实体"}
              「{row.name}」：{row.reason}
            </li>
          ))}
          {droppedCount > dropped.length && (
            <li>还有 {droppedCount - dropped.length} 个没有列出</li>
          )}
        </ul>
      </blockquote>
    );
    if (!entities.length && !relations.length)
      return (
        <>
          <p>AI 没有找到漏掉的。</p>
          {droppedNote}
        </>
      );
    // 和关系表一样：起点 → 终点、AI 基于原文的总结用正常文字，只有原文引用是灰色小字。
    return (
      <div className="gc-glean">
        {entities.length > 0 && (
          <div className="gc-glean-row">
            <span className="gc-label">补实体</span>
            <span className="gc-chips">
              {entities.map((row) => (
                <Tag key={row.name} size="sm" plain hue>
                  {row.name}（{row.type}）
                </Tag>
              ))}
            </span>
          </div>
        )}
        {relations.length > 0 && (
          <div className="gc-glean-row">
            <span className="gc-label">补关系</span>
            <ul className="gc-relations">
              {relations.map((row, index) => (
                <li key={index}>
                  <strong>
                    {row.source} → {row.target}
                  </strong>
                  ：{row.description ?? ""}
                  {row.evidence && (
                    <small className="gc-quote">
                      {" "}
                      原文引用：「{row.evidence}」
                    </small>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {droppedNote}
      </div>
    );
  }
  if (step === "relation") {
    const verdict = VERDICTS[text(value.verdict)];
    return verdict ? (
      <p>
        <Tag size="sm" tone={verdict.tone}>
          {verdict.label}
        </Tag>
      </p>
    ) : null;
  }
  if (step === "type") {
    const options = [
      ...new Set([
        ...(value.type ? [text(value.type)] : []),
        ...(item.types as { type: string }[]).map((row) => row.type),
      ]),
    ];
    return (
      <p>
        AI 建议的类型：
        <strong>
          {value.type
            ? text(value.type)
            : "不改（可能是不同东西同名，交给拆分）"}
        </strong>
        {editable && (
          <label className="gc-inline">
            改成
            <select
              value={text(edit?.type ?? value.type ?? "")}
              onChange={(event) =>
                setEdit(
                  event.target.value ? { type: event.target.value } : null,
                )
              }
            >
              <option value="">（用 AI 建议）</option>
              {options.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        )}
      </p>
    );
  }
  const groups =
    (edit?.groups as { mentions: string[]; name: string }[] | undefined) ??
    (value.groups as { mentions: string[]; name: string }[] | undefined) ??
    [];
  if (!value.split && !edit?.groups) return <p>AI 建议不拆。</p>;
  return (
    <ol className="gc-groups">
      {groups.map((group, index) => (
        <li key={index}>
          {index === 0 || !editable ? (
            <strong>{group.name || text(item.name)}</strong>
          ) : (
            <input
              value={group.name}
              maxLength={200}
              onChange={(event) =>
                setEdit({
                  groups: groups.map((row, position) =>
                    position === index
                      ? { ...row, name: event.target.value }
                      : row,
                  ),
                })
              }
            />
          )}
          <span className="gr-small">
            {index === 0 ? "（保留原名）" : "（拆出去，改成这个名字）"}{" "}
            {group.mentions
              .map((key) => {
                const [chunk, name] = key.split("|");
                const row = (
                  item.mentions as { key: string; position: number }[]
                ).find((mention) => mention.key === key);
                return `第 ${(row?.position ?? 0) + 1} 片「${name ?? chunk}」`;
              })
              .join("、")}
          </span>
        </li>
      ))}
    </ol>
  );
}
