import type { ComponentProps } from "react";
import type { GraphBuild } from "../../../../types/api/graphBuild";
import { GraphReviewPanel } from "../GraphReviewPanel/GraphReviewPanel";

export function DocumentGraphBuildActions({
  documentId,
  build,
  tick,
  canStart,
  canManage,
  busy,
  stopping,
  reviewOpenAt,
  refresh,
  onOpenChunks,
  onStart,
  onStop,
  onRetry,
}: {
  documentId: string;
  build: GraphBuild;
  tick: number;
  canStart: boolean;
  canManage: boolean;
  busy: boolean;
  stopping: boolean;
  reviewOpenAt: ComponentProps<typeof GraphReviewPanel>["openAt"];
  refresh: () => void;
  onOpenChunks: () => void;
  onStart: () => void;
  onStop: () => Promise<void>;
  onRetry: () => Promise<void>;
}) {
  return (
    <div className="graph-actions">
      <GraphReviewPanel
        documentId={documentId}
        buildId={build.id}
        tick={tick}
        canRetry={!busy && canManage}
        onChanged={refresh}
        openAt={reviewOpenAt}
      />
      <button type="button" className="secondary-button" onClick={onOpenChunks}>
        分片详情
      </button>
      {canManage && (
        <>
          {busy && (
            <button
              type="button"
              className="secondary-button"
              disabled={stopping}
              onClick={() => void onStop()}
            >
              {stopping ? "正在停止…" : "停止建图"}
            </button>
          )}
          {!busy && build.status !== "stopped" && build.failed > 0 && (
            <button className="secondary-button" onClick={() => void onRetry()}>
              补跑失败的 {build.failed} 个分片
            </button>
          )}
          <button
            className="secondary-button"
            disabled={!canStart}
            onClick={onStart}
          >
            重新建图
          </button>
        </>
      )}
    </div>
  );
}
