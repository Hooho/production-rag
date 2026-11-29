import { useEffect, useState } from "react";
import {
  clearLongMemory,
  deleteLongMemory,
  getLongMemory,
  setLongMemoryEnabled,
} from "../../../../dao/longMemory";
import type { LongMemoryView } from "../../../../types/api/longMemory";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { Hint } from "../Hint/Hint";
import { MemoryTabs } from "../MemoryTabs/MemoryTabs";
import { LongMemoryRow } from "../LongMemoryRow/LongMemoryRow";
import { isPending } from "../../utils/longMemoryStatus";
import { LongMemoryLogs } from "../LongMemoryLogs/LongMemoryLogs";

const LONG_HINT =
  "每轮回答之后，系统在后台判断这一轮里有没有值得长期记住的、关于你本人的信息：回答偏好（详略、格式）、身份和职责（部门、负责的区域）、长期关注的主题。不记知识库里的内容，也不记手机号、证件号这类敏感信息。";

// 长期记忆：跨会话记住的用户偏好、身份和长期关注的主题。可以逐条删除、清空，也可以关闭（关闭后既不读也不记）。
export function LongMemory({
  onNavigate,
}: {
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<LongMemoryView | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [tab, setTab] = useState<"saved" | "logs">("saved");
  useEffect(() => {
    getLongMemory()
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, []);
  // 有正在后台提取的记录时，每 3 秒刷新一次，提取完成后自动显示结果。
  const waiting = data?.logs.some(isPending) ?? false;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => {
      getLongMemory()
        .then(setData)
        .catch(() => undefined);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [waiting]);
  const run = async (action: () => Promise<LongMemoryView>) => {
    setBusy(true);
    setError("");
    try {
      setData(await action());
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const groups = data
    ? Object.entries(data.categories).map(([key, label]) => ({
        key,
        label,
        items: data.items.filter((item) => item.category === key),
      }))
    : [];
  return (
    <div className="mem-page">
      <header className="topbar mem-topbar">
        <div>
          <h1>记忆</h1>
          <MemoryTabs active="long" onNavigate={onNavigate} />
          <p className="mem-subtitle">
            跨会话记住的关于你本人的信息。新开一个会话，回答时也会参考它们：按你的偏好组织回答，理解「我负责的区域」这类说法。它们只用来调整回答方式，不会当成事实来源。只有你自己能看到。{" "}
            <Hint text={LONG_HINT} />
          </p>
        </div>
      </header>
      {error && <div className="field-error">{error}</div>}
      {!data && !error && (
        <LoadingSkeleton label="正在加载长期记忆">
          <SkeletonBlock className="mem-skeleton" />
        </LoadingSkeleton>
      )}
      {data && (
        <>
          <section className="mem-card long-switch">
            <label className="long-toggle">
              <input
                type="checkbox"
                checked={data.enabled}
                disabled={busy}
                onChange={(event) =>
                  void run(() => setLongMemoryEnabled(event.target.checked))
                }
              />
              <span className="long-toggle-track" aria-hidden="true">
                <span />
              </span>
              <span>
                <strong>
                  {data.enabled ? "已开启长期记忆" : "已关闭长期记忆"}
                </strong>
                <small>
                  {data.enabled
                    ? `每轮回答后自动整理，最多记 ${data.max_items} 条。`
                    : "关闭后不再记新的内容，已有的记忆也不会发给模型；可以随时重新打开。"}
                </small>
              </span>
            </label>
            {!data.global_enabled && (
              <p className="long-notice">
                管理员在「系统管理 › RAG
                配置」里关闭了长期记忆，目前所有用户都不会记录和使用长期记忆。
              </p>
            )}
          </section>
          <section className="mem-card">
            <div className="long-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === "saved"}
                className={tab === "saved" ? "is-active" : ""}
                onClick={() => setTab("saved")}
              >
                保存的记忆{" "}
                <small>
                  {data.items.length} / {data.max_items}
                </small>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "logs"}
                className={tab === "logs" ? "is-active" : ""}
                onClick={() => setTab("logs")}
              >
                提取记录 <small>{data.logs.length}</small>
              </button>
            </div>
            {tab === "saved" ? (
              <>
                <div className="long-head">
                  <p className="long-tab-note">
                    回答时会作为「用户画像」发给模型的内容，按类别分组。
                  </p>
                  {data.items.length > 0 &&
                    (confirmClear ? (
                      <span className="long-actions">
                        <button
                          type="button"
                          className="danger-text"
                          disabled={busy}
                          onClick={() => {
                            setConfirmClear(false);
                            void run(clearLongMemory);
                          }}
                        >
                          确认清空
                        </button>
                        <button
                          type="button"
                          className="link-text"
                          onClick={() => setConfirmClear(false)}
                        >
                          取消
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="link-text"
                        onClick={() => setConfirmClear(true)}
                      >
                        清空全部
                      </button>
                    ))}
                </div>
                {data.items.length === 0 ? (
                  <div className="mem-empty">
                    还没有长期记忆。聊天时说出你的偏好或身份，比如「以后回答先给结论」「我负责华东区售后」，之后在这里就能看到。
                  </div>
                ) : (
                  groups
                    .filter((group) => group.items.length > 0)
                    .map((group) => (
                      <div className="long-group" key={group.key}>
                        <h3>{group.label}</h3>
                        <ul>
                          {group.items.map((item) => (
                            <LongMemoryRow
                              key={item.id}
                              item={item}
                              busy={busy}
                              onNavigate={onNavigate}
                              onDelete={() =>
                                void run(() => deleteLongMemory(item.id))
                              }
                            />
                          ))}
                        </ul>
                      </div>
                    ))
                )}
              </>
            ) : (
              <LongMemoryLogs
                logs={data.logs}
                limit={data.log_limit}
                onNavigate={onNavigate}
              />
            )}
          </section>
        </>
      )}
    </div>
  );
}
