import { Tag } from "../../../../components/Tag/Tag";
import { IntentStageTitle } from "../IntentStageTitle/IntentStageTitle";
import { IntentContext } from "../IntentContext/IntentContext";

export function IntentTrace({ items }: { items: unknown[] }) {
  return (
    <ol className="intent-trace">
      {items.map((item, index) => {
        const step =
          typeof item === "object" && item !== null
            ? (item as Record<string, unknown>)
            : {};
        const accepted = Boolean(step.accepted);
        const last = index === items.length - 1;
        const candidates = Array.isArray(step.candidates)
          ? step.candidates
          : [];
        const candidateText: string[] = [];
        for (const candidate of candidates) {
          const value = candidate as { intent?: string; probability?: number };
          candidateText.push(
            `${value.intent} ${Number(value.probability ?? 0).toFixed(2)}`,
          );
        }
        return (
          <li key={index} className={accepted ? "is-accepted" : ""}>
            <span className="intent-trace-mark">
              <b>{index + 1}</b>
            </span>
            <div>
              <IntentStageTitle
                stage={String(step.stage ?? "")}
                title={String(step.title ?? "")}
              />
              ：{String(step.result ?? "")}
              <Tag dot tone={accepted ? "success" : "neutral"}>
                {accepted ? "采纳" : last ? "未采纳" : "未采纳，交给下一环"}
              </Tag>
              {candidateText.length > 0 && (
                <small>候选：{candidateText.join(" · ")}</small>
              )}
              <IntentContext context={step.context} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
