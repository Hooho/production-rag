type SetTab = "items" | "runs";

export function QuestionSetTabs({
  tab,
  questionCount,
  runCount,
  onChange,
}: {
  tab: SetTab;
  questionCount: number;
  runCount: number;
  onChange: (value: SetTab) => void;
}) {
  return (
    <div className="document-detail-tabs ev-tabs rg-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={tab === "items"}
        className={tab === "items" ? "active" : ""}
        onClick={() => onChange("items")}
      >
        题目<span>{questionCount}</span>
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={tab === "runs"}
        className={tab === "runs" ? "active" : ""}
        onClick={() => onChange("runs")}
      >
        运行记录<span>{runCount}</span>
      </button>
    </div>
  );
}
