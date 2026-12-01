import styles from "./LabForm.module.css";
import layout from "../../RetrievalLab.module.css";
import type { LabResult } from "../../../../types/api/retrievalLab";

type Props = {
  question: string;
  onQuestion: (question: string) => void;
  baseline: LabResult | null;
  pending: "baseline" | "comparison" | null;
  onBaseline: () => void;
  onCompare: (graph: boolean, limit?: number) => void;
};

export function LabForm({
  question,
  onQuestion,
  baseline,
  pending,
  onBaseline,
  onCompare,
}: Props) {
  return (
    <section className={`${layout.section} ${styles.formSection}`}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onBaseline();
        }}
      >
        <label>
          查询问题
          <textarea
            required
            maxLength={2000}
            value={question}
            onChange={(event) => onQuestion(event.target.value)}
            disabled={!!pending}
          />
        </label>
        <button
          className={`primary-button ${pending === "baseline" ? "is-loading" : ""}`}
          disabled={!!pending || !question.trim()}
        >
          运行基准
        </button>
      </form>
      {baseline && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const limit = data.get("limit");
            onCompare(data.has("graph"), limit ? Number(limit) : undefined);
          }}
        >
          <label>
            <input
              type="checkbox"
              name="graph"
              defaultChecked={baseline.graph}
              disabled={!!pending}
            />{" "}
            图检索
          </label>
          {baseline.return_limit !== null && (
            <label>
              返回条数{" "}
              <input
                name="limit"
                type="number"
                min={1}
                max={50}
                required
                defaultValue={baseline.return_limit}
                disabled={!!pending}
              />
            </label>
          )}
          <button
            className={`secondary-button ${pending === "comparison" ? "is-loading" : ""}`}
            disabled={!!pending}
          >
            运行对比
          </button>
        </form>
      )}
    </section>
  );
}
