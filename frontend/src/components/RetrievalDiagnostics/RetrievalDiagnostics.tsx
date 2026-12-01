import { formatDuration } from "../../utils/format";
import { RetrievalScope } from "./components/RetrievalScope/RetrievalScope";
import { RecallSection } from "./components/RecallSection/RecallSection";
import { RerankSection } from "./components/RerankSection/RerankSection";
import { DiagnosticsDialogs } from "./components/DiagnosticsDialogs/DiagnosticsDialogs";
import { useRetrievalDiagnostics } from "./hooks/useRetrievalDiagnostics";
import type { RetrievalDiagnosticsProps, TechnologyTagView } from "./types";

export function RetrievalDiagnostics({
  data,
  embeddingModel,
  part,
  TechnologyTag,
}: RetrievalDiagnosticsProps & {
  TechnologyTag: TechnologyTagView;
}) {
  const state = useRetrievalDiagnostics(data);
  const { timings, graph } = state;
  const scopeSection = (
    <RetrievalScope
      scope={data.scope}
      hasGraph={Boolean(graph)}
      storeLabel={<TechnologyTag kind="store">MySQL</TechnologyTag>}
    />
  );

  const recallSection = (
    <RecallSection
      state={state}
      embeddingModel={embeddingModel}
      TechnologyTag={TechnologyTag}
    />
  );
  const rerankSection = (
    <RerankSection state={state} TechnologyTag={TechnologyTag} />
  );
  const dialogs = <DiagnosticsDialogs state={state} />;

  if (part === "scope")
    return (
      <div className="diag">
        {scopeSection}
        {dialogs}
      </div>
    );
  if (part === "recall")
    return (
      <div className="diag">
        {recallSection}
        {dialogs}
      </div>
    );
  if (part === "rerank")
    return (
      <div className="diag">
        {rerankSection}
        {dialogs}
      </div>
    );
  return (
    <div className="diag">
      {data.scope && (
        <>
          <div className="diag-part-title">
            权限范围
            {timings.scope_ms !== undefined && (
              <small>{formatDuration(timings.scope_ms)}</small>
            )}
          </div>
          {scopeSection}
        </>
      )}
      <div className="diag-part-title">
        混合检索
        {timings.recall_ms !== undefined && (
          <small>{formatDuration(timings.recall_ms)}</small>
        )}
      </div>
      {recallSection}
      <div className="diag-part-title">
        重排与过滤
        {timings.rerank_ms !== undefined && (
          <small>{formatDuration(timings.rerank_ms)}</small>
        )}
      </div>
      {rerankSection}
      {dialogs}
    </div>
  );
}
