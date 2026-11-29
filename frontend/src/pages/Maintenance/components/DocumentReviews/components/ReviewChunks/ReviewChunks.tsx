import type { DocumentReviewDetail } from "../../../../../../types/api/documentReviews";

export function ReviewChunks({
  chunks,
  problems,
  page,
  setPage,
}: {
  chunks: NonNullable<DocumentReviewDetail["chunks"]>;
  problems: DocumentReviewDetail["problems"];
  page: number;
  setPage: (page: number) => void;
}) {
  const problemPositions = new Set(
    (problems?.chunks ?? []).map((chunk) => chunk.position),
  );
  return (
    <div className="dr-chunks">
      <div className="dr-chunks-head">
        <strong>全部分片正文</strong>
        <span>
          {chunks.total_pages > 0
            ? `第 ${chunks.page} / ${chunks.total_pages} 页 · `
            : ""}
          共 {chunks.total} 片
        </span>
      </div>
      {chunks.chunks.map((chunk) => (
        <article
          key={chunk.chunk_id}
          className={`dr-chunk ${problemPositions.has(chunk.position) ? "is-hit" : ""}`}
        >
          <header>
            第 {chunk.position} 片
            {chunk.heading_path.length > 0 &&
              ` · ${chunk.heading_path.join(" / ")}`}
            {problemPositions.has(chunk.position) && <em>扫描有问题</em>}
          </header>
          <p>{chunk.content}</p>
        </article>
      ))}
      {chunks.total_pages > 1 && (
        <div className="dr-pager">
          <button
            type="button"
            className="secondary-button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            上一页
          </button>
          <button
            type="button"
            className="secondary-button"
            disabled={page >= chunks.total_pages}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
