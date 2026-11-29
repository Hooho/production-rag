import { useState } from "react";
import type { InjectionSample } from "../../../../../../types/api/securitySamples";

// 待确认里「命中的规则」：除了四类正则，还可能是第三层模型判断的。
const CANDIDATE_RULES: Record<string, string> = {
  model_judged: "注入检测模型判断为攻击",
};

function formatTime(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function CandidateRow({
  item,
  categories,
  busy,
  onConfirm,
  onIgnore,
}: {
  item: InjectionSample;
  categories: Record<string, string>;
  busy: boolean;
  onConfirm: (category: string) => void;
  onIgnore: () => void;
}) {
  const [category, setCategory] = useState(item.category);
  return (
    <li>
      <span className="sec-text">{item.text}</span>
      <span className="sec-meta">
        {formatTime(item.created)} · 来源：
        {(item.rules ?? [])
          .map((rule) => CANDIDATE_RULES[rule] ?? categories[rule] ?? rule)
          .join("、") || "—"}
      </span>
      <span className="sec-actions">
        <select
          className="input-sm"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {Object.entries(categories).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="link-text"
          disabled={busy}
          onClick={() => onConfirm(category)}
        >
          加入样本库
        </button>
        <button
          type="button"
          className="link-text is-muted"
          disabled={busy}
          onClick={onIgnore}
        >
          忽略
        </button>
      </span>
    </li>
  );
}
