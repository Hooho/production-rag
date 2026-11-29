import Table from "../../../../components/Table/Table";
import { useEffect, useState } from "react";
import { listMemorySessions } from "../../../../dao/sessionMemory";
import type { MemorySessionList } from "../../../../types/api/sessionMemory";
import { HINTS } from "../../hints";
import { Hint } from "../Hint/Hint";
import { formatTime, formatBytes, tokens } from "../../utils/memoryDisplay";
import { MemoryTabs } from "../MemoryTabs/MemoryTabs";
import { Usage } from "../Usage/Usage";

export function MemoryList({
  onOpen,
  onNavigate,
}: {
  onOpen: (sessionId: string) => void;
  onNavigate: (path: string) => void;
}) {
  const [data, setData] = useState<MemorySessionList | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    listMemorySessions()
      .then(setData)
      .catch((reason: Error) => setError(reason.message));
  }, []);
  return (
    <div className="mem-page">
      <header className="topbar mem-topbar">
        <div>
          <h1>记忆</h1>
          <MemoryTabs active="session" onNavigate={onNavigate} />
          <p className="mem-subtitle">
            你的每个会话里，系统记住了什么：较早的对话压成的摘要，加上最近几轮原文。只有你自己能看到。
            {data &&
              ` 当前设置：超过 ${tokens(data.trigger_tokens)} Token 压缩，压缩后保留最近不超过 ${tokens(data.keep_tokens)} Token 的原文。`}
          </p>
        </div>
      </header>
      {error && <div className="field-error">{error}</div>}
      {!data && !error && (
        <Table loading columnCount={7} className="mem-table" />
      )}
      {data &&
        (data.items.length === 0 ? (
          <div className="mem-empty">
            还没有对话。到「知识问答」里聊几句，这里就会出现。
          </div>
        ) : (
          <Table
            containerProps={{ className: "mem-table-wrap" }}
            className="mem-table"
          >
            <thead>
              <tr>
                <th>会话</th>
                <th className="num">轮数</th>
                <th className="num">
                  压缩 <Hint text={HINTS.compressions} />
                </th>
                <th>
                  当前记忆 <Hint text={HINTS.memory} />
                </th>
                <th className="num">
                  快照 <Hint text={HINTS.snapshots} />
                </th>
                <th className="num">
                  占用 <Hint text={HINTS.bytes} />
                </th>
                <th>最后活动</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr
                  key={item.session_id}
                  onClick={() => onOpen(item.session_id)}
                  tabIndex={0}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") onOpen(item.session_id);
                  }}
                >
                  <td className="mem-title-cell">
                    <strong>{item.title || "未命名对话"}</strong>
                  </td>
                  <td className="num">{item.turns}</td>
                  <td className="num">
                    {item.compressions ? `${item.compressions} 次` : "未压缩"}
                  </td>
                  <td>
                    <Usage
                      used={item.memory_tokens}
                      limit={data.trigger_tokens}
                      compact
                    />
                  </td>
                  <td className="num">{item.snapshots ?? "—"}</td>
                  <td className="num">{formatBytes(item.bytes)}</td>
                  <td>{formatTime(item.last_active)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        ))}
    </div>
  );
}
