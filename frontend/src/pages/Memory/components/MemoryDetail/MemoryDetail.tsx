import Table from "../../../../components/Table/Table";
import { useEffect, useState } from "react";
import { getMemorySession } from "../../../../dao/sessionMemory";
import type { MemorySessionDetail } from "../../../../types/api/sessionMemory";
import { HINTS } from "../../hints";
import { Hint } from "../Hint/Hint";
import { formatBytes, tokens } from "../../utils/memoryDisplay";
import { Usage } from "../Usage/Usage";
import { TurnList } from "../TurnList/TurnList";
import { TimelineRow } from "../TimelineRow/TimelineRow";
import { Summary } from "../Summary/Summary";

export function MemoryDetail({
  sessionId,
  onBack,
}: {
  sessionId: string;
  onBack: () => void;
}) {
  const [data, setData] = useState<MemorySessionDetail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    setData(null);
    getMemorySession(sessionId)
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, [sessionId]);
  const current = data?.current;
  const lastCompressed = data
    ? [...data.timeline].reverse().find((turn) => turn.compressed)
    : undefined;
  // 保留原文对应的轮次：最近几轮进入了回答模型的问答。
  // 早期格式的记录（entered 为 null）无法判断，按进入过记忆算。
  const entered = data
    ? data.timeline.filter((turn) => turn.entered !== false)
    : [];
  const keptRounds = current
    ? entered.slice(Math.max(0, entered.length - current.turns.length))
    : [];
  return (
    <div className="mem-page">
      <button type="button" className="mem-back" onClick={onBack}>
        ← 全部会话
      </button>
      {error && <div className="field-error">{error}</div>}
      {!data && !error && (
        <Table loading columnCount={5} className="mem-table mem-timeline" />
      )}
      {data && current && (
        <>
          <header className="mem-detail-head">
            <h1>{data.title || "未命名对话"}</h1>
            <p className="mem-subtitle">
              {data.timeline.length} 轮问答
              {data.last_order && (
                <>
                  {" "}
                  · 最近订单 <code>{data.last_order}</code>
                  （订单追问时自动带上）
                </>
              )}
            </p>
          </header>

          <section className="mem-card">
            <h2>当前记忆：模型下一轮会记得什么</h2>
            <Usage
              used={current.estimated_tokens}
              limit={data.trigger_tokens}
            />
            {current.message_count === 0 ? (
              <div className="mem-empty">
                这个会话还没有进入过回答模型（订单查询、数据查询、问候和没检索到资料的问题不会写进对话记忆），所以没有记忆。
              </div>
            ) : (
              <>
                <div className="mem-block">
                  <h3>
                    摘要 <Hint text={HINTS.summary} />{" "}
                    <small>
                      {current.summary
                        ? `${lastCompressed ? `第 ${lastCompressed.index} 轮时生成` : "已生成"}${current.summary_tokens ? ` · ${tokens(current.summary_tokens)} Token` : ""}`
                        : "还没有触发压缩，所以没有摘要"}
                    </small>
                  </h3>
                  {current.summary && <Summary text={current.summary} />}
                </div>
                <div className="mem-block">
                  <h3>
                    最近原文{" "}
                    <small>
                      {keptRounds.length
                        ? `第 ${keptRounds[0].index}–${keptRounds[keptRounds.length - 1].index} 轮`
                        : ""}{" "}
                      · 压缩时保留最近不超过 {tokens(data.keep_tokens)} Token
                      的整轮问答
                    </small>
                  </h3>
                  <p className="mem-note">
                    追问几乎都针对最近几轮，需要原话里的细节（数字、引用、原本的说法），摘要会丢掉这些，所以最近的几轮不压缩、原样保留。按整轮问答保留，不会只留下回答而丢了问题。
                  </p>
                  <TurnList
                    turns={current.turns}
                    rounds={keptRounds.map((turn) => turn.index)}
                  />
                </div>
              </>
            )}
          </section>

          <section className="mem-card">
            <h2>记忆时间线</h2>
            <p className="mem-note">
              每一轮的问题、检索前被补成了什么、回答前记忆有多大。点「压缩」或「追加」展开，看这一轮回答时模型拿到的记忆：摘要和保留的原文；压缩的那一轮还能看到被压掉了哪些原文。
            </p>
            <Table
              containerProps={{ className: "mem-table-wrap" }}
              className="mem-table mem-timeline"
            >
              <thead>
                <tr>
                  <th className="num">轮次</th>
                  <th>问题</th>
                  <th>
                    改写成 <Hint text={HINTS.rewritten} />
                  </th>
                  <th className="num">回答前记忆</th>
                  <th>记忆变化</th>
                </tr>
              </thead>
              <tbody>
                {data.timeline.map((turn) => (
                  <TimelineRow key={turn.run_id} turn={turn} />
                ))}
              </tbody>
            </Table>
          </section>

          <details className="mem-card mem-storage">
            <summary>存储信息</summary>
            <dl>
              <div>
                <dt>
                  快照 <Hint text={HINTS.snapshots} />
                </dt>
                <dd>
                  {data.storage.snapshots ?? "—"} 个
                  {data.timeline.length && data.storage.snapshots
                    ? `（平均每轮约 ${(data.storage.snapshots / Math.max(1, entered.length)).toFixed(1)} 个）`
                    : ""}
                </dd>
              </div>
              <div>
                <dt>
                  占用 <Hint text={HINTS.bytes} />
                </dt>
                <dd>
                  {data.storage.backend === "postgres"
                    ? formatBytes(data.storage.bytes)
                    : "进程内存储，不统计占用"}
                </dd>
              </div>
              <div>
                <dt>存储位置</dt>
                <dd>
                  {data.storage.backend === "postgres"
                    ? "PostgreSQL（LangGraph Checkpointer）"
                    : "进程内存（重启后清空）"}
                </dd>
              </div>
            </dl>
          </details>
        </>
      )}
    </div>
  );
}
