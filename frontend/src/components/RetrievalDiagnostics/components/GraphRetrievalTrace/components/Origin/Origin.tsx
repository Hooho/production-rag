import { EvalEvidenceAnnotation } from "../../../../../EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import type { GraphRetrievalRelation } from "../../../../../../types/api/graphRetrievalTypes";
import { SearchText } from "../../../../../SearchText/SearchText";

export function Origin({
  relation,
  query,
}: {
  relation: GraphRetrievalRelation;
  query?: string;
}) {
  return (
    <span className="grt-origin">
      <EvalEvidenceAnnotation chunkId={relation.chunk_id} origin />
      {relation.title ? (
        <SearchText text={relation.title} query={query ?? ""} />
      ) : (
        "—"
      )}
      {relation.version_number ? <em>图 v{relation.version_number}</em> : null}
    </span>
  );
}
