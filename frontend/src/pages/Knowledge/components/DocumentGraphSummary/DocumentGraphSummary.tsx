import { formatShortTime } from "../../../../utils/format";
import {
  BUILD_STATUS,
  TRIGGER_LABELS,
} from "../../../../utils/graphBuildStatus";
import type { GraphBuild } from "../../../../types/api/graphBuild";
import type { DocumentGraphData } from "../../../../types/api/graphBrowse";
import { Tag } from "../../../../components/Tag/Tag";
import { typeColor } from "../../../../components/GraphView/GraphView";
import { GraphBuildTimer } from "../GraphBuildTimer/GraphBuildTimer";

export function DocumentGraphSummary({
  build,
  stats,
  busy,
}: {
  build: GraphBuild;
  stats: DocumentGraphData["stats"];
  busy: boolean;
}) {
  const status = BUILD_STATUS[build.status] ?? BUILD_STATUS.none;
  const counts = stats?.status_counts;
  const processedCount = build.extracted + build.reused + build.failed;
  return (
    <div className="graph-summary-main">
      <div className="graph-summary-heading">
        <Tag tone={status.tone} dot>
          {status.label}
        </Tag>{" "}
        <span className="graph-note">
          {build.schema_name} · {build.provider} · {build.model} ·{" "}
          {build.prompt_tag} · {TRIGGER_LABELS[build.trigger] ?? build.trigger}{" "}
          · {formatShortTime(build.created)}
          {" · "}
          <GraphBuildTimer
            key={build.id}
            started={build.created}
            finished={build.finished}
            running={busy}
          />
        </span>
      </div>
      {busy ? (
        <>
          <p>
            已处理 {processedCount} / {build.total} 个分片：新抽取{" "}
            {build.extracted}，复用 {build.reused}，失败 {build.failed}
          </p>
          <div className="graph-progress">
            <span
              style={{
                width: `${build.total ? (processedCount / build.total) * 100 : 0}%`,
              }}
            />
          </div>
        </>
      ) : (
        <div className="graph-summary-stats">
          <span>
            <strong>{stats?.entity_count ?? 0}</strong>个实体
          </span>
          <span>
            <strong>{stats?.relation_count ?? 0}</strong>条关系
          </span>
          <span>
            分片：新抽取 {counts?.extracted ?? 0} · 复用 {counts?.reused ?? 0} ·
            失败 {counts?.failed ?? 0} · 没抽出实体 {counts?.empty ?? 0}
          </span>
          <span>
            token：输入 {build.input_tokens.toLocaleString()} · 输出{" "}
            {build.output_tokens.toLocaleString()}
          </span>
        </div>
      )}
      {stats && Object.keys(stats.type_counts).length > 0 && (
        <div className="graph-legend">
          {Object.entries(stats.type_counts)
            .sort((a, b) => b[1] - a[1])
            .map(([type, count]) => {
              const color = typeColor(type);
              return (
                <span key={type}>
                  <i
                    style={{
                      background: color.fill,
                      borderColor: color.stroke,
                    }}
                  />
                  {type} {count}
                </span>
              );
            })}
        </div>
      )}
      {build.note && <p className="graph-note">{build.note}</p>}
      {build.error && <p className="field-error">{build.error}</p>}
      {!build.active &&
        !busy &&
        build.status !== "failed" &&
        build.status !== "stopped" && (
          <p className="graph-note">
            这次建图没有生效（同一份文档后来又建过图）。
          </p>
        )}
    </div>
  );
}
