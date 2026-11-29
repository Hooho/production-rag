import type { EvalDataset } from "../../../../types/api/evalDataset";
import { FilterChips } from "../FilterChips/FilterChips";
import { DatasetQuestionCard } from "../DatasetQuestionCard/DatasetQuestionCard";
import { DatasetPreludeDialog } from "../DatasetPreludeDialog/DatasetPreludeDialog";
import { DatasetManualForm } from "../DatasetManualForm/DatasetManualForm";
import { DatasetAiForm } from "../DatasetAiForm/DatasetAiForm";
import { DatasetSkeleton } from "../DatasetSkeleton/DatasetSkeleton";
import { useDatasetBrowser } from "../../hooks/useDatasetBrowser";

const DATASET_TYPE_DESCRIPTIONS: Record<string, string> = {
  all: "全部题型。",
  事实: "直接问语料里的事实，看能不能找回原文。",
  同义改写: "换个说法问同一件事，看检索能不能认出来。",
  关键词: "短的关键词式问题，看关键词检索。",
  多轮追问: "接着上一轮追问，看能不能补全问题。",
  无法回答: "语料里没有答案，看能不能正确拒答。",
};

export function DatasetBrowser({
  dataset,
  onToast,
  onSaved,
}: {
  dataset: EvalDataset | null;
  onToast: (kind: "success" | "error", message: string) => void;
  onSaved: () => Promise<void>;
}) {
  const view = useDatasetBrowser({ dataset, onToast, onSaved });
  if (!view || !dataset) return <DatasetSkeleton />;
  const {
    typeFilter,
    setTypeFilter,
    splitFilter,
    setSplitFilter,
    reviewFilter,
    setReviewFilter,
    question,
    setQuestion,
    paraphraseQuestion,
    setParaphraseQuestion,
    questionType,
    setQuestionType,
    answerable,
    setAnswerable,
    groups,
    setGroups,
    referenceAnswer,
    setReferenceAnswer,
    questionSplit,
    setQuestionSplit,
    prelude,
    setPrelude,
    contextTarget,
    setContextTarget,
    contextDraft,
    setContextDraft,
    contextSaving,
    setContextSaving,
    aiCount,
    setAiCount,
    aiType,
    setAiType,
    aiSplit,
    setAiSplit,
    saving,
    reviewingId,
    addMode,
    setAddMode,
    typeOptions,
    splitOptions,
    scopedReviewedCount,
    scopedPendingCount,
    scopedTotal,
    visible,
    openAddDialog,
    closeAddDialog,
    submitManual,
    submitAi,
    reviewItem,
  } = view;
  return (
    <div>
      <div className="ev-dataset-toolbar">
        {/* 只说明这个评测集是干什么的；题数、审核状态在下面的筛选里已经有了。 */}
        <p className="ev-muted-note">
          改了参数跑一遍，看分数变好还是变差。平时用开发集，定下来后再用留出集确认。
        </p>
        <button
          className="primary-button ev-add-question-button"
          type="button"
          onClick={openAddDialog}
        >
          添加题目
        </button>
      </div>
      {addMode && (
        <div
          className="ev-add-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAddDialog();
          }}
        >
          <div
            className="ev-add-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ev-add-dialog-title"
          >
            <div className="ev-add-modal-header">
              <h3 id="ev-add-dialog-title">
                {addMode === "choose"
                  ? "添加题目"
                  : addMode === "manual"
                    ? "手动添加题目"
                    : "AI 添加题目"}
              </h3>
              <button
                className="ev-modal-close"
                type="button"
                aria-label="关闭"
                onClick={closeAddDialog}
              >
                ×
              </button>
            </div>
            {addMode === "choose" ? (
              <div className="ev-add-choices">
                <button
                  className="ev-add-choice"
                  type="button"
                  onClick={() => setAddMode("manual")}
                >
                  <strong>手动添加</strong>
                  <span>填写问题、计分项、目标分片和标准答案</span>
                </button>
                <button
                  className="ev-add-choice"
                  type="button"
                  onClick={() => setAddMode("ai")}
                >
                  <strong>AI 添加</strong>
                  <span>根据当前语料起草题目，生成后需要人工审核</span>
                </button>
              </div>
            ) : (
              <>
                <button
                  className="ev-modal-back"
                  type="button"
                  onClick={() => setAddMode("choose")}
                >
                  ← 选择添加方式
                </button>
                {addMode === "manual" ? (
                  <DatasetManualForm
                    dataset={dataset}
                    saving={saving}
                    submitManual={submitManual}
                    questionType={questionType}
                    setQuestionType={setQuestionType}
                    questionSplit={questionSplit}
                    setQuestionSplit={setQuestionSplit}
                    question={question}
                    setQuestion={setQuestion}
                    paraphraseQuestion={paraphraseQuestion}
                    setParaphraseQuestion={setParaphraseQuestion}
                    answerable={answerable}
                    setAnswerable={setAnswerable}
                    groups={groups}
                    setGroups={setGroups}
                    referenceAnswer={referenceAnswer}
                    setReferenceAnswer={setReferenceAnswer}
                    prelude={prelude}
                    setPrelude={setPrelude}
                  />
                ) : (
                  <DatasetAiForm
                    dataset={dataset}
                    saving={saving}
                    submitAi={submitAi}
                    aiCount={aiCount}
                    setAiCount={setAiCount}
                    aiType={aiType}
                    setAiType={setAiType}
                    aiSplit={aiSplit}
                    setAiSplit={setAiSplit}
                  />
                )}
              </>
            )}
          </div>
        </div>
      )}
      <div className="ev-filters" aria-label="评测集筛选">
        <div className="ev-filter-group">
          <legend className="ev-filter-label">题目类型</legend>
          <FilterChips
            value={typeFilter}
            options={typeOptions}
            onChange={setTypeFilter}
          />
        </div>
        <span className="ev-filter-divider" aria-hidden="true" />
        <div className="ev-filter-group">
          <legend className="ev-filter-label">范围</legend>
          <FilterChips
            value={splitFilter}
            options={splitOptions}
            onChange={setSplitFilter}
          />
        </div>
        <span className="ev-filter-divider" aria-hidden="true" />
        <div className="ev-filter-group">
          <legend className="ev-filter-label">审核类型</legend>
          <FilterChips
            value={reviewFilter}
            options={[
              ["all", `全部 ${scopedTotal}`],
              ["pending", `待审核 ${scopedPendingCount}`],
              ["reviewed", `已审核 ${scopedReviewedCount}`],
            ]}
            onChange={setReviewFilter}
          />
        </div>
      </div>
      <p className="ev-filter-help">
        <span className="ev-info-icon" role="img" aria-label="说明">
          i
        </span>
        <span>
          {DATASET_TYPE_DESCRIPTIONS[typeFilter] ??
            DATASET_TYPE_DESCRIPTIONS.all}
        </span>
      </p>
      <div className="ev-dataset">
        {visible.map((item) => (
          <DatasetQuestionCard
            key={item.id}
            item={item}
            reviewingId={reviewingId}
            reviewItem={reviewItem}
            setContextTarget={setContextTarget}
            setContextDraft={setContextDraft}
          />
        ))}
      </div>
      {contextTarget && (
        <DatasetPreludeDialog
          contextTarget={contextTarget}
          contextDraft={contextDraft}
          setContextDraft={setContextDraft}
          contextSaving={contextSaving}
          setContextSaving={setContextSaving}
          setContextTarget={setContextTarget}
          onToast={onToast}
          onSaved={onSaved}
        />
      )}
    </div>
  );
}
