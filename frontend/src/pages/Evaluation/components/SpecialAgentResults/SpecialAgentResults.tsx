import type { EvalCompareKey } from "../../../../types/api/evalAgentResults";
import type { EvalConfig } from "../../../../types/api/evalRunConfig";
import type { EvalRun } from "../../../../types/api/evalRuns";
import type { EvalSpecialSection } from "../../../../types/api/evalSuiteResults";
import { hueMap as typeHues } from "../../../../utils/hues";
import { fromSpecial } from "../../utils/specialQuestionResult";
import { specialTypeStats } from "../../utils/specialTypeStats";
import { AgentQuestionList } from "../AgentQuestionList/AgentQuestionList";
import { TypeStats } from "../TypeStats/TypeStats";
import { ModeCards } from "../ModeCards/ModeCards";
import { CompareLine } from "../CompareLine/CompareLine";

// 检索方式的专项勾了 Agent 时的结果：两边的通过数（和上次比）、对比分类，下面是逐题对比列表。
export function SpecialAgentResults({
  section,
}: {
  section: EvalSpecialSection;
}) {
  const modes = section.modes ?? ["fixed"];
  const hasFixed = modes.includes("fixed");
  const questions = section.questions.map((question, index) =>
    fromSpecial(question, hasFixed, index + 1),
  );
  const counts = {
    both: 0,
    fixed_only: 0,
    agent_only: 0,
    neither: 0,
  } as Record<EvalCompareKey, number>;
  for (const question of section.questions)
    if (question.compare) counts[question.compare] += 1;
  const run = {
    questions,
    config: {
      ...section.run_config,
      split: null,
      suites: [],
      modes,
      search_label: section.search_mode_label,
    },
  } as unknown as EvalRun;
  const typeStats = specialTypeStats(
    section.questions,
    hasFixed,
    modes.includes("agent"),
  );
  return (
    <div className="ev-overview ag-eval ag-special">
      {hasFixed && section.search_mode && section.search_mode !== "hybrid" && (
        <p className="ev-settings-diff">
          这个专项设置了「{section.search_mode_label}」，和 Agent
          比不公平，请用混合检索。
        </p>
      )}
      <ModeCards
        questions={questions}
        config={
          {
            ...section.run_config,
            agent: section.agent ?? section.run_config?.agent,
            search_label: section.search_mode_label,
          } as EvalConfig
        }
        hasFixed={hasFixed}
        hasAgent={modes.includes("agent")}
      />
      {hasFixed && <CompareLine counts={counts} />}
      {typeStats && (
        <>
          <div className="ev-section-title">
            按类型<small>哪类题 Agent 更强、哪类固定流程就够了</small>
          </div>
          <TypeStats
            stats={typeStats}
            hues={typeHues(section.questions.map((question) => question.type))}
            both={hasFixed}
          />
        </>
      )}
      <AgentQuestionList run={run} hasFixed={hasFixed} />
    </div>
  );
}
