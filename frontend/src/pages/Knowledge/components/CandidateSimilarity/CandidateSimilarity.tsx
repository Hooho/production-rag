import Table from "../../../../components/Table/Table";
import { Tag } from "../../../../components/Tag/Tag";
import type { GraphReviewReport } from "../../../../types/api/graphReviews";
import type { Candidate } from "../ReviewCandidateList/useReviewCandidateList";

export function similarityLabel(candidate: Candidate) {
  const low = candidate.similarity?.toFixed(2);
  const high = candidate.similarity_max?.toFixed(2);
  return high && high !== low ? `${low}–${high}` : low;
}

export function CandidateSimilarity({
  candidate,
  method,
}: {
  candidate: Candidate;
  method: NonNullable<GraphReviewReport["scan"]>["method"];
}) {
  const names = candidate.entities.map(
    (entity, index) => `e${index + 1} ${entity.names.join(" / ")}`,
  );
  return (
    <div className="gr-similarity">
      <p>
        {method?.metric ?? "余弦相似度"}，向量模型{" "}
        <strong>{method?.embedding?.model ?? "—"}</strong>
        {method?.embedding && !method.embedding.semantic && (
          <Tag size="sm" tone="warning">
            字面相似，不是语义
          </Tag>
        )}
        。组里任意两个都 ≥ {method?.min_similarity ?? "门槛"}{" "}
        才放在一起；名字相同的记 1。
      </p>
      {candidate.pairs && (
        <Table className="gr-pairs">
          <tbody>
            {[...candidate.pairs]
              .sort((x, y) => y[2] - x[2])
              .map(([i, j, score]) => (
                <tr key={`${i}-${j}`}>
                  <td>{names[i]}</td>
                  <td>↔</td>
                  <td>{names[j]}</td>
                  <td>{score.toFixed(2)}</td>
                </tr>
              ))}
          </tbody>
        </Table>
      )}
      <p className="gr-small">
        实际拿去算向量的文字（格式：
        {method?.text_format ?? "名字（类型）：描述"}）：
      </p>
      {candidate.entities.map((entity, index) => (
        <section key={entity.id}>
          <strong>{names[index]}</strong>
          <pre className="graph-prompt">{candidate.texts?.[index] ?? "—"}</pre>
        </section>
      ))}
    </div>
  );
}
