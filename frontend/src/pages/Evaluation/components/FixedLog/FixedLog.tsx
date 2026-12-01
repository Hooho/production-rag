import { useState } from "react";
import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { withEvalEvidence } from "../../../../components/EvalEvidenceAnnotation/EvalEvidenceAnnotation";
import { formatDuration as formatMs } from "../../../../utils/format";
import { EvidenceStatus } from "../EvidenceStatus/EvidenceStatus";
import { FinalDelivery } from "../FinalDelivery/FinalDelivery";
import { FixedRetrievalSteps } from "../FixedRetrievalSteps/FixedRetrievalSteps";
import { MaterialLine } from "../MaterialLine/MaterialLine";
import { fixedEvidenceRows } from "../../utils/fixedEvidenceRows";
import { fixedMaterial } from "../../utils/evaluationMaterial";
import { fixedRetrievalSources } from "../../utils/fixedRetrievalSources";
import { extendedParts } from "../../utils/retrievalChunkItem";
import { evidenceChunkLists } from "../../utils/retrievalEvidenceTargets";

export function FixedLog({
  question,
  params,
  config,
}: {
  question: EvalQuestion;
  params: string[];
  config: EvalRun["config"];
}) {
  const [expanded, setExpanded] = useState(false);
  const { items, retryItems } = fixedRetrievalSources(question);
  const retry = question.retry;
  const sufficiency = question.sufficiency;
  const searches = 1 + (sufficiency?.retried ? 1 : 0);
  const usedRetry = Boolean(sufficiency?.retry_used);
  // 放进回答上下文的图谱关系：补充检索被采用时用补充检索那次的，否则用第一次的。
  const relationDiagnostics = usedRetry
    ? retry?.diagnostics
    : question.diagnostics;
  const contextRelations = relationDiagnostics?.context_relations?.items ?? [];
  // 每个计分项所在的分片（Agent 记的所在分块，旧记录用固定流程命中的分片），用来算每次检索命中了第几个计分项。
  const evidenceLists = evidenceChunkLists(question);
  const total = question.answerable ? evidenceLists.length : 0;
  // 计分项的正文：打开原文时标出命中的是哪几条，和 evidenceLists 的下标一一对应。
  const evidenceTexts = question.agent?.evidence?.length
    ? question.agent.evidence
    : (question.evidence ?? []);
  const retryEvidence =
    retry?.evidence && retry.sources
      ? fixedEvidenceRows(
          {
            ...question,
            sources: retry.sources,
            evidence: retry.evidence,
            retry: undefined,
            sufficiency: undefined,
            cleared: false,
          },
          config,
        )
      : undefined;
  // 这里展示第一次检索合并后的结果，不受后续补充检索或充分性清空影响。
  const mergedEvidence = fixedEvidenceRows(
    { ...question, retry: undefined, sufficiency: undefined, cleared: false },
    config,
  );
  return withEvalEvidence(
    question.evidence ?? [],
    <section className="ag-log">
      <div className="ag-log-title">
        固定流程
        <small>
          检索 {searches} 次
          {sufficiency?.checked ? ` · 判断 ${sufficiency.calls ?? 1} 次` : ""} ·
          耗时 {formatMs(question.flow_latency_ms ?? question.latency_ms)}
        </small>
      </div>
      <EvidenceStatus
        question={question}
        rows={fixedEvidenceRows(question, config)}
        graphEnabled={Boolean(
          config.methods?.includes("graph") || question.graph_hits,
        )}
        expanded={expanded}
        onToggle={() => setExpanded(!expanded)}
      >
        <FinalDelivery
          question={question}
          items={question.cleared ? [] : usedRetry ? retryItems : items}
          unavailable={
            !question.cleared &&
            (usedRetry ? !retry?.sources : !question.sources)
          }
        />
      </EvidenceStatus>
      <DetailDialog
        open={expanded}
        title="固定流程 · 检索详情"
        onClose={() => setExpanded(false)}
        className="ag-retrieval-dialog"
        size="table"
      >
        <div className="ag-retrieval-content">
          {expanded && (
            <p className="ag-muted ag-numbering-note">
              标签显示分片在文档中的位置；命中表示包含计分项，点击分片查看原文。
            </p>
          )}
          {expanded && (
            <>
              <FixedRetrievalSteps
                question={question}
                params={params}
                config={config}
                items={items}
                retryItems={retryItems}
                evidenceLists={evidenceLists}
                total={total}
                usedRetry={usedRetry}
                mergedEvidence={mergedEvidence}
                retryEvidence={retryEvidence}
              />
              {question.cleared && (
                <div className="ag-flow-cleared">
                  判断资料不足，已清空：线上会直接拒答。
                </div>
              )}
              <MaterialLine
                material={fixedMaterial(question)}
                relations={contextRelations}
                relationReason={
                  relationDiagnostics?.context_relations?.reason ?? null
                }
                entries={
                  question.cleared
                    ? []
                    : (usedRetry ? retryItems : items).map((item) => {
                        const hits = Array.from(
                          { length: total },
                          (_, index) => index,
                        ).filter((index) =>
                          (item.parts ?? []).some((chunkId) =>
                            evidenceLists[index]?.includes(chunkId),
                          ),
                        );
                        return {
                          id: item.id,
                          chunkId: item.chunkId ?? null,
                          position: item.position,
                          extended: extendedParts(item).length,
                          from: usedRetry ? "补充检索命中" : "第 1 次检索命中",
                          hits,
                          extHits: hits.filter(
                            (index) =>
                              !(
                                item.chunkId &&
                                evidenceLists[index]?.includes(item.chunkId)
                              ),
                          ),
                          source: {
                            key: item.key,
                            id: item.id,
                            title: item.title,
                            heading: item.heading,
                            text: item.text ?? "",
                            chunkId: item.chunkId,
                            parts: item.parts,
                            relevance: item.relevance,
                          },
                          evidence: hits.map((index) => ({
                            number: index + 1,
                            text: evidenceTexts[index]?.text ?? "",
                          })),
                        };
                      })
                }
              />
            </>
          )}
        </div>
      </DetailDialog>
    </section>,
  );
}
