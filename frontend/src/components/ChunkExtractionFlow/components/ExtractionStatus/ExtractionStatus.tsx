import type { ChunkGraph } from "../../../../types/api/graphChunkTypes";
import { Tag } from "../../../Tag/Tag";

export function ExtractionStatus({
  status,
  onRetry,
}: {
  status: ChunkGraph["status"];
  onRetry?: () => void;
}) {
  const failed = status === "failed";
  const state = failed
    ? "失败"
    : status === "reused"
      ? "复用历史抽取"
      : "已抽取";
  return (
    <>
      <h4>
        实体关系 <Tag tone={failed ? "danger" : "neutral"}>{state}</Tag>
      </h4>
      {failed && onRetry && (
        <button
          type="button"
          className="link-button button-sm"
          onClick={onRetry}
        >
          重试这一片
        </button>
      )}
    </>
  );
}
