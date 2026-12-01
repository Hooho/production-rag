import type { EvalQuestion } from "../../../../types/api/evalQuestions";
import type { EvalRun } from "../../../../types/api/evalRuns";
import { ScoringItems } from "../ScoringItems/ScoringItems";
import { FixedLog } from "../FixedLog/FixedLog";
import { AgentError } from "../AgentError/AgentError";
import { AgentLog } from "../AgentLog/AgentLog";

export function AgentQuestionDetail({
  question,
  hasFixed,
  params,
  config,
}: {
  question: EvalQuestion;
  hasFixed: boolean;
  params: string[];
  config: EvalRun["config"];
}) {
  const agent = question.agent;
  // 所有报告使用同一计分项组件；历史字段在接口层统一。
  const texts = (agent?.evidence ?? []).length
    ? agent!.evidence
    : question.evidence;
  return (
    <div className="ev-question-body">
      {agent?.error && (
        <AgentError title="Agent 运行失败" message={agent.error} />
      )}
      {question.answerable ? (
        <ScoringItems items={texts} />
      ) : (
        <p className="ev-muted-note">没有答案的题，拿到的资料越少越好。</p>
      )}

      <div className={`ag-columns ${hasFixed ? "" : "is-single"}`}>
        {hasFixed && (
          <FixedLog question={question} params={params} config={config} />
        )}
        {agent && (
          <AgentLog
            question={question}
            graphEnabled={config.methods?.includes("graph")}
          />
        )}
      </div>
    </div>
  );
}
