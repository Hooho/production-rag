import { formatShortTime } from "../../../../utils/format";
import {
  BUILD_STATUS,
  TRIGGER_LABELS,
} from "../../../../utils/graphBuildStatus";
import type { GraphBuild } from "../../../../types/api/graphBuild";
import Table from "../../../../components/Table/Table";

export function DocumentGraphBuildHistory({
  history,
}: {
  history: GraphBuild[];
}) {
  return (
    <details className="graph-history">
      <summary>建图记录（{history.length} 次，只有一次生效）</summary>
      <Table className="graph-table">
        <thead>
          <tr>
            <th>时间</th>
            <th>状态</th>
            <th>清单 · 模型 · 提示词</th>
            <th>分片</th>
            <th>实体 / 关系</th>
          </tr>
        </thead>
        <tbody>
          {history.map((item) => (
            <tr key={item.id}>
              <td>
                {formatShortTime(item.created)}
                <small>{TRIGGER_LABELS[item.trigger] ?? item.trigger}</small>
              </td>
              <td>
                {(BUILD_STATUS[item.status] ?? BUILD_STATUS.none).label}
                {item.active ? <small>生效中</small> : null}
                {item.error ? (
                  <small title={item.error}>
                    {item.error.split("\n")[0].slice(0, 80)}
                  </small>
                ) : null}
              </td>
              <td>
                {item.schema_name} · {item.model}
                <small>{item.prompt_tag}</small>
              </td>
              <td>
                新抽取 {item.extracted} · 复用 {item.reused} · 失败{" "}
                {item.failed}
              </td>
              <td>
                {item.entity_count} / {item.relation_count}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </details>
  );
}
