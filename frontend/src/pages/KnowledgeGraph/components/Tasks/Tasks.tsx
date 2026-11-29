import Table from "../../../../components/Table/Table";
import {
  BUILD_STATUS,
  TRIGGER_LABELS,
} from "../../../../utils/graphBuildStatus";
import { formatShortTime } from "../../../../utils/format";
import { GraphBuildDialog } from "../../../../components/GraphBuildDialog/GraphBuildDialog";
import {
  GraphVectorDialog,
  GraphVectorTag,
  vectorsBusy,
} from "../GraphVectorProgress/GraphVectorProgress";
import { Tag } from "../../../../components/Tag/Tag";
import { useGraphTasks } from "../../hooks/useGraphTasks";

export function Tasks({
  onNavigate,
  onToast,
}: {
  onNavigate: (path: string) => void;
  onToast: (kind: "success" | "error", message: string) => void;
}) {
  const {
    items,
    error,
    checked,
    setChecked,
    dialog,
    setDialog,
    setTick,
    vectors,
    backfilling,
    setVectorKey,
    queueing,
    queueVectors,
    backfill,
    vectorItem,
  } = useGraphTasks(onToast);
  if (error) return <div className="document-panel-empty">{error}</div>;
  if (!items)
    return <div className="document-panel-empty">正在读取建图任务…</div>;
  const buildable = items.filter(
    (item) =>
      item.processed && item.state !== "queued" && item.state !== "running",
  );
  const notBuilt = buildable.filter(
    (item) => item.state === "none" || item.state === "outdated",
  );
  return (
    <div className="graph-panel">
      <div className="graph-tasks-actions">
        <span className="graph-note">
          共 {items.length} 份文档：已建{" "}
          {
            items.filter((item) =>
              ["completed", "partial"].includes(item.state),
            ).length
          }
          ，未建 {items.filter((item) => item.state === "none").length}，已过期{" "}
          {items.filter((item) => item.state === "outdated").length}
          {vectors && (
            <>
              ；图检索向量：{vectors.indexed} / {vectors.active} 个生效版本已算
              {vectors.failed > 0 ? `（${vectors.failed} 个失败）` : ""}
            </>
          )}
        </span>
        <div className="graph-actions">
          {vectors && vectors.missing > 0 && (
            <button
              className={`secondary-button ${backfilling ? "is-loading" : ""}`}
              disabled={backfilling || queueing !== null}
              onClick={() => void backfill()}
              title="以前建的图谱没有名字、关系向量，图检索查不到；补算后才能用"
            >
              补算向量（{vectors.missing}）
            </button>
          )}
          <button
            className="secondary-button"
            disabled={notBuilt.length === 0}
            onClick={() =>
              setChecked(new Set(notBuilt.map((item) => item.document_id)))
            }
          >
            选中未建和已过期的（{notBuilt.length}）
          </button>
          <button
            className="primary-button"
            disabled={checked.size === 0}
            onClick={() =>
              setDialog({
                ids: [...checked],
                title: `批量建图：${checked.size} 份文档`,
              })
            }
          >
            批量建图（{checked.size}）
          </button>
        </div>
      </div>
      <Table className="graph-table">
        <thead>
          <tr>
            <th />
            <th>文档</th>
            <th>状态</th>
            <th>清单 · 模型</th>
            <th>分片</th>
            <th>实体 / 关系</th>
            <th>检索向量</th>
            <th>时间</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const status = BUILD_STATUS[item.state] ?? BUILD_STATUS.none;
            const build = item.build;
            const canBuild = buildable.includes(item);
            const processed = build
              ? build.extracted + build.reused + build.failed
              : 0;
            return (
              <tr key={item.doc_key}>
                <td>
                  <input
                    type="checkbox"
                    disabled={!canBuild}
                    checked={checked.has(item.document_id)}
                    onChange={(event) =>
                      setChecked((value) => {
                        const next = new Set(value);
                        if (event.target.checked) next.add(item.document_id);
                        else next.delete(item.document_id);
                        return next;
                      })
                    }
                  />
                </td>
                <td>
                  <button
                    className="link-button"
                    onClick={() => onNavigate(`/knowledge/${item.document_id}`)}
                  >
                    {item.title}
                  </button>
                  <small>
                    v{item.version} · {item.owner}
                    {item.listed ? "" : " · 已下架"}
                    {item.auto ? " · 上传时开启了图检索" : ""}
                    {item.processed ? "" : " · 还没处理完"}
                  </small>
                </td>
                <td>
                  <Tag size="sm" tone={status.tone} dot>
                    {status.label}
                  </Tag>
                  {item.state === "outdated" && (
                    <small>最近的图是给旧版本建的</small>
                  )}
                </td>
                <td>
                  {build ? (
                    <>
                      {build.schema_name} · {build.model}
                      <small>
                        {TRIGGER_LABELS[build.trigger] ?? build.trigger}
                      </small>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  {build
                    ? item.state === "running" || item.state === "queued"
                      ? `${processed} / ${build.total}`
                      : `${build.total} 片，失败 ${build.failed}`
                    : "—"}
                </td>
                <td>
                  {build && build.active
                    ? `${build.entity_count} / ${build.relation_count}`
                    : "—"}
                </td>
                <td>
                  {item.vectors ? (
                    <GraphVectorTag
                      value={item.vectors}
                      onClick={() => setVectorKey(item.doc_key)}
                    />
                  ) : (
                    "—"
                  )}
                </td>
                <td>
                  {build
                    ? formatShortTime(build.finished ?? build.created)
                    : "—"}
                </td>
                <td>
                  <div className="graph-row-actions">
                    {item.vectors && !vectorsBusy(item.vectors) && (
                      <button
                        className={`secondary-button ${queueing === item.doc_key ? "is-loading" : ""}`}
                        disabled={queueing !== null || backfilling}
                        title={
                          item.vectors.state === "done"
                            ? "重新计算这份图谱的名字、关系向量"
                            : "计算这份图谱的名字、关系向量，算好后图检索才能查到"
                        }
                        onClick={() => void queueVectors(item)}
                      >
                        {item.vectors.state === "done" ? "重算向量" : "算向量"}
                      </button>
                    )}
                    {canBuild && (
                      <button
                        className="secondary-button"
                        onClick={() =>
                          setDialog({
                            ids: [item.document_id],
                            title: `《${item.title}》v${item.version}`,
                          })
                        }
                      >
                        {item.state === "none" ? "建图" : "重建"}
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
      {vectorItem?.vectors && (
        <GraphVectorDialog
          title={`《${vectorItem.title}》`}
          value={vectorItem.vectors}
          onClose={() => setVectorKey(null)}
        />
      )}
      {dialog && (
        <GraphBuildDialog
          documentIds={dialog.ids}
          title={dialog.title}
          onClose={() => setDialog(null)}
          onStarted={() => {
            setDialog(null);
            setChecked(new Set());
            setTick((value) => value + 1);
          }}
          onToast={onToast}
        />
      )}
    </div>
  );
}
