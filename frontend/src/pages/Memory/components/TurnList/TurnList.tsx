import type { MemoryTurnText } from "../../../../types/api/sessionMemory";
import { ClampText } from "../ClampText/ClampText";

export function TurnList({
  turns,
  rounds,
}: {
  turns: MemoryTurnText[];
  rounds?: number[];
}) {
  if (turns.length === 0)
    return <div className="mem-empty">没有保留的原文。</div>;
  return (
    <ol className="mem-turns">
      {turns.map((turn, index) => (
        <li key={index}>
          {rounds?.[index] ? (
            <span className="mem-round">第 {rounds[index]} 轮</span>
          ) : null}
          <div>
            <span className="mem-role">问</span>
            {turn.question}
          </div>
          <ClampText label="答" text={turn.answer} />
        </li>
      ))}
    </ol>
  );
}
