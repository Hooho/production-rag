import type { LongMemoryLog } from "../../../../types/api/longMemory";
import { LongMemoryLogRow } from "../LongMemoryLogRow/LongMemoryLogRow";

// 提取记录：每轮回答之后后台提取的过程和结果。多数问答里没有值得记的个人信息，「没有新内容」是正常结果。
export function LongMemoryLogs({
  logs,
  limit,
  onNavigate,
}: {
  logs: LongMemoryLog[];
  limit: number;
  onNavigate: (path: string) => void;
}) {
  return (
    <>
      <p className="long-tab-note">
        每轮回答之后，系统在后台让大模型读这一轮问答和已有记忆，决定要新增、修改还是删除。这里是每次提取的记录，只保留最近{" "}
        {limit} 条；关闭长期记忆期间不提取，也没有记录。
      </p>
      {logs.length === 0 ? (
        <div className="mem-empty">
          还没有提取记录。开启长期记忆后，问答一次就会出现在这里。
        </div>
      ) : (
        <ul className="long-logs">
          {logs.map((log) => (
            <LongMemoryLogRow
              key={`${log.run_id}-${log.created}`}
              log={log}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      )}
    </>
  );
}
