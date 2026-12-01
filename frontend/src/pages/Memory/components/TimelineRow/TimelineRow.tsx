import { useState, type ReactNode } from "react";
import { Tag } from "../../../../components/Tag/Tag";
import type { Tone } from "../../../../types/tags";
import type { MemoryTimelineTurn } from "../../../../types/api/sessionMemory";
import { tokens } from "../../utils/memoryDisplay";
import { TurnMemory } from "../TurnMemory/TurnMemory";

export function TimelineRow({ turn }: { turn: MemoryTimelineTurn }) {
  const [open, setOpen] = useState(false);
  let change: ReactNode;
  const toggle = (label: string, tone: Tone) => (
    <Tag plain tone={tone} onClick={() => setOpen(!open)} expanded={open}>
      {label} {open ? "▴" : "▾"}
    </Tag>
  );
  if (turn.entered === null)
    change = (
      <Tag
        plain
        outline
        className="is-dashed"
        title="这一轮的记录里没有保存记忆信息（早期格式），无法判断有没有写入记忆、有没有压缩"
      >
        未记录
      </Tag>
    );
  else if (!turn.entered)
    change = (
      <>
        <Tag plain outline className="is-dashed">
          未写入记忆
        </Tag>
        {turn.skip_reason && (
          <small className="mem-skip">
            {turn.skip_reason}，这一轮不写进对话记忆
          </small>
        )}
      </>
    );
  else if (turn.compressed) change = toggle("压缩", "info");
  else change = toggle("追加", "neutral");
  return (
    <>
      <tr className={open ? "is-open" : ""}>
        <td className="num">{turn.index}</td>
        <td>{turn.question}</td>
        <td
          className={
            turn.rewritten && turn.rewritten !== turn.question
              ? "mem-rewritten"
              : "mem-same"
          }
        >
          {turn.rewritten
            ? turn.rewritten === turn.question
              ? "（不用改写）"
              : turn.rewritten
            : "—"}
        </td>
        <td className="num">
          {turn.entered === null ? (
            <span className="mem-same">未记录</span>
          ) : turn.memory_tokens !== null &&
            turn.memory_tokens !== undefined ? (
            `${tokens(turn.memory_tokens)} Token`
          ) : (
            "—"
          )}
        </td>
        <td>{change}</td>
      </tr>
      {open && (
        <tr className="mem-compare-row">
          <td colSpan={5}>
            <TurnMemory turn={turn} />
          </td>
        </tr>
      )}
    </>
  );
}

// 这一轮回答时模型拿到的对话记忆：摘要 + 保留的原文（压缩之后的状态），压缩的那一轮另外列出被压掉的原文。
