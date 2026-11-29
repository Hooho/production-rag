import { useState } from "react";
import type { LongMemoryItem } from "../../../../types/api/longMemory";
import { formatTime } from "../../utils/memoryDisplay";

export function LongMemoryRow({
  item,
  busy,
  onNavigate,
  onDelete,
}: {
  item: LongMemoryItem;
  busy: boolean;
  onNavigate: (path: string) => void;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return (
    <li>
      <span className="long-content">{item.content}</span>
      <span className="long-meta">
        {formatTime(item.updated ?? item.created)}
        {item.source_session && (
          <>
            {" "}
            ·{" "}
            <button
              type="button"
              className="link-text"
              onClick={() =>
                onNavigate(
                  `/memory/${encodeURIComponent(item.source_session ?? "")}`,
                )
              }
            >
              来自这个会话
            </button>
          </>
        )}
      </span>
      {confirming ? (
        <span className="long-actions">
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
