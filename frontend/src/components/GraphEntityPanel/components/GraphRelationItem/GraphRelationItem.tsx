import type { GraphRelationRow } from "../../../../types/api/graphBrowse";
import { Tag } from "../../../Tag/Tag";

export function GraphRelationItem({
  row,
  number,
  entityId,
  onOpenChunk,
  showDocument,
  onHighlight,
  highlighted,
}: {
  row: GraphRelationRow;
  number: number;
  entityId: string;
  onOpenChunk?: (chunkId: string, position: number, documentId: string) => void;
  showDocument: boolean;
  onHighlight?: () => void;
  highlighted: boolean;
}) {
  const outgoing = row.source_id === entityId;
  return (
    <li className={highlighted ? "graph-relation-is-highlighted" : ""}>
      <span>
        <span className="graph-item-number">{number}.</span>{" "}
        {outgoing ? "→" : "←"}{" "}
        {onHighlight ? (
          <button
            type="button"
            className="graph-relation-highlight-button"
            title="高亮并放大定位图中的对应关系"
            aria-pressed={highlighted}
            onClick={onHighlight}
          >
            <strong>{outgoing ? row.target_entity : row.source_entity}</strong>
          </button>
        ) : (
          <strong>{outgoing ? row.target_entity : row.source_entity}</strong>
        )}{" "}
        <Tag size="sm" plain hue={true}>
          {row.category}
        </Tag>
      </span>
      {row.description && (
        <small className="grt-rel-desc">{row.description}</small>
      )}
      <small>
        原文写的是「{row.source_name}」→「{row.target_name}」 ·{" "}
        {showDocument && row.document_title ? `《${row.document_title}》` : ""}
        {onOpenChunk ? (
          <button
            type="button"
            className="link-button"
            onClick={() =>
              onOpenChunk(row.chunk_id, row.position, row.document_id)
            }
          >
            第 {row.position + 1} 片
          </button>
        ) : (
          `第 ${row.position + 1} 片`
        )}
      </small>
      {row.evidence && <small>出处：「{row.evidence}」</small>}
    </li>
  );
}
