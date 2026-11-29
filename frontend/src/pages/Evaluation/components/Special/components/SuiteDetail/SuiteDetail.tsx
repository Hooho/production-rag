import { QuestionSetTabs } from "../../../QuestionSetTabs/QuestionSetTabs";
import { errorText } from "../../../../../../components/Toast/Toast";
import { useEffect, useState } from "react";
import {
  setEvalSuiteItemEnabled,
  deleteEvalSuite,
  deleteEvalSuiteItem,
  getEvalSuite,
  updateEvalSuite,
} from "../../../../../../dao/evalSuites";
import type {
  EvalSuiteFull,
  EvalSuiteItem,
} from "../../../../../../types/api/evalSuites";
import { getEvalRun } from "../../../../../../dao/evalRuns";
import type { EvalSpecialSection } from "../../../../../../types/api/evalSuiteResults";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import type { ShowToast } from "../../../../../../types/toast";
import { SuiteRunChip } from "../SuiteRunChip/SuiteRunChip";
import { SpecialSection } from "../SpecialSection/SpecialSection";
import { SuiteQuestions } from "./components/SuiteQuestions/SuiteQuestions";

export function SuiteDetail({
  suiteId,
  onBack,
  onToast,
}: {
  suiteId: string;
  onBack: () => void;
  onToast: ShowToast;
}) {
  const [data, setData] = useState<EvalSuiteFull | null>(null);
  const [runId, setRunId] = useState<string | null>(null);
  const [section, setSection] = useState<EvalSpecialSection | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [adding, setAdding] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  // 题目和运行记录分两个页签；发起运行后自动切到运行记录。
  const [tab, setTab] = useState<"items" | "runs">("items");

  async function load() {
    const value = await getEvalSuite(suiteId);
    setData(value);
    return value;
  }

  useEffect(() => {
    setRunId(null);
    load()
      .then((value) => {
        const pick =
          value.runs.find((item) => item.status === "running") ??
          value.runs.find((item) => item.status === "completed") ??
          value.runs[0];
        setRunId(pick?.id ?? null);
      })
      .catch((reason: Error) => onToast("error", reason.message));
  }, [suiteId]);

  const running = data?.runs.find((item) => item.status === "running") ?? null;
  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      load().catch(() => undefined);
    }, 2000);
    return () => window.clearInterval(timer);
  }, [running?.id]);

  const selectedStatus = data?.runs.find((item) => item.id === runId)?.status;
  useEffect(() => {
    setSection(null);
    setRunError(null);
    if (!runId || selectedStatus === "running") return;
    let cancelled = false;
    getEvalRun(runId)
      .then((run) => {
        if (cancelled) return;
        if (run.status !== "completed")
          setRunError(run.error ?? "这次评测没有正常结束");
        const found = run.special?.find((item) => item.suite_id === suiteId);
        setSection(found ? { ...found, run_config: run.config } : null);
      })
      .catch((reason: Error) => onToast("error", reason.message));
    return () => {
      cancelled = true;
    };
  }, [runId, selectedStatus]);

  async function saveInfo() {
    try {
      setData({
        ...(await updateEvalSuite(suiteId, {
          name: name.trim(),
          description: description.trim(),
          method: data!.method,
          search_mode: data!.search_mode,
        })),
      });
      setRenaming(false);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function remove() {
    try {
      await deleteEvalSuite(suiteId);
      onToast("success", "已删除专项");
      onBack();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function toggleItem(item: EvalSuiteItem) {
    setToggling(item.id);
    try {
      const enabled = item.enabled === false;
      setData(await setEvalSuiteItemEnabled(suiteId, item.id, enabled));
      onToast("success", enabled ? "已启用题目" : "已禁用题目，后续评测将跳过");
    } catch (reason) {
      onToast("error", errorText(reason));
    } finally {
      setToggling(null);
    }
  }

  async function removeItem(itemId: string) {
    try {
      setData(await deleteEvalSuiteItem(suiteId, itemId));
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  if (!data)
    return (
      <div className="rg-root">
        <LoadingSkeleton label="正在加载专项">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line-short" />
        </LoadingSkeleton>
      </div>
    );
  // 题目类型：颜色按第一次出现的顺序取；表单里提示已有的类型，避免同一类写成两种名字。
  return (
    <div className="rg-root">
      <button type="button" className="rg-back" onClick={onBack}>
        ← 全部专项
      </button>
      {renaming ? (
        <div className="rg-form">
          <label className="rg-field">
            <span>名称</span>
            <input
              value={name}
              maxLength={64}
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
              onClick={() => void saveInfo()}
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
                setDescription(data.description);
                setRenaming(true);
              }}
            >
              修改
            </button>
            {confirmDelete ? (
              <>
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setConfirmDelete(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="rg-danger"
                  onClick={() => void remove()}
                >
                  确认删除（题目一起删除）
                </button>
              </>
            ) : (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setConfirmDelete(true)}
              >
                删除
              </button>
            )}
          </div>
        </div>
      )}

      <QuestionSetTabs
        tab={tab}
        questionCount={data.items.length}
        runCount={data.runs.length}
        onChange={setTab}
      />

      {tab === "runs" && data.runs.length === 0 && (
        <p className="rg-muted">
          还没有历史运行记录。可在发起评测中选择此题集。
        </p>
      )}
      {tab === "runs" && data.runs.length > 0 && (
        <section className="rg-section">
          <div className="rg-runs" role="tablist">
            {data.runs.map((item) => (
              <SuiteRunChip
                key={item.id}
                run={item}
                selected={item.id === runId}
                onClick={() => setRunId(item.id)}
              />
            ))}
          </div>
          {runError && <p className="rg-error">{runError}</p>}
          {section && <SpecialSection section={section} />}
          {runId && selectedStatus === "running" && (
            <p className="rg-muted">跑完后这里显示逐题结果。</p>
          )}
        </section>
      )}

      {tab === "items" && (
        <SuiteQuestions
          data={data}
          suiteId={suiteId}
          onToast={onToast}
          adding={adding}
          editing={editing}
          setAdding={setAdding}
          setEditing={setEditing}
          setData={setData}
          toggling={toggling}
          toggleItem={toggleItem}
          removeItem={removeItem}
        />
      )}
    </div>
  );
}
