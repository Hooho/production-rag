import { RESULT_FIELD_HELP } from "./resultFieldDescriptions";

export function ResultFieldHelp({
  field,
  value,
}: {
  field: string;
  value?: unknown;
}) {
  // 记忆 Token 数量上限、当前历史记忆估算 Token 数的名称已经说清楚了，去掉了"含义 / 用途"；
  // 上限下方仍按实际数值说明超过后会怎样，所以没有通用说明时也要继续往下渲染。
  const help = RESULT_FIELD_HELP[field];
  return (
    <>
      {help && (
        <small className="result-help">
          含义：{help.meaning}；用途：{help.use}
        </small>
      )}
      {field === "summary_characters" && value === 0 && (
        <small className="result-help">记忆没超过上限，没有生成摘要</small>
      )}
      {/* 直接写出上限的实际数值和超过后会发生什么，不用再对照含义去理解这个数字。 */}
      {field === "memory_token_budget" && typeof value === "number" && (
        <small className="result-help">
          历史记忆超过 {value}{" "}
          Token，就要进行压缩：通过大模型把较早的对话压缩成摘要
        </small>
      )}
    </>
  );
}
