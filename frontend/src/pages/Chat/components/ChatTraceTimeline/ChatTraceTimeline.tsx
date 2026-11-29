import { useState } from "react";
import { AgentStepView } from "../AgentTrace/AgentTrace";
import type { AgentRound } from "../../../../types/api/agent";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import type { Source, TraceStep } from "../../../../types/api/chat";
import { CandidateChunksDialog } from "../../../../components/RetrievalDiagnostics/components/CandidateChunksDialog/CandidateChunksDialog";
import {
  poolCandidates,
  poolBreakdownText,
  returnedCandidates,
  textQueries,
} from "../../../../components/RetrievalDiagnostics/utils/candidates";
import { formatResultLabel } from "../../../../utils/formatResultLabel";
import { stepPurpose } from "../../utils/stepResultFields";
import { RunSummary } from "../RunSummary/RunSummary";
import { StepResult } from "../StepResult/StepResult";
import { TraceStepCard } from "../TraceStepCard/TraceStepCard";
import { TraceTimeline } from "../TraceTimeline/TraceTimeline";
import { TraceRetrievalDiagnostics } from "../TraceRetrievalDiagnostics/TraceRetrievalDiagnostics";
import { PART_PURPOSES, traceRows } from "./traceRows";

export function ChatTraceTimeline({
  steps,
  live = false,
  answer,
  sources,
  traceId,
  requestId,
  rounds,
}: {
  steps: TraceStep[];
  live?: boolean;
  answer?: string;
  sources?: Source[];
  traceId?: string;
  requestId?: string;
  rounds?: AgentRound[];
}) {
  // 「本步结果」里的两个数字：点开看具体是哪几个分片（候选池、最终返回的）。
  const [drill, setDrill] = useState<{
    kind: "pool" | "returned";
    data: RetrievalDiagnosticsData;
  } | null>(null);
  const drillPool = drill?.kind === "pool" ? poolCandidates(drill.data) : [];
  const drillReturned =
    drill?.kind === "returned" ? returnedCandidates(drill.data) : [];
  return (
    <>
      <TraceTimeline steps={steps} live={live}>
        {traceRows(steps, {
          onPool: (data) => setDrill({ kind: "pool", data }),
          onReturned: (data) => setDrill({ kind: "returned", data }),
        }).map(({ step, part, title, detail, duration }, index) => (
          <TraceStepCard
            key={part ? `${step.id}-${part}` : step.id}
            step={step}
            index={index}
            live={live}
            title={part ? title : step.title}
            description={
              part
                ? PART_PURPOSES[part]
                : (step.status !== "failed" && stepPurpose(step.result)) ||
                  step.detail
            }
            duration={part ? duration : step.duration_ms}
          >
            {part ? (
              <div className="result-grid">
                <div className="result-row result-step_detail">
                  <span>{formatResultLabel("step_detail")}</span>
                  <div className="result-value">{detail}</div>
                </div>
                <div className="result-row result-diagnostics">
                  <span>{formatResultLabel("diagnostics")}</span>
                  <div className="result-value">
                    <TraceRetrievalDiagnostics
                      part={part}
                      data={
                        step.result?.diagnostics as RetrievalDiagnosticsData
                      }
                      embeddingModel={String(step.result?.model_called ?? "")
                        .split("；")[0]
                        .replace("（向量模型）", "")}
                    />
                  </div>
                </div>
              </div>
            ) : step.id === "agent" ? (
              <AgentStepView
                step={step}
                requestId={requestId}
                rounds={rounds}
              />
            ) : step.id === "complete" && step.status !== "failed" ? (
              <RunSummary
                steps={steps}
                answer={answer}
                sources={sources}
                traceId={traceId}
              />
            ) : (
              <StepResult
                step={step}
                detail={
                  step.status !== "failed" && stepPurpose(step.result)
                    ? step.detail
                    : undefined
                }
                Diagnostics={TraceRetrievalDiagnostics}
              />
            )}
          </TraceStepCard>
        ))}
      </TraceTimeline>
      {/* 从「本步结果」点开的两个弹窗：候选池和最终返回的分片。 */}
      {drill?.kind === "pool" && drillPool.length > 0 && (
        <CandidateChunksDialog
          open
          title={`交给重排的 ${drillPool.length} 个分片`}
          lead={`${poolBreakdownText(drillPool)}，共 ${drillPool.length} 个分片`}
          leadNote="按 RRF 得分排；每行写清楚这片是哪几路找到的、在各路的排名表里第几"
          candidates={drillPool}
          queries={textQueries(drill.data)}
          scoreKind="rrf"
          splitQuota
          rrfK={drill.data.config.rrf_k}
          fusion={drill.data.config.fusion}
          onClose={() => setDrill(null)}
        />
      )}
      {drill?.kind === "returned" && drillReturned.length > 0 && (
        <CandidateChunksDialog
          open
          title={`最终返回的 ${drillReturned.length} 个分片`}
          lead={`交给回答模型的 ${drillReturned.length} 个分片`}
          leadNote="按重排概率排；每行写清楚这片是哪几路找到的、在各路的排名表里第几"
          candidates={drillReturned}
          queries={textQueries(drill.data)}
          scoreKind="rerank"
          rrfK={drill.data.config.rrf_k}
          fusion={drill.data.config.fusion}
          onClose={() => setDrill(null)}
        />
      )}
    </>
  );
}
