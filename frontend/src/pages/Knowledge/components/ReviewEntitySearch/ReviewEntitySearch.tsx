import { useState, type FormEvent, type ReactNode } from "react";
import { searchGraphReviewEntities } from "../../../../dao/graphReviews";
import type { GraphReviewEntity } from "../../../../types/api/graphReviews";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { errorText, useToast } from "../../../../components/Toast/Toast";
import { ReviewEntityItem } from "../ReviewEntityItem/ReviewEntityItem";

export function ReviewEntitySearch({
  documentId,
  action,
  note,
  muted,
}: {
  documentId: string;
  action: (entity: GraphReviewEntity) => ReactNode;
  note?: (entity: GraphReviewEntity) => ReactNode;
  muted?: (entity: GraphReviewEntity) => boolean;
}) {
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GraphReviewEntity[] | null>(null);
  const [searching, setSearching] = useState(false);

  async function search(event?: FormEvent) {
    event?.preventDefault();
    const keyword = query.trim();
    if (!keyword || searching) return;
    setSearching(true);
    try {
      const { items } = await searchGraphReviewEntities(documentId, keyword);
      setResults(items);
    } catch (reason) {
      toast("error", `搜索失败：${errorText(reason)}`);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="gr-picker-results">
      <form className="gr-picker-search" onSubmit={search}>
        <input
          type="search"
          placeholder="搜实体名或描述，例如：腾讯控股"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <button
          type="submit"
          className={`secondary-button${searching ? " is-loading" : ""}`}
          disabled={searching || !query.trim()}
        >
          搜索
        </button>
      </form>
      {searching ? (
        <LoadingSkeleton label="正在搜索">
          {[0, 1, 2].map((index) => (
            <SkeletonBlock key={index} style={{ height: 64 }} />
          ))}
        </LoadingSkeleton>
      ) : results === null ? null : results.length === 0 ? (
        <p className="graph-note">没有匹配的实体。</p>
      ) : (
        <ul className="gr-entities">
          {results.map((entity) => (
            <ReviewEntityItem
              key={entity.id}
              entity={entity}
              actions={action(entity)}
              note={note?.(entity)}
              muted={muted?.(entity)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
