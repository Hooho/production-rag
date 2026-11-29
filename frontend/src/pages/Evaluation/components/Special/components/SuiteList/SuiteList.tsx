import { useEffect, useState } from "react";
import {
  createEvalSuite,
  listEvalSuites,
} from "../../../../../../dao/evalSuites";
import type { EvalSuiteBrief } from "../../../../../../types/api/evalSuites";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import type { ShowToast } from "../../../../../../types/toast";
import { formatTime } from "../../specialLabels";

export function SuiteList({
  onOpen,
  onToast,
}: {
  onOpen: (id: string) => void;
  onToast: ShowToast;
}) {
  const [suites, setSuites] = useState<EvalSuiteBrief[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listEvalSuites()
      .then((data) => setSuites(data.items))
      .catch((reason: Error) => onToast("error", reason.message));
  }, []);

  async function create() {
    setBusy(true);
    try {
      const created = await createEvalSuite({
        name: name.trim(),
        description: description.trim() || undefined,
        method: "retrieval",
        search_mode: "hybrid",
      });
      onOpen(created.id);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rg-root">
      <div className="rg-intro">
        <p>管理自建题集；运行时在统一评测中选择题集和配置。</p>
        {!creating && (
          <button
            type="button"
            className="primary-button"
            onClick={() => setCreating(true)}
          >
            新建题集
          </button>
        )}
      </div>
      {creating && (
        <div className="rg-form">
          <label className="rg-field">
            <span>名称</span>
            <input
              value={name}
              maxLength={64}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：截断、多轮对话、表格内容"
              autoFocus
            />
          </label>
          <label className="rg-field">
            <span>说明</span>
            <input
              value={description}
              maxLength={500}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="这个专项检查什么方向（可选）"
            />
          </label>
          <div className="rg-buttons">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setCreating(false)}
              disabled={busy}
            >
              取消
            </button>
            <button
              type="button"
              className="primary-button"
              onClick={() => void create()}
              disabled={busy || !name.trim()}
            >
              创建
            </button>
          </div>
        </div>
      )}
      {suites === null ? (
        <LoadingSkeleton label="正在加载专项评测集">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line-short" />
        </LoadingSkeleton>
      ) : suites.length === 0 ? (
        <div className="rg-empty">还没有专项。</div>
      ) : (
        <ul className="rg-sets">
          {suites.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                className="rg-set"
                onClick={() => onOpen(item.id)}
              >
                <span className="rg-set-name">{item.name}</span>
                {item.description && (
                  <span className="rg-set-description">{item.description}</span>
                )}
                <span className="rg-set-meta">
                  <span>{item.item_count} 题</span>
                  {item.latest?.summary ? (
                    <span>
                      最近一次：
                      <strong
                        className={
                          item.latest.summary.passed ===
                          item.latest.summary.count
                            ? "is-pass"
                            : "is-fail"
                        }
                      >
                        {item.latest.summary.passed} /{" "}
                        {item.latest.summary.count} 通过
                      </strong>
                      （{formatTime(item.latest.finished)}）
                    </span>
                  ) : (
                    <span className="rg-muted">还没跑过</span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
