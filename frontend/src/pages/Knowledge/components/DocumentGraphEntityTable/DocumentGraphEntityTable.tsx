import type { DocumentGraphData } from "../../../../types/api/graphBrowse";
import Table from "../../../../components/Table/Table";
import { DocumentGraphPaged } from "../DocumentGraphPaged/DocumentGraphPaged";

export function DocumentGraphEntityTable({
  result,
  onPage,
  onSelect,
}: {
  result: NonNullable<DocumentGraphData["entities"]>;
  onPage: (page: number) => void;
  onSelect: (id: string) => void;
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
            <th>实体</th>
            <th>类型</th>
            <th>名字数</th>
            <th>关系数</th>
            <th>出现在几片</th>
          </tr>
        </thead>
        <tbody>
          {result.items.map((row, index) => (
            <tr
              key={row.id}
              className="is-clickable"
              onClick={() => onSelect(row.id)}
            >
              <td className="graph-row-number">
                {(result.page - 1) * result.page_size + index + 1}
              </td>
              <td>
                {row.name}
                {row.description && <small>{row.description}</small>}
              </td>
              <td>{row.type}</td>
              <td>{row.name_count}</td>
              <td>{row.relation_count}</td>
              <td>{row.chunk_count}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </DocumentGraphPaged>
  );
}
