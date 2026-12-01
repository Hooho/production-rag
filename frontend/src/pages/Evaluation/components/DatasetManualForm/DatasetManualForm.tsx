import EvalPreludeEditor from "../EvalPreludeEditor/EvalPreludeEditor";
import type { EvalPreludeTurn } from "../../../../types/api/evalDataset";
import { ScoringItemEditor } from "../ScoringItemEditor/ScoringItemEditor";
import type { EvalScoringGroup } from "../../../../types/api/evalEvidence";
import { type FormEvent } from "react";
import type { EvalDataset } from "../../../../types/api/evalDataset";

export function DatasetManualForm({
  dataset,
  saving,
  submitManual,
  questionType,
  setQuestionType,
  questionSplit,
  setQuestionSplit,
  question,
  setQuestion,
  paraphraseQuestion,
  setParaphraseQuestion,
  answerable,
  setAnswerable,
  groups,
  setGroups,
  referenceAnswer,
  setReferenceAnswer,
  prelude,
  setPrelude,
}: {
  dataset: Pick<EvalDataset, "types">;
  saving: boolean;
  submitManual: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  questionType: string;
  setQuestionType: (value: string) => void;
  questionSplit: string;
  setQuestionSplit: (value: string) => void;
  question: string;
  setQuestion: (value: string) => void;
  paraphraseQuestion: string;
  setParaphraseQuestion: (value: string) => void;
  answerable: boolean;
  setAnswerable: (value: boolean) => void;
  groups: EvalScoringGroup[];
  setGroups: (value: EvalScoringGroup[]) => void;
  referenceAnswer: string;
  setReferenceAnswer: (value: string) => void;
  prelude: EvalPreludeTurn[];
  setPrelude: (value: EvalPreludeTurn[]) => void;
}) {
  return (
    <form
      className="ev-dataset-form ev-modal-form"
      onSubmit={(event) => void submitManual(event)}
    >
      <div className="ev-form-grid">
        <label className="ev-form-field">
          题型
          <select
            value={questionType}
            onChange={(event) => setQuestionType(event.target.value)}
          >
            {dataset.types.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </label>
        <label className="ev-form-field">
          题目范围
          <select
            value={questionSplit}
            onChange={(event) => setQuestionSplit(event.target.value)}
          >
            <option value="dev">开发集</option>
            <option value="holdout">留出集</option>
          </select>
        </label>
      </div>
      {questionType === "同义改写" ? (
        <>
          <p className="ev-form-note ev-paraphrase-form-note">
            保存为两道题，共用答案和计分项。
          </p>
          <label className="ev-form-field ev-form-wide">
            问题 1（原问题）
            <input
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="填写原始问法"
              required
            />
          </label>
          <label className="ev-form-field ev-form-wide">
            问题 2（同义改写）
            <input
              value={paraphraseQuestion}
              onChange={(event) => setParaphraseQuestion(event.target.value)}
              placeholder="换一种说法询问同一事实"
              required
            />
          </label>
        </>
      ) : (
        <label className="ev-form-field ev-form-wide">
          问题
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="例如：耳机保修多久？"
            required
          />
        </label>
      )}
      <label className="ev-form-check">
        <input
          type="checkbox"
          checked={answerable}
          onChange={(event) => setAnswerable(event.target.checked)}
        />
        可回答题
      </label>
      {answerable ? (
        <div className="ev-form-field ev-form-wide">
          <span>计分项</span>
          <ScoringItemEditor groups={groups} onChange={setGroups} />
        </div>
      ) : (
        <p className="ev-form-note">
          无法回答题不设置目标分片，评估系统能否正确拒答。
        </p>
      )}
      <label className="ev-form-field ev-form-wide">
        标准答案
        <textarea
          value={referenceAnswer}
          onChange={(event) => setReferenceAnswer(event.target.value)}
          placeholder="回答应包含的事实或拒答说明"
          rows={3}
          required
        />
      </label>
      <EvalPreludeEditor value={prelude} onChange={setPrelude} />
      <button
        className="primary-button ev-form-submit"
        type="submit"
        disabled={
          saving ||
          prelude.some((turn) => !turn.confirmed) ||
          (answerable &&
            (!groups.length ||
              groups.some(
                (group) => !group.label.trim() || !group.targets.length,
              )))
        }
      >
        {saving ? "保存中…" : "加入评测集"}
      </button>
    </form>
  );
}
