import { QuestionSetTabs } from "../../../QuestionSetTabs/QuestionSetTabs";
import { useEffect, useState } from "react";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import {
  deleteEvalSet,
  deleteEvalSetItem,
  getEvalSet,
  getEvalSetRun,
  startEvalSetRun,
  updateEvalSet,
} from "../../../../../../dao/evalRegression";
import type {
  EvalSetFull,
  EvalSetKind,
  EvalSetRunFull,
} from "../../../../../../types/api/evalRegression";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import type { ShowToast } from "../../../../../../types/toast";
import { KIND_LABELS } from "../../regressionLabels";
import { KIND_HINTS } from "../../regressionLabels";
import { RegressionRunChip } from "../RegressionRunChip/RegressionRunChip";
import { RegressionRunResults } from "../RegressionRunResults/RegressionRunResults";
import { RegressionQuestions } from "./components/RegressionQuestions/RegressionQuestions";

export function RegressionSetDetail({
  setId,
  onBack,
  onToast,
}: {
  setId: string;
  onBack: () => void;
  onToast: ShowToast;
}) {
  const [data, setData] = useState<EvalSetFull | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<EvalSetRunFull | null>(null);
  const [starting, setStarting] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [adding, setAdding] = useState(false);
  // 正在编辑的题目编号；同一时间只编辑一道。
  const [editing, setEditing] = useState<string | null>(null);
  // 题目和运行记录分两个页签；发起运行后自动切到运行记录。
  const [tab, setTab] = useState<"items" | "runs">("items");

  async function load() {
    const value = await getEvalSet(setId);
    setData(value);
    return value;
  }

  useEffect(() => {
    setRunId(null);
    load()
      .then((value) => {
        const finished = value.runs.find((item) => item.status === "completed");
        setRunId(
          (
            value.runs.find((item) => item.status === "running") ??
            finished ??
            value.runs[0]
          )?.id ?? null,
        );
      })
      .catch((reason: Error) => onToast("error", reason.message));
  }, [setId]);

  const running = data?.runs.find((item) => item.status === "running") ?? null;
  // 有运行中的评测时每两秒刷新进度；跑完后重新读取选中的结果。
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [running?.id]);

  const selectedStatus = data?.runs.find((item) => item.id === runId)?.status;
  useEffect(() => {
    if (!runId || selectedStatus === "running") {
      setRun(null);
      return;
    }
    let cancelled = false;
    getEvalSetRun(setId, runId)
      .then((value) => {
        if (!cancelled) setRun(value);
      })
      .catch((reason: Error) => onToast("error", reason.message));
    return () => {
      cancelled = true;
    };
  }, [runId, selectedStatus]);

  async function start(kind: EvalSetKind) {
    setStarting(true);
    try {
      const created = await startEvalSetRun(setId, kind);
      await load();
      setRunId(created.id);
      setTab("runs");
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setStarting(false);
    }
  }

  async function saveName() {
    try {
      setData(
        await updateEvalSet(setId, {
          name: name.trim(),
          description: description.trim(),
        }),
      );
      setRenaming(false);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function remove() {
    try {
      await deleteEvalSet(setId);
      onToast("success", "已删除巡检复测集");
      onBack();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function removeItem(itemId: string) {
    try {
      await deleteEvalSetItem(setId, itemId);
      await load();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  if (!data)
    return (
      <div className="rg-root">
        <LoadingSkeleton label="正在加载巡检复测集">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line-short" />
        </LoadingSkeleton>
      </div>
    );
  return (
    <div className="rg-root">
      <button type="button" className="rg-back" onClick={onBack}>
        ← 全部巡检复测集
      </button>
      {renaming ? (
        <div className="rg-form">
          <label className="rg-field">
            <span>名字</span>
            <input
              value={name}
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="rg-field">
            <span>说明</span>
            <input
              value={description}
              maxLength={500}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="可选"
            />
          </label>
          <div className="rg-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setRenaming(false)}
            >
              取消
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={() => void saveName()}
              disabled={!name.trim()}
            >
              保存
            </button>
          </div>
        </div>
      ) : (
        <div className="rg-title">
          <div>
            <h3>{data.name}</h3>
            {data.description && <p>{data.description}</p>}
          </div>
          <div className="rg-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={() => {
                setName(data.name);
                setDescription(data.description ?? "");
                setRenaming(true);
              }}
            >
              修改名字
            </button>
            <ConfirmPopover
              message="删除这个巡检复测集？题目和运行记录一起删除，不能恢复。"
              confirmText="删除"
              danger
              onConfirm={remove}
            >
              <button type="button" className="secondary-button">
                删除
              </button>
            </ConfirmPopover>
          </div>
        </div>
      )}

      <div className="rg-launch">
        {(["retrieval", "generation"] as EvalSetKind[]).map((kind) => (
          <div key={kind} className="rg-launch-option">
            <button
              type="button"
              className={
                kind === "retrieval" ? "primary-button" : "secondary-button"
              }
              disabled={starting || Boolean(running) || data.items.length === 0}
              onClick={() => void start(kind)}
            >
              运行{KIND_LABELS[kind]}
            </button>
            <span>{KIND_HINTS[kind]}</span>
          </div>
        ))}
        {running && (
          <div className="rg-progress">
            正在运行{KIND_LABELS[running.kind]}：{running.summary.done ?? 0} /{" "}
            {running.summary.total ?? data.items.length}
          </div>
        )}
      </div>

      <QuestionSetTabs
        tab={tab}
        questionCount={data.items.length}
        runCount={data.runs.length}
        onChange={setTab}
      />

      {tab === "runs" && data.runs.length === 0 && (
        <p className="rg-muted">还没有运行过，点上面的「运行」按钮。</p>
      )}
      {tab === "runs" && data.runs.length > 0 && (
        <section className="rg-section">
          <div className="rg-runs" role="tablist">
            {data.runs.map((item) => (
              <RegressionRunChip
                key={item.id}
                run={item}
                selected={item.id === runId}
                onClick={() => setRunId(item.id)}
              />
            ))}
          </div>
          {run && run.id === runId && <RegressionRunResults run={run} />}
          {runId && selectedStatus === "running" && (
            <p className="rg-muted">跑完后这里显示逐题结果。</p>
          )}
        </section>
      )}

      {tab === "items" && (
        <RegressionQuestions
          data={data}
          setId={setId}
          onToast={onToast}
          adding={adding}
          editing={editing}
          setAdding={setAdding}
          setEditing={setEditing}
          load={load}
          removeItem={removeItem}
        />
      )}
    </div>
  );
}
