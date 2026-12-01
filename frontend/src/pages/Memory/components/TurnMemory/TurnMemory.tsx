import type { MemoryTimelineTurn } from "../../../../types/api/sessionMemory";
import { TurnList } from "../TurnList/TurnList";
import { CompressInput } from "../CompressInput/CompressInput";
import { Summary } from "../Summary/Summary";

export function TurnMemory({ turn }: { turn: MemoryTimelineTurn }) {
  const kept = turn.kept_turns;
  const summaryNote = !turn.summary
    ? ""
    : turn.compressed
      ? "本轮新生成：旧摘要 + 新压掉的原文一起总结而成"
      : "沿用之前的摘要";
  return (
    <div className="mem-turn-memory">
      <h4>
        第 {turn.index} 轮回答时，模型拿到的记忆
        {turn.compressed ? "（压缩之后）" : ""}
      </h4>
      <div className="mem-compare">
        <div>
          <h5>摘要{summaryNote && <small>{summaryNote}</small>}</h5>
          {turn.summary ? (
            <Summary text={turn.summary} />
          ) : (
            <div className="mem-empty">还没有压缩过，没有摘要。</div>
          )}
        </div>
        <div>
          <h5>
            保留的原文
            {kept && kept.length > 0 && <small>{kept.length} 轮</small>}
          </h5>
          {kept === null ? (
            <div className="mem-empty">
              这一轮的记录里没有保存发给模型的原文。
            </div>
          ) : kept.length === 0 ? (
            <div className="mem-empty">
              没有之前的问答原文
              {turn.summary ? "，之前的对话都在摘要里" : "，这是会话的第一轮"}。
            </div>
          ) : (
            <TurnList turns={kept} rounds={turn.kept_rounds} />
          )}
        </div>
      </div>
      {turn.compressed && <CompressInput turn={turn} />}
    </div>
  );
}

// 这一轮压缩时送给大模型总结的内容：旧摘要 + 新压掉的原文，总结成上面的新摘要。
// 不只是这几轮原文：旧摘要也一起送去重写，所以新摘要里还有更早的内容。
