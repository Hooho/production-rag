import { type FormEvent } from "react";
import type { EvalDataset } from "../../../../types/api/evalDataset";

export function DatasetAiForm({
  dataset,
  saving,
  submitAi,
  aiCount,
  setAiCount,
  aiType,
  setAiType,
  aiSplit,
  setAiSplit,
}: {
  dataset: Pick<EvalDataset, "types">;
  saving: boolean;
  submitAi: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  aiCount: number;
  setAiCount: (value: number) => void;
  aiType: string;
  setAiType: (value: string) => void;
  aiSplit: string;
  setAiSplit: (value: string) => void;
}) {
  return (
    <form
      className="ev-dataset-form ev-modal-form"
      onSubmit={(event) => void submitAi(event)}
    >
      <p className="ev-form-note">
        按语料起草题目、计分项和答案，生成后要人工审核。
      </p>
      <div className="ev-form-grid">
        <label className="ev-form-field">
          生成数量
          <input
            type="number"
            min={1}
            max={10}
            value={aiCount}
            onChange={(event) => setAiCount(Number(event.target.value))}
          />
        </label>
        <label className="ev-form-field">
          题型
          <select
            value={aiType}
            onChange={(event) => setAiType(event.target.value)}
          >
            <option value="">混合题型</option>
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
            value={aiSplit}
            onChange={(event) => setAiSplit(event.target.value)}
          >
            <option value="dev">开发集</option>
            <option value="holdout">留出集</option>
          </select>
        </label>
      </div>
      <button
        className="primary-button ev-form-submit"
        type="submit"
        disabled={saving}
      >
        {saving ? "生成中…" : "AI 生成并加入"}
      </button>
    </form>
  );
}
