import { useState, type ReactNode } from "react";
import Table from "../../../Table/Table";

export function ExtractionFlowTable<T>({
  rows,
  headers,
  render,
}: {
  rows: T[];
  headers: string[];
  render: (row: T) => ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!rows.length) return <p className="extraction-step-status">无记录项</p>;
  return (
    <>
      <Table className="extraction-data-table">
        <thead>
          <tr>
            {headers.map((title) => (
              <th key={title}>{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(expanded ? rows : rows.slice(0, 5)).map((row, index) => (
            <tr key={index}>{render(row)}</tr>
          ))}
        </tbody>
      </Table>
      {rows.length > 5 && (
        <button
          type="button"
          className="link-button button-sm"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "收起" : `展开全部 ${rows.length} 项`}
        </button>
      )}
    </>
  );
}
