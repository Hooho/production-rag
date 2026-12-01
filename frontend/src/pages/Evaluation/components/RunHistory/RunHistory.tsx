import { HistoryNoteDialog } from "../HistoryNoteDialog/HistoryNoteDialog";
import { formatTime } from "../../utils/historyDisplay";
import { errorText, useToast } from "../../../../components/Toast/Toast";
import { useState } from "react";
import { compareEvalRuns, saveEvalRunNote } from "../../../../dao/evalRuns";
import type {
  EvalComparison,
  EvalRunBrief,
} from "../../../../types/api/evalRuns";
import { EmptyRuns } from "../EmptyRuns/EmptyRuns";
import { HistoryComparisonDialog } from "../HistoryComparisonDialog/HistoryComparisonDialog";
import { RunHistoryTable } from "../RunHistoryTable/RunHistoryTable";

export function RunHistory({
  runs,
  onOpen,
  onOpenBatch,
  onDelete,
  onNote,
  running,
  onRerun,
  onRerunBatch,
}: {
  runs: EvalRunBrief[];
  onOpen: (id: string) => void;
  onOpenBatch: (id: string) => void;
  onDelete: (id: string) => Promise<void>;
  onNote: (id: string, note: string) => void;
  running: boolean;
  onRerun: (id: string) => void;
  onRerunBatch: (id: string) => Promise<void>;
}) {
  const toast = useToast();
  const historyRows = runs.filter(
    (run, index) =>
      !run.batch ||
      runs.findIndex((item) => item.batch?.id === run.batch?.id) === index,
  );
  const [noteTarget, setNoteTarget] = useState<EvalRunBrief | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteError, setNoteError] = useState("");
  async function saveNote() {
    if (!noteTarget) return;
    setNoteSaving(true);
    setNoteError("");
    try {
      const value = await saveEvalRunNote(noteTarget.id, noteDraft);
      onNote(value.id, value.note);
      setNoteTarget(null);
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setNoteSaving(false);
    }
  }
  const [picked, setPicked] = useState<string[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  // 正在重跑的批次：只有被点的那一个按钮转圈，同一行的其他按钮只禁用。
  const [rerunningId, setRerunningId] = useState<string | null>(null);
  // 指标子项不能跨表格行使用 details；显式记录展开项。记录默认都收起，点一行才展开它的指标。
  const [expandedMetricRuns, setExpandedMetricRuns] = useState<string[]>([]);
  const [comparison, setComparison] = useState<EvalComparison | null>(null);
  const [comparing, setComparing] = useState(false);
  // 勾选两条后点「对比」按钮才请求，结果在弹窗里显示（原来勾满两条就自动对比、显示在表格下面，不容易看到）。
  async function openComparison() {
    if (picked.length !== 2) return;
    // 较早的一次作为基准，变化方向始终表示"从旧到新"。
    const [first, second] = [...picked].sort();
    setComparing(true);
    try {
      setComparison(await compareEvalRuns(first, second));
    } catch (reason) {
      toast("error", errorText(reason));
    } finally {
      setComparing(false);
    }
  }
  function toggle(id: string) {
    setPicked((items) =>
      items.includes(id)
        ? items.filter((item) => item !== id)
        : [...items.slice(-1), id],
    );
  }
  function toggleMetrics(id: string) {
    setExpandedMetricRuns((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );
  }

  // 删除前明确展示时间和状态，避免把误点“删除”当成可逆操作。
  async function remove(item: EvalRunBrief) {
    if (item.status === "running") return;
    setDeletingId(item.id);
    try {
      await onDelete(item.id);
      setPicked((items) => items.filter((pickedId) => pickedId !== item.id));
    } finally {
      setDeletingId(null);
    }
  }
  if (runs.length === 0) return <EmptyRuns hasRuns={false} />;
  const pickedRuns = runs
    .filter((item) => picked.includes(item.id))
    .sort((a, b) => a.id.localeCompare(b.id));
  return (
    <div>
      <div className="ev-compare-bar">
        <span>
          {picked.length === 0
            ? "勾选两条已完成的记录，再点「对比」看指标变化。"
            : picked.length === 1
              ? "已选 1 条，再选 1 条。"
              : `已选 2 条：${pickedRuns.map((item) => formatTime(item.created)).join(" → ")}`}
        </span>
        {picked.length > 0 && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => setPicked([])}
          >
            清除选择
          </button>
        )}
        <button
          type="button"
          className={`primary-button${comparing ? " is-loading" : ""}`}
          disabled={picked.length !== 2 || comparing}
          onClick={() => void openComparison()}
        >
          {`对比（${picked.length}/2）`}
        </button>
      </div>
      <RunHistoryTable
        runs={runs}
        historyRows={historyRows}
        picked={picked}
        expandedMetricRuns={expandedMetricRuns}
        running={running}
        deletingId={deletingId}
        rerunningId={rerunningId}
        setDeletingId={setDeletingId}
        setRerunningId={setRerunningId}
        setPicked={setPicked}
        onOpenBatch={onOpenBatch}
        onRerunBatch={onRerunBatch}
        onDelete={onDelete}
        onOpen={onOpen}
        onRerun={onRerun}
        remove={remove}
        toggle={toggle}
        toggleMetrics={toggleMetrics}
        editNote={(item) => {
          setNoteTarget(item);
          setNoteDraft(item.note || "");
          setNoteError("");
        }}
      />
      <HistoryNoteDialog
        noteTarget={noteTarget}
        noteDraft={noteDraft}
        noteSaving={noteSaving}
        noteError={noteError}
        setNoteDraft={setNoteDraft}
        onClose={() => setNoteTarget(null)}
        saveNote={saveNote}
      />
      {comparison && (
        <HistoryComparisonDialog
          comparison={comparison}
          onClose={() => setComparison(null)}
        />
      )}
    </div>
  );
}
