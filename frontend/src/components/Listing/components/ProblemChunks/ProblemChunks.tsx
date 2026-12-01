import { Tag } from "../../../Tag/Tag";
import type { ProblemChunk } from "../../../../types/api/documentReviews";
import { ListingHighlightedText } from "../ListingHighlightedText/ListingHighlightedText";

// 有问题的分片：在原文上标出规则命中的地方；模型判断为攻击的分片没有具体位置，标出整段和攻击概率。
export function ProblemChunks({ chunks }: { chunks: ProblemChunk[] }) {
  if (chunks.length === 0)
    return (
      <p className="lt-empty">
        没有找到有问题的分片（可能是旧版本没有记录扫描结果）。
      </p>
    );
  return (
    <div className="lt-problems">
      {chunks.map((chunk) => (
        <article
          key={chunk.chunk_id}
          className={`lt-chunk ${chunk.model_score !== null && chunk.model_score !== undefined && chunk.spans.length === 0 ? "is-whole" : ""}`}
        >
          <header>
            <span>
              第 {chunk.position} 片
              {chunk.heading_path.length > 0 &&
                ` · ${chunk.heading_path.join(" / ")}`}
              {chunk.page_start ? ` · 第 ${chunk.page_start} 页` : ""}
            </span>
            <span className="tag-row">
              {[...new Set(chunk.spans.map((span) => span.label))].map(
                (label) => (
                  <Tag key={label} size="sm" plain tone="danger">
                    规则：{label}
                  </Tag>
                ),
              )}
              {chunk.model_score !== null &&
                chunk.model_score !== undefined && (
                  <Tag size="sm" plain tone="accent">
                    模型判断为攻击 {chunk.model_score.toFixed(2)}
                  </Tag>
                )}
            </span>
          </header>
          <p>
            <ListingHighlightedText text={chunk.content} spans={chunk.spans} />
          </p>
        </article>
      ))}
    </div>
  );
}
