import type { EvalPreludeTurn } from "../../../types/api/evalDataset";
import type { EvalScoringGroup } from "../../../types/api/evalEvidence";
import { useState, type FormEvent } from "react";
import {
  addEvalDatasetItem,
  addEvalDatasetPair,
  generateEvalDatasetItems,
  reviewEvalDatasetItem,
} from "../../../dao/evalDataset";
import type { EvalDataset, EvalItem } from "../../../types/api/evalDataset";

export function useDatasetBrowser({
  dataset,
  onToast,
  onSaved,
}: {
  dataset: EvalDataset | null;
  onToast: (kind: "success" | "error", message: string) => void;
  onSaved: () => Promise<void>;
}) {
  const [typeFilter, setTypeFilter] = useState("all");
  const [splitFilter, setSplitFilter] = useState("all");
  const [reviewFilter, setReviewFilter] = useState("all");
  const [question, setQuestion] = useState("");
  const [paraphraseQuestion, setParaphraseQuestion] = useState("");
  const [questionType, setQuestionType] = useState("事实");
  const [answerable, setAnswerable] = useState(true);
  const [groups, setGroups] = useState<EvalScoringGroup[]>([
    { label: "", targets: [] },
  ]);
  const [referenceAnswer, setReferenceAnswer] = useState("");
  const [questionSplit, setQuestionSplit] = useState("dev");
  const [history, setHistory] = useState("");
  const [prelude, setPrelude] = useState<EvalPreludeTurn[]>([]);
  const [contextTarget, setContextTarget] = useState<EvalItem | null>(null);
  const [contextDraft, setContextDraft] = useState<EvalPreludeTurn[]>([]);
  const [contextSaving, setContextSaving] = useState(false);

  const [aiCount, setAiCount] = useState(1);
  const [aiType, setAiType] = useState("");
  const [aiSplit, setAiSplit] = useState("dev");
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<"choose" | "manual" | "ai" | null>(
    null,
  );
  if (!dataset) return null;
  const items = dataset.items;
  const counts: Record<string, number> = {};
  for (const item of items) counts[item.type] = (counts[item.type] ?? 0) + 1;
  const reviewedCount =
    dataset.reviewed_count ??
    items.filter((item) => item.reviewed === true).length;
  const unreviewed = dataset.pending_count ?? items.length - reviewedCount;
  // 筛选按钮的数量只统计其他筛选条件下的交集，避免“已审核 15”但列表实际只有 2 条的错觉。
  function matchesFilterScope(
    item: EvalItem,
    ignored: "type" | "split" | "review" | "none",
  ) {
    if (ignored !== "type" && typeFilter !== "all" && item.type !== typeFilter)
      return false;
    if (
      ignored !== "split" &&
      splitFilter !== "all" &&
      item.split !== splitFilter
    )
      return false;
    if (
      ignored !== "review" &&
      reviewFilter === "pending" &&
      item.reviewed === true
    )
      return false;
    if (
      ignored !== "review" &&
      reviewFilter === "reviewed" &&
      item.reviewed !== true
    )
      return false;
    return true;
  }

  // 生成当前筛选上下文中的数量，保证每组筛选按钮和实际可见列表使用同一套交集口径。
  function countInScope(
    ignored: "type" | "split" | "review",
    predicate: (item: EvalItem) => boolean,
  ) {
    let count = 0;
    for (const item of items) {
      if (matchesFilterScope(item, ignored) && predicate(item)) count += 1;
    }
    return count;
  }

  const typeOptions: [string, string][] = [
    ["all", `全部 ${countInScope("type", () => true)}`],
  ];
  for (const type of dataset.types)
    typeOptions.push([
      type,
      `${type} ${countInScope("type", (item) => item.type === type)}`,
    ]);
  const splitOptions: [string, string][] = [
    ["all", `全部范围 ${countInScope("split", () => true)}`],
    ["dev", `开发集 ${countInScope("split", (item) => item.split === "dev")}`],
    [
      "holdout",
      `留出集 ${countInScope("split", (item) => item.split === "holdout")}`,
    ],
  ];
  const scopedReviewedCount = countInScope(
    "review",
    (item) => item.reviewed === true,
  );
  const scopedPendingCount = countInScope(
    "review",
    (item) => item.reviewed !== true,
  );
  const scopedTotal = scopedReviewedCount + scopedPendingCount;
  const visible = items.filter((item) => matchesFilterScope(item, "none"));

  // 把多行文本转换为非空数组，计分项和追问历史都采用“一行一条”的编辑方式。
  function readLines(value: string) {
    const lines = [];
    for (const line of value.split("\n")) {
      const trimmed = line.trim();
      if (trimmed) lines.push(trimmed);
    }
    return lines;
  }

  // 打开添加题目弹窗时只重置表单流程；操作结果由全局 Toast 短暂提示，避免页面留下旧反馈。
  function openAddDialog() {
    setAddMode("choose");
  }

  // 关闭弹窗只结束当前编辑流程；成功和失败结果统一由 Toast 展示。
  function closeAddDialog() {
    setAddMode(null);
  }

  async function submitManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      if (questionType === "同义改写") {
        await addEvalDatasetPair({
          original_question: question,
          paraphrase_question: paraphraseQuestion,
          answerable,
          evidence: [],
          ...(answerable ? { evidence_groups: groups } : {}),
          reference_answer: referenceAnswer,
          split: questionSplit,
        });
      } else {
        await addEvalDatasetItem({
          question,
          type: questionType,
          answerable,
          evidence: [],
          ...(answerable ? { evidence_groups: groups } : {}),
          reference_answer: referenceAnswer,
          split: questionSplit,
          history: [],
          prelude,
        });
      }
      await onSaved();
      setQuestion("");
      setParaphraseQuestion("");
      setGroups([{ label: "", targets: [] }]);
      setReferenceAnswer("");
      setHistory("");
      setPrelude([]);
      closeAddDialog();
      onToast(
        "success",
        questionType === "同义改写"
          ? "同义改写题对已保存为两条独立题目。"
          : "题目已加入评测集。",
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function submitAi(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await generateEvalDatasetItems({
        count: aiCount,
        split: aiSplit,
        type: aiType || null,
      });
      await onSaved();
      closeAddDialog();
      onToast(
        "success",
        `已生成 ${result.items.length} 题，已标记为待人工审核。`,
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  }

  // 审核按钮只改变审核状态，不改动题目内容；成功后刷新列表，让题目立即进入可评测数量。
  async function reviewItem(itemId: string) {
    if (reviewingId) return;
    setReviewingId(itemId);
    try {
      await reviewEvalDatasetItem(itemId);
      await onSaved();
      onToast("success", `${itemId} 已审核通过，可用于评测。`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setReviewingId(null);
    }
  }

  return {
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
  };
}
