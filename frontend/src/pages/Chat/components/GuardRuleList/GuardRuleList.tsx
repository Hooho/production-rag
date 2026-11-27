import { Tag } from "../../../../components/Tag/Tag";
import type { GuardHit, GuardRule } from "../../utils/guardStepResult";

export function GuardRuleList({
  catalog,
  hits,
}: {
  catalog: GuardRule[];
  hits: GuardHit[];
}) {
  return (
    <ol className="intent-trace guard-rules">
      {catalog.map((item, index) => {
        const matched = hits.filter((hit) => hit.rule === item.rule);
        return (
          <li
            key={item.rule}
            className={matched.length > 0 ? "is-accepted" : ""}
          >
            <span className="intent-trace-mark">
              <b>{index + 1}</b>
            </span>
            <div>
              <strong>{item.label ?? item.rule}</strong>
              <Tag dot tone={matched.length > 0 ? "danger" : "success"}>
                {matched.length > 0 ? "命中" : "未命中"}
              </Tag>
              {item.description && <small>{item.description}</small>}
              {item.examples && item.examples.length > 0 && (
                <small>
                  例如：
                  {item.examples.map((example) => `「${example}」`).join(" ")}
                </small>
              )}
              {item.action && <small>处理：{item.action}</small>}
              {matched.map((hit, hitIndex) => (
                <small key={hitIndex} className="guard-hit">
                  命中原文：{String(hit.text ?? "")}
                </small>
              ))}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
