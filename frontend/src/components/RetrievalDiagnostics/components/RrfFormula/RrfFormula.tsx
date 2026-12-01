import type { RetrievalContribution } from "../../../../types/api/retrievalTypes";
import { rrfTerms } from "../../utils/rrfTerms";
import { RrfTerm } from "../RrfTerm/RrfTerm";

// 一个分片的 RRF 分：各张排名表的贡献加起来。
export function RrfFormula({
  contributions,
  k,
  fusion,
}: {
  contributions: RetrievalContribution[];
  k: number;
  fusion?: string;
}) {
  const terms = rrfTerms(contributions, fusion);
  return (
    <span className="rrf-formula">
      {terms.map((term, index) => (
        <span key={index}>
          {index > 0 ? <b className="rrf-op">+</b> : null}
          <RrfTerm method={term.method} rank={term.rank} k={k} />
        </span>
      ))}
    </span>
  );
}
