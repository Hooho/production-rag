import { StackTag } from "../StackTag/StackTag";
import { keepRule } from "../../utils/keepRule";
import styles from "./MemoryUsage.module.css";

// 记忆用量：当前历史记忆估算 Token / 上限，附进度条；说明超过上限后怎么压缩、保留多少条消息。
export function MemoryUsage({ result }: { result: Record<string, unknown> }) {
  const used = Number(result.estimated_memory_tokens ?? 0);
  const budget = Number(result.memory_token_budget ?? 0);
  const keep = keepRule(result.keep_tokens, result.keep_messages);
  const percent =
    budget > 0 ? Math.min(100, Math.round((used / budget) * 100)) : 0;
  const manager = String(result.memory_managed_by ?? "SummarizationMiddleware");
  return (
    <div className="memory-usage">
      <div className={styles.line}>
        <strong>
          {used} / {budget} Token
        </strong>
        <span className={styles.track}>
          <span
            className={`${styles.fill} ${percent >= 90 ? styles.high : ""}`}
            style={{ width: `${percent}%` }}
          />
        </span>
        <span>{percent}%</span>
      </div>
      <small className="result-help">
        超过 {budget} 时，较早的对话由{" "}
        <StackTag kind="framework" variant="langchain">
          LangChain · {manager}
        </StackTag>{" "}
        压缩成摘要{keep ? `，${keep}` : ""}
      </small>
    </div>
  );
}
