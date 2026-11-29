import type { GraphReviewReport } from "../../../../../../types/api/graphReviews";

export function ReviewScanSummary({
  scan,
  scannedOnly,
  onNext,
}: {
  scan: NonNullable<GraphReviewReport["scan"]>;
  scannedOnly: boolean;
  onNext: () => void;
}) {
  const method = scan.method;
  return (
    <div className="gr-method">
      {method ? (
        <>
          <p>
            <strong>怎么找出候选：</strong>用向量模型{" "}
            <strong>{method.embedding?.model ?? "—"}</strong>{" "}
            给每个实体算向量，算的文字是「{method.text_format}」，两两算
            {method.metric}（名字完全相同的记 1）。从最像的两个开始往组里合并，
            <strong>组里任意两个都 ≥ {method.min_similarity}</strong>{" "}
            才能放在一起，每组最多 {method.max_group_size ?? "—"}{" "}
            个，每个实体只进一组（只看它最像的 {method.top_k}{" "}
            个）。不会串联，也不补查组外的对。
          </p>
          {method.embedding && !method.embedding.semantic && (
            <p className="gr-warn">
              当前没有配置 embedding
              模型，用的是字符二元组哈希：只看字面重合，不是语义相似。
            </p>
          )}
          {method.error && <p className="gr-warn">{method.error}</p>}
          <p className="gr-small">
            扫描 {scan.entity_count} 个实体 · 名字相同{" "}
            {scan.stats?.same_name ?? 0} 组 · 语义相似{" "}
            {scan.stats?.similar ?? 0} 组 · 耗时 {scan.duration_ms ?? "—"} 毫秒
          </p>
        </>
      ) : (
        <p className="gr-small">
          旧规则找出的候选 · 扫描 {scan.entity_count} 个实体。点第 2
          步的「重新检查」会按新规则重跑。
        </p>
      )}
      {scannedOnly && (
        <div className="gr-actions">
          <span className="graph-note">
            下面列出了全部 {scan.candidate_count}{" "}
            组可疑项，看完点确认，到下一步让 AI 判断。
          </span>
          <button type="button" className="primary-button" onClick={onNext}>
            确认，进入下一步
          </button>
        </div>
      )}
    </div>
  );
}
