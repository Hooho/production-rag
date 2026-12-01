import { Tag } from "../../../../components/Tag/Tag";
import type { GraphReviewEntity } from "../../../../types/api/graphReviews";
import type { Tone } from "../../../../types/tags";
import type { ReviewStep } from "../../utils/graphReviewSteps";
import type { Decision } from "../../utils/graphMergePlan";
import type {
  Candidate,
  CandidateRow,
  Verdict,
} from "../ReviewCandidateList/useReviewCandidateList";
import { ReviewEntityItem } from "../ReviewEntityItem/ReviewEntityItem";
import { similarityLabel } from "../CandidateSimilarity/CandidateSimilarity";
import { CandidateModelJudgment } from "./components/CandidateModelJudgment/CandidateModelJudgment";
import { CandidateDecision } from "./components/CandidateDecision/CandidateDecision";

const verdicts: Record<Verdict, { label: string; tone: Tone }> = {
  merge: { label: "建议合并", tone: "info" },
  separate: { label: "建议不合并", tone: "neutral" },
  failed: { label: "判断失败", tone: "danger" },
  running: { label: "判断中", tone: "warning" },
};

export function ReviewCandidateCard({
  row,
  step,
  entities,
  decisions,
  applied,
  onDecide,
  busy,
  loading,
  openEvidence,
  openSimilarity,
  openText,
}: {
  row: CandidateRow;
  step: ReviewStep;
  entities: ReadonlyMap<string, GraphReviewEntity>;
  decisions: Readonly<Record<string, Decision>>;
  applied: ReadonlySet<string>;
  onDecide?: (ids: string[], decision: Decision | null) => Promise<unknown>;
  busy: boolean;
  loading: string | null;
  openEvidence: (entity: GraphReviewEntity, group: GraphReviewEntity[]) => void;
  openSimilarity: (candidate: Candidate) => void;
  openText: (title: string, text: string) => void;
}) {
  const { candidate, verdict, ids } = row;
  const showModel = step >= 2;
  const showDecide = step === 3 && ids.length > 0;
  return (
    <article className={`gr-card ${showModel ? `is-${verdict}` : ""}`}>
      <header className="gr-card-head">
        <span className="gr-card-id">#{candidate.id}</span>
        {candidate.kind === "similar" ? (
          <button
            type="button"
            className="gr-kind"
            title="看相似度是拿什么算的"
            onClick={() => openSimilarity(candidate)}
          >
            语义相似 {similarityLabel(candidate)} ▸
          </button>
        ) : candidate.kind === "same_name" ? (
          <span className="gr-kind is-static">名字相同</span>
        ) : (
          <span className="gr-card-reason">{candidate.reason}</span>
        )}
        <span className="gr-grow" />
        {showModel && (
          <Tag size="sm" dot tone={verdicts[verdict].tone}>
            {verdicts[verdict].label}
          </Tag>
        )}
      </header>

      <ul className="gr-entities">
        {/* 发给模型时用的编号（e1、e2……），模型的理由里会引用它。 */}
        {candidate.entities.map((item, index) => (
          <ReviewEntityItem
            key={item.id}
            entity={item}
            code={`e${index + 1}`}
            onEvidence={(entity) => openEvidence(entity, candidate.entities)}
          />
        ))}
      </ul>

      {showModel && (
        <CandidateModelJudgment
          row={row}
          step={step}
          entities={entities}
          openText={openText}
        />
      )}
      {showDecide && (
        <CandidateDecision
          row={row}
          decisions={decisions}
          applied={applied}
          onDecide={onDecide}
          busy={busy}
          loading={loading}
        />
      )}
    </article>
  );
}
