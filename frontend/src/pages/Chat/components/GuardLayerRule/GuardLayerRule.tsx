import { Tag } from "../../../../components/Tag/Tag";
import type { Tone } from "../../../../types/tags";
import { formatScore } from "../../utils/guardStepResult";

// 第二、三层各只有一项：写明分数、阈值和处置（命中拦截 / 超过阈值只记录 / 未命中 / 跳过）。
export function GuardLayerRule({
  label,
  description,
  check,
  blocked,
}: {
  label: string;
  description?: string;
  check: {
    score?: number | null;
    action?: string | null;
    error?: string;
    skipped?: string;
  };
  blocked: boolean;
}) {
  const skipped =
    Boolean(check.error || check.skipped) ||
    check.score === null ||
    check.score === undefined;
  const [tag, tone]: [string, Tone] = blocked
    ? ["命中，已拦截", "danger"]
    : check.action === "log"
      ? ["超过阈值，只记录", "warning"]
      : skipped
        ? ["跳过", "neutral"]
        : ["未命中", "success"];
  return (
    <ol className="intent-trace guard-rules">
      <li className={blocked ? "is-accepted" : ""}>
        <span className="intent-trace-mark">
          <b>1</b>
        </span>
        <div>
          <strong>{label}</strong>
          <Tag dot tone={tone}>
            {tag}
          </Tag>
          {description && <small>{description}</small>}
        </div>
      </li>
    </ol>
  );
}
