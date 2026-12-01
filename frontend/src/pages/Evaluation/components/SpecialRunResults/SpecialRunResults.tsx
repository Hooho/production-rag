import type { EvalRun } from "../../../../types/api/evalRuns";
import { SpecialSection } from "../Special/Special";
import { Tag } from "../../../../components/Tag/Tag";

// 专项评测结果：每个专项一张卡片，卡片里是这个专项的通过数、和上次相比的变化、逐题结果。
export function SpecialRunResults({ run }: { run: EvalRun }) {
  const sections = run.special ?? [];
  return (
    <div className="sp-run-sections">
      <p className="ev-muted-note">
        专项题是难题，分数低正常，不计入调参分数。
      </p>
      {sections.map((section) => (
        <section key={section.suite_id} className="sp-run-section">
          <h3>
            {section.name}
            <Tag size="sm" hue className="is-after">
              {section.method_label}
            </Tag>
          </h3>
          {section.description && <p>{section.description}</p>}
          <SpecialSection section={{ ...section, run_config: run.config }} />
        </section>
      ))}
    </div>
  );
}
