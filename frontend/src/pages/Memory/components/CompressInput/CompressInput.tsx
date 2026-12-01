import type { MemoryTimelineTurn } from "../../../../types/api/sessionMemory";
import { TurnList } from "../TurnList/TurnList";
import { ClampText } from "../ClampText/ClampText";

export function CompressInput({ turn }: { turn: MemoryTimelineTurn }) {
  const dropped = turn.compressed_turns;
  const rounds =
    dropped
      ?.map((item) => item.round)
      .filter((value): value is number => typeof value === "number") ?? [];
  const droppedLabel = rounds.length
    ? `第 ${rounds.join("、")} 轮`
    : dropped?.length
      ? `${dropped.length} 轮`
      : "";
  const previous = turn.previous_summary;
  return (
    <details className="mem-dropped">
      <summary>
        本次送去压缩的内容：{previous ? "旧摘要 + " : ""}新压掉的原文
        {droppedLabel && `（${droppedLabel}）`}
      </summary>
      <p className="mem-note">
        压缩时，大模型拿到的是「旧摘要 +
        这次要压掉的原文」，把它们一起总结成一段新摘要（上面的「摘要」）。所以新摘要里除了这几轮，还有更早对话的要点。
      </p>
      <div className="mem-compare">
        <div>
          <h5>旧摘要</h5>
          {previous === undefined || previous === null ? (
            <div className="mem-empty">上一轮的记录里没有保存摘要。</div>
          ) : previous ? (
            <ClampText label="摘" text={previous} />
          ) : (
            <div className="mem-empty">这是第一次压缩，没有旧摘要。</div>
          )}
        </div>
        <div>
          <h5>新压掉的原文{droppedLabel && <small>{droppedLabel}</small>}</h5>
          {dropped?.length ? (
            <TurnList
              turns={dropped}
              rounds={dropped.map((item) => item.round ?? 0)}
            />
          ) : (
            <div className="mem-empty">
              更早的记录里没有保存当时的记忆，看不到被压掉的原文。
            </div>
          )}
        </div>
      </div>
    </details>
  );
}
