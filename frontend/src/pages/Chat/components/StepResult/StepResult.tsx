import type { ComponentType } from "react";
import type { RetrievalDiagnosticsData } from "../../../../types/api/retrievalTypes";
import type { TraceStep } from "../../../../types/api/chat";
import { formatResultLabel } from "../../../../utils/formatResultLabel";
import type { AnswerContext } from "../../types/answerContext";
import { buildStepResult } from "../../utils/buildStepResult";
import { RetrievalSources } from "../RetrievalSources/RetrievalSources";
import { MemoryHistory } from "../MemoryHistory/MemoryHistory";
import { IntentTrace } from "../IntentTrace/IntentTrace";
import { SufficiencyTrace } from "../SufficiencyTrace/SufficiencyTrace";
import { GuardRules } from "../GuardRules/GuardRules";
import { BracketTags } from "../BracketTags/BracketTags";
import { AuditHistory } from "../AuditHistory/AuditHistory";
import { ModelMemory } from "../ModelMemory/ModelMemory";
import { ShortState } from "../ShortState/ShortState";
import { LongMemoryUsed } from "../LongMemoryUsed/LongMemoryUsed";
import { ContextParts } from "../ContextParts/ContextParts";
import { MemoryUsage } from "../MemoryUsage/MemoryUsage";
import { AnswerHistory } from "../AnswerHistory/AnswerHistory";
import { AnswerSources } from "../AnswerSources/AnswerSources";
import { AIMemorySent } from "../AIMemorySent/AIMemorySent";
import { StackField } from "../StackField/StackField";
import { ResultFieldValue } from "../ResultFieldValue/ResultFieldValue";
import { QueryRewriteNote } from "../QueryRewriteNote/QueryRewriteNote";
import { ResultFieldHelp } from "../ResultFieldHelp/ResultFieldHelp";

export function StepResult({
  step,
  detail,
  Diagnostics,
}: {
  step: TraceStep;
  detail?: string;
  Diagnostics: ComponentType<{
    data: RetrievalDiagnosticsData;
    embeddingModel?: string;
  }>;
}) {
  if (!step.result) return <span className="result-empty">无附加结果</span>;
  const { entries, queried, result } = buildStepResult(
    step.result,
    detail,
    step.field_order,
  );
  return (
    <div className="result-grid">
      {entries.map(([key, value]) => {
        const rendered =
          key === "sources" && Array.isArray(value) ? (
            <RetrievalSources items={value} />
          ) : key === "diagnostics" && value && typeof value === "object" ? (
            <Diagnostics
              data={value as RetrievalDiagnosticsData}
              embeddingModel={String(result.model_called ?? "")
                .split("；")[0]
                .replace("（向量模型）", "")}
            />
          ) : key === "mysql_history" && Array.isArray(value) ? (
            <MemoryHistory items={value} />
          ) : key === "trace" && Array.isArray(value) ? (
            <IntentTrace items={value} />
          ) : key === "sufficiency_trace" ? (
            <SufficiencyTrace result={value as Record<string, unknown>} />
          ) : key === "guard_rules" ? (
            <GuardRules result={value as Record<string, unknown>} />
          ) : // 本步结果里的【滚动摘要】这类写法显示成标签，不显示方括号。
          key === "step_detail" &&
            typeof value === "string" &&
            value.includes("【") ? (
            <span>
              <BracketTags text={value} />
            </span>
          ) : key === "audit_history" ? (
            <AuditHistory result={value as Record<string, unknown>} />
          ) : key === "model_memory" ? (
            <ModelMemory result={value as Record<string, unknown>} />
          ) : key === "short_state" ? (
            <ShortState value={value as Record<string, unknown>} />
          ) : key === "long_memory" ? (
            <LongMemoryUsed items={value as unknown[]} />
          ) : key === "context_parts" ? (
            <ContextParts result={value as Record<string, unknown>} />
          ) : key === "memory_usage" ? (
            <MemoryUsage result={value as Record<string, unknown>} />
          ) : key === "answer_history" ? (
            <AnswerHistory result={value as Record<string, unknown>} />
          ) : key === "answer_sources" ? (
            <AnswerSources context={value as AnswerContext} />
          ) : // 发给模型的上下文是次要信息，默认折叠；这一步的重点是上面的识别过程和结果。
          // 不写调用次数：小模型和大模型两次调用会合并成一段，按段数计次会误导。
          key === "ai_memory_sent" && Array.isArray(value) ? (
            <details className="ai-memory-collapse">
              <summary>展开查看</summary>
              <AIMemorySent items={value} />
            </details>
          ) : key === "ai_memory_sent" ? (
            <strong>此条历史记录未保存模型实际输入</strong>
          ) : key === "model_called" ||
            key === "call_method" ||
            key === "process_method" ? (
            <StackField field={key} value={value} step={step} />
          ) : (
            <ResultFieldValue value={value} field={key} />
          );
        return (
          <div className={`result-row result-${key}`} key={key}>
            <span>{formatResultLabel(key)}</span>
            <div className="result-value">
              {rendered}
              {queried ? (
                <QueryRewriteNote field={key} result={result} />
              ) : (
                <ResultFieldHelp field={key} value={value} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
