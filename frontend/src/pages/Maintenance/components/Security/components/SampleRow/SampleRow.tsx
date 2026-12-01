import { useState } from "react";
import type { InjectionSample } from "../../../../../../types/api/securitySamples";

export function SampleRow({
  item,
  sources,
  busy,
  onDelete,
}: {
  item: InjectionSample;
  sources: Record<string, string>;
  busy: boolean;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li>
      <span className="sec-text">{item.text}</span>
      <span className={`sec-source is-${item.source}`}>
        {sources[item.source] ?? item.source}
      </span>
      {confirming ? (
        <span className="sec-actions">
          <button
            type="button"
            className="danger-text"
            disabled={busy}
            onClick={() => {
              setConfirming(false);
              onDelete();
            }}
          >
            确认删除
          </button>
          <button
            type="button"
            className="link-text"
            onClick={() => setConfirming(false)}
          >
            取消
          </button>
        </span>
      ) : (
        <button
          type="button"
          className="link-text"
          onClick={() => setConfirming(true)}
        >
          删除
        </button>
      )}
    </li>
  );
}
