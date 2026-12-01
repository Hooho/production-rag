import { formatShortTime } from "../../../../utils/format";
import { TRIGGER_LABELS } from "../../../../utils/graphBuildStatus";
import type { GraphBuild } from "../../../../types/api/graphBuild";

export function LatestGraphBuildFailure({
  build: newestFailed,
}: {
  build: GraphBuild;
}) {
  return (
    <div className="graph-latest-failed" role="alert">
      <strong>
        最近一次建图（{formatShortTime(newestFailed.created)} ·{" "}
        {TRIGGER_LABELS[newestFailed.trigger] ?? newestFailed.trigger}
        ）失败，没有写入图谱。
      </strong>
      <span>
        下面显示的还是生效中的建图。已抽取的分片结果都保存着（新抽取{" "}
        {newestFailed.extracted} · 失败 {newestFailed.failed}
        ）。到「处理流程」里点「抽取实体关系」旁边的「重试」，只补跑失败的分片，再重新写入。
      </span>
      {newestFailed.error && (
        <details>
          <summary>
            失败原因：{newestFailed.error.split("\n")[0].slice(0, 160)}
          </summary>
          <pre>{newestFailed.error}</pre>
        </details>
      )}
    </div>
  );
}
