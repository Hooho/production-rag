import { useEffect, useState } from "react";
import {
  createEvalSet,
  listEvalSets,
} from "../../../../../../dao/evalRegression";
import type {
  EvalSetBrief,
  EvalSetKind,
} from "../../../../../../types/api/evalRegression";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import type { ShowToast } from "../../../../../../types/toast";
import { RegressionLatestRun } from "../RegressionLatestRun/RegressionLatestRun";

export function RegressionSetList({
  onOpen,
  onToast,
}: {
  onOpen: (id: string) => void;
  onToast: ShowToast;
}) {
  const [sets, setSets] = useState<EvalSetBrief[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listEvalSets()
      .then((data) => setSets(data.items))
      .catch((reason: Error) => onToast("error", reason.message));
  }, []);

  async function create() {
    setBusy(true);
    try {
      const created = await createEvalSet(
        name.trim(),
        description.trim() || undefined,
      );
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
        <p>
          巡检复测集里是真实用户问过的问题，按提问人的权限在线上知识库里检查：之前出过问题的提问，现在还好吗。每次补资料、调检索、改提示词之后跑一遍，看有没有改好，有没有改坏别的。
        </p>
        <p>
          题目一般在知识巡检的问题详情里点「加入巡检复测集」添加，也可以在评测集里手动添加。
        </p>
        {!creating && (
          <button
            type="button"
            className="primary-button"
            onClick={() => setCreating(true)}
          >
            新建巡检复测集
          </button>
        )}
      </div>
      {creating && (
        <div className="rg-form">
          <label className="rg-field">
            <span>名字</span>
            <input
              value={name}
              maxLength={100}
              onChange={(event) => setName(event.target.value)}
              placeholder="例如：售后问题回归"
              autoFocus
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
      {sets === null ? (
        <LoadingSkeleton label="正在加载巡检复测集">
          <SkeletonBlock className="skeleton-line" />
          <SkeletonBlock className="skeleton-line-short" />
        </LoadingSkeleton>
      ) : sets.length === 0 ? (
        <div className="rg-empty">还没有巡检复测集。</div>
      ) : (
        <ul className="rg-sets">
          {sets.map((item) => (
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
                  {(["retrieval", "generation"] as EvalSetKind[]).map(
                    (kind) => (
                      <RegressionLatestRun
                        key={kind}
                        kind={kind}
                        latest={item.latest[kind]}
                      />
                    ),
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
