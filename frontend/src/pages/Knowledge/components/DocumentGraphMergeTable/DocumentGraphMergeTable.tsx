import Table from "../../../../components/Table/Table";
import { Tag } from "../../../../components/Tag/Tag";
import type { DocumentGraphData } from "../../../../types/api/graphBrowse";
import type { Tone } from "../../../../types/tags";
import { DocumentGraphPaged } from "../DocumentGraphPaged/DocumentGraphPaged";
import type { useDocumentGraphMergeReview } from "./useDocumentGraphMergeReview";

// 二次检查合并按来源配色：人工确认（模型建议）蓝色、人工添加紫色、两者都有金色。
const REVIEW_SOURCE_TONES: Record<"confirmed" | "manual" | "mixed", Tone> = {
  confirmed: "info",
  manual: "accent",
  mixed: "gold",
};

export function DocumentGraphMergeTable({
  result,
  onPage,
  onSelect,
  onOpenChunk,
  onOpenReview,
  mergeReview,
}: {
  result: NonNullable<DocumentGraphData["merges"]>;
  onPage: (page: number) => void;
  onSelect: (id: string) => void;
  onOpenChunk: (chunkId: string, position: number) => void;
  onOpenReview: () => void;
  mergeReview: ReturnType<typeof useDocumentGraphMergeReview>;
}) {
  const { undoCount, undoState, undoing, setUndo } = mergeReview;
  return (
    <DocumentGraphPaged
      page={result.page}
      total={result.total}
      size={result.page_size}
      onPage={onPage}
    >
      <p className="graph-note">
        合并范围区分新建实体、文档内合并和跨文档合并。同一次建图中，首次关联其他文档的实体记为跨文档合并，后续重复归属记为文档内合并。历史记录未保存范围时显示「历史未记录」。
        建图时按规则合并（名字相同、规范化后相同、模型给的标准名相同）；之后可以用图谱检查的「检查漏合并」补充，方法按来源显示为「检查漏合并（人工确认）」（模型建议、人工批准）、「（人工添加）」（新建人工合并）或两者都有，用不同颜色区分，这类合并可以在这里标记撤销，到确认页一起确认后重新写入图谱。
      </p>
      {undoCount > 0 && (
        <div className="graph-undo-bar">
          <span>
            已标记撤销 <strong>{undoCount}</strong> 个合并，还没写入图谱。
          </span>
          <button
            type="button"
            className="primary-button button-sm"
            onClick={onOpenReview}
          >
            去确认并写入
          </button>
        </div>
      )}
      <Table className="graph-table graph-merge-table">
        <colgroup>
          <col />
          <col />
          <col className="graph-merge-scope-column" />
          <col className="graph-merge-method-column" />
          <col className="graph-merge-source-column" />
        </colgroup>
        <thead>
          <tr>
            <th>原文里的名字</th>
            <th>归到</th>
            <th>合并范围</th>
            <th>方法</th>
            <th>出现在</th>
          </tr>
        </thead>
        <tbody>
          {result.items.map((row) => (
            <tr key={`${row.name}-${row.entity_id}-${row.method}-${row.scope}`}>
              <td>
                {row.name}
                <small>
                  {row.type}
                  {row.canonical !== row.name
                    ? ` · 模型给的标准名：${row.canonical}`
                    : ""}
                </small>
              </td>
              <td>
                <button
                  className="link-button"
                  onClick={() => onSelect(row.entity_id)}
                >
                  {row.entity_name}
                </button>
              </td>
              <td>
                <Tag size="sm" plain hue>
                  {row.scope_label}
                </Tag>
              </td>
              <td>
                <div className="graph-merge-method">
                  {row.review_source ? (
                    <Tag
                      size="sm"
                      plain
                      tone={REVIEW_SOURCE_TONES[row.review_source]}
                    >
                      {row.method_label}
                    </Tag>
                  ) : (
                    <Tag size="sm" plain hue>
                      {row.method_label}
                    </Tag>
                  )}
                  {undoState(row) === "marked" && (
                    <span className="graph-undo-cell">
                      <Tag size="sm" tone="warning">
                        已标记撤销
                      </Tag>
                      <button
                        type="button"
                        className={`link-button${undoing === `${row.review?.proposal_ids.join(",")}:false` ? " is-loading" : ""}`}
                        disabled={!!undoing}
                        onClick={() => void setUndo(row, false)}
                      >
                        取消
                      </button>
                    </span>
                  )}
                  {undoState(row) === "available" && (
                    <button
                      type="button"
                      className={`link-button graph-undo-link${undoing === `${row.review?.proposal_ids.join(",")}:true` ? " is-loading" : ""}`}
                      disabled={!!undoing}
                      title={
                        row.review?.reason
                          ? `合并理由：${row.review.reason}`
                          : undefined
                      }
                      onClick={() => void setUndo(row, true)}
                    >
                      撤销
                    </button>
                  )}
                  {undoState(row) === "unavailable" && (
                    <small title="检查漏合并已重新检查或正在进行，请在图谱检查里处理">
                      （检查结果已更新）
                    </small>
                  )}
                </div>
              </td>
              <td>
                {row.positions.slice(0, 6).map((position, index) => (
                  <button
                    key={`${row.chunk_ids[index]}-${index}`}
                    className="link-button"
                    onClick={() => onOpenChunk(row.chunk_ids[index], position)}
                  >
                    第 {position + 1} 片
                  </button>
                ))}
                {row.positions.length > 6
                  ? ` 等 ${row.positions.length} 处`
                  : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
    </DocumentGraphPaged>
  );
}
