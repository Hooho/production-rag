import type { DocumentGraphData } from "../../../../types/api/graphBrowse";
import Table from "../../../../components/Table/Table";
import { Tag } from "../../../../components/Tag/Tag";
import { DocumentGraphPaged } from "../DocumentGraphPaged/DocumentGraphPaged";

export function DocumentGraphRelationTable({
  result,
  onPage,
  onSelect,
  onOpenChunk,
}: {
  result: NonNullable<DocumentGraphData["relations"]>;
  onPage: (page: number) => void;
  onSelect: (id: string) => void;
  onOpenChunk: (chunkId: string, position: number) => void;
}) {
  return (
    <DocumentGraphPaged
      page={result.page}
      total={result.total}
      size={result.page_size}
      onPage={onPage}
    >
      <Table className="graph-table">
        <thead>
          <tr>
            <th className="graph-row-number">序号</th>
            <th>起点</th>
            <th className="graph-nowrap">关系</th>
            <th>终点</th>
            <th title="灰色小字从原文原样摘抄，可以在出处分片里找到">
              AI 基于原文的总结（小字为原文引用）
            </th>
            <th className="graph-nowrap">出处</th>
          </tr>
        </thead>
        <tbody>
          {result.items.map((row, index) => (
            <tr key={row.id}>
              <td className="graph-row-number">
                {(result.page - 1) * result.page_size + index + 1}
              </td>
              <td>
                <button
                  className="link-button"
                  onClick={() => onSelect(row.source_id)}
                >
                  {row.source_entity}
                </button>
                {row.source_name !== row.source_entity && (
                  <small>原文：{row.source_name}</small>
                )}
              </td>
              <td className="graph-nowrap">
                <Tag size="sm" plain hue>
                  {row.category}
                </Tag>
              </td>
              <td>
                <button
                  className="link-button"
                  onClick={() => onSelect(row.target_id)}
                >
                  {row.target_entity}
                </button>
                {row.target_name !== row.target_entity && (
                  <small>原文：{row.target_name}</small>
                )}
              </td>
              <td>
                <span className="grt-rel-desc">{row.description}</span>
                {row.evidence && (
                  <small className="grt-evidence">「{row.evidence}」</small>
                )}
              </td>
              <td className="graph-nowrap">
                <button
                  className="link-button"
                  onClick={() => onOpenChunk(row.chunk_id, row.position)}
                >
                  第 {row.position + 1} 片
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </DocumentGraphPaged>
  );
}
