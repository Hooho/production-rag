import { useEffect, useState } from "react";
import { getCheckSummary } from "../../../dao/graphChecks";
import { getGraphReview } from "../../../dao/graphReviews";
import type { GraphReviewReport } from "../../../types/api/graphReviews";
import type { CheckSummaries } from "../utils/graphCheckOverview";

export function useGraphCheckReports(
  documentId: string,
  buildId: string | undefined,
  tick: number,
  revision: number,
) {
  const [report, setReport] = useState<GraphReviewReport | null>(null);
  const [summary, setSummary] = useState<CheckSummaries | null>(null);

  useEffect(() => {
    let cancelled = false;
    getGraphReview(documentId)
      .then(({ report }) => {
        if (cancelled) return;
        setReport(
          buildId === undefined || report?.build_id === buildId ? report : null,
        );
      })
      .catch(() => undefined);
    getCheckSummary(documentId)
      .then(({ steps }) => {
        if (!cancelled) setSummary(steps);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [documentId, buildId, tick, revision]);

  return { report, summary };
}
