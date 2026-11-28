import type { ReactNode } from "react";
import type { CheckStepName } from "../../../../../../dao/graphChecks";
import { Tag } from "../../../../../../components/Tag/Tag";
import type { HighlightGroup } from "../../../../../../components/HighlightedText/HighlightedText";
import { text, type Item, type ShowOriginal } from "../../checkItemDisplay";

const REASONS: Record<string, string> = {
  no_evidence: "没写原文引用",
  not_found: "引用在原文里找不到",
  context_only: "引用只在标题或上下文说明里",
  name_not_in_chunk: "起点或终点不在这片原文里",
  name_not_in_quote: "引用里没提到起点或终点（只作提示）",
  sampled: "抽查",
};

export function itemTitle(step: CheckStepName, item: Item): ReactNode {
  if (step === "glean")
    return <strong>第 {Number(item.position) + 1} 片</strong>;
  if (step === "relation")
    return (
      <strong>
        {text(item.source)} <span className="gr-arrow">→</span>{" "}
        <Tag size="sm" plain hue>
          {text(item.category)}
        </Tag>{" "}
        <span className="gr-arrow">→</span> {text(item.target)}
      </strong>
    );
  if (step === "type")
    return <strong>{(item.names as string[]).join(" / ")}</strong>;
  return (
    <strong>
      {text(item.name)}（{text(item.type)}）· 相似度 {text(item.similarity)}
    </strong>
  );
}

function originalButton(
  label: string,
  title: string,
  body: string,
  onOriginal: ShowOriginal,
  groups?: HighlightGroup[],
) {
  return (
    <button
      type="button"
      className="link-button gc-original"
      onClick={() => onOriginal(title, body, groups)}
    >
      {label}
    </button>
  );
}

export function CheckItemSource({
  step,
  item,
  onOriginal,
  value,
}: {
  step: CheckStepName;
  item: Item;
  onOriginal: ShowOriginal;
  value: Record<string, unknown>;
}): ReactNode {
  const chunkTitle = `第 ${Number(item.position) + 1} 片 · 原文`;
  if (step === "glean") {
    // 原文高亮：已经抽出的实体（浅色）、这次补的实体（深色）、补的关系的原文引用（黄底）。
    const added = (value.entities as { name: string }[] | undefined) ?? [];
    const relations =
      (value.relations as { evidence?: string }[] | undefined) ?? [];
    return (
      <p className="gr-small">
        {(item.names as string[]).length > 0
          ? `之前建图时从这片已经抽出了 ${(item.names as string[]).length} 个实体：${(item.names as string[]).join("、")}`
          : "建图时没从这片抽出任何实体"}
        {originalButton("原文", chunkTitle, text(item.excerpt), onOriginal, [
          { kind: "entity-weak", texts: item.names as string[] },
          { kind: "entity", texts: added.map((row) => row.name) },
          { kind: "evidence", texts: relations.map((row) => row.evidence) },
        ])}
      </p>
    );
  }
  if (step === "relation")
    return (
      <>
        <p>
          {text(item.description)}
          {item.evidence ? (
            <small className="gc-quote">「{text(item.evidence)}」</small>
          ) : null}
        </p>
        <p className="gc-tags">
          {(item.reasons as string[]).map((reason) => (
            <Tag
              key={reason}
              size="sm"
              tone={
                reason === "name_not_in_quote" || reason === "sampled"
                  ? "neutral"
                  : "warning"
              }
            >
              {REASONS[reason] ?? reason}
            </Tag>
          ))}
          <span className="gr-small">第 {Number(item.position) + 1} 片</span>
          {originalButton("原文", chunkTitle, text(item.excerpt), onOriginal, [
            { kind: "entity", texts: [text(item.source), text(item.target)] },
            { kind: "evidence", texts: [text(item.evidence)] },
          ])}
        </p>
      </>
    );
  if (step === "type")
    return (
      <ul className="gc-types">
        {(
          item.types as {
            type: string;
            count: number;
            samples: {
              position: number;
              description?: string;
              excerpt: string;
            }[];
          }[]
        ).map((row) => (
          <li key={row.type}>
            <Tag size="sm" plain hue>
              {row.type}
            </Tag>{" "}
            {row.count} 处
            {row.samples.map((sample, index) => (
              <p key={index} className="gr-small">
                第 {sample.position + 1} 片：{sample.description ?? ""}
                {originalButton(
                  "原文",
                  `第 ${sample.position + 1} 片 · 原文`,
                  sample.excerpt,
                  onOriginal,
                  [{ kind: "entity", texts: item.names as string[] }],
                )}
              </p>
            ))}
          </li>
        ))}
      </ul>
    );
  return (
    <details className="gc-mentions">
      <summary>{(item.mentions as unknown[]).length} 处出现</summary>
      <ul className="gc-types">
        {(
          item.mentions as {
            key: string;
            position: number;
            name: string;
            description?: string;
            excerpt: string;
          }[]
        ).map((row) => (
          <li key={row.key} className="gr-small">
            第 {row.position + 1} 片「{row.name}」：{row.description ?? ""}
            {originalButton(
              "原文",
              `第 ${row.position + 1} 片 · 原文`,
              row.excerpt,
              onOriginal,
              [{ kind: "entity", texts: [row.name] }],
            )}
          </li>
        ))}
      </ul>
    </details>
  );
}
