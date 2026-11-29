import type { AgentRound } from "../../../../types/api/agent";
import { evidenceIds } from "../../utils/agentToolEvidenceIds";
import { REASON_LABELS, STOP_LABELS } from "../../utils/agentTraceLabels";

export function nextDecision(
  round: AgentRound,
  next: AgentRound | undefined,
  stopReason: string | undefined,
) {
  const results = round.tool_results ?? [];
  const check = round.citation_check;
  const reasons: string[] = [];
  if (round.error)
    return {
      go: false,
      title: "模型调用失败，循环结束",
      reasons: [
        `模型调用失败：${round.error}`,
        "已经跑完的轮次会保存下来，这次问答返回失败",
      ],
    };
  if (results.length > 0) {
    // 这一轮只是查资料：查到的东西够不够回答，要等下一轮模型读了工具结果才知道，所以这里不说“资料不足”。
    const found = results.reduce(
      (sum, result) => sum + evidenceIds(result).length,
      0,
    );
    reasons.push(
      `模型这一轮调用了 ${results.length} 个工具查资料（finish_reason: tool_calls）`,
    );
    reasons.push(
      found
        ? `共返回 ${found} 条资料，下一轮交给模型读取，由它判断能不能回答、要不要再查`
        : "没有查到资料，下一轮交给模型决定换个问法再查，还是直接回答",
    );
    const lefts = results
      .map((result) => result.budget_left)
      .filter((value): value is number => typeof value === "number");
    const left = lefts.length ? Math.min(...lefts) : undefined;
    if (next?.kind === "forced") {
      const outOfBudget = left === 0;
      reasons.push(
        outOfBudget
          ? "工具调用次数已经用完（剩余 0 次），下一轮不带工具，程序要求模型直接回答"
          : "处理时间到了上限，下一轮不带工具，程序要求模型直接回答",
      );
      return {
        go: true,
        title: outOfBudget
          ? "工具次数用完，下一轮强制回答"
          : "处理超时，下一轮强制回答",
        reasons,
      };
    }
    if (next) {
      reasons.push(
        `剩余预算 ${left ?? "—"} 次，处理时间没到上限，下一轮继续提供工具信息给模型调用`,
      );
      return {
        go: true,
        title: found
          ? "已查到资料，下一轮交给模型读取并判断能否回答"
          : "没查到资料，下一轮交给模型决定下一步",
        reasons,
      };
    }
    if (!stopReason)
      return { go: true, title: "已调用工具，等待下一轮（进行中）", reasons };
    reasons.push(STOP_LABELS[stopReason] ?? stopReason);
    return { go: false, title: "调用了工具，但循环结束", reasons };
  }
  reasons.push(
    `模型这一轮没有调用工具，直接给出了回答（finish_reason: ${round.finish_reason ?? "—"}）`,
  );
  if (check && !check.passed) {
    const reason = REASON_LABELS[String(check.reason)] ?? String(check.reason);
    if (round.citation_fix_prompt) {
      if (check.allowed.length) {
        reasons.push(
          `引用检查没通过：${reason}。程序追加修改提示，下一轮让模型重写，不带工具，不占工具预算`,
        );
        return { go: true, title: "引用检查没通过，下一轮重写回答", reasons };
      }
      reasons.push(
        "引用检查没通过：这次还没查过资料，编号来自历史消息。程序追加提示，下一轮让模型先调用工具查询",
      );
      return {
        go: true,
        title: "没查资料就引用了编号，下一轮先查资料",
        reasons,
      };
    }
    reasons.push(
      `引用检查仍没通过：${reason}。已经重写过一次，不再重写，回答替换成拒答文字（模型原话保存在记录里）`,
    );
    return {
      go: false,
      title: "引用检查仍没通过，替换成拒答，循环结束",
      reasons,
    };
  }
  reasons.push(
    check ? "引用检查通过" : "这次没有查过资料（资料池为空），不做引用检查",
  );
  if (round.kind === "forced") {
    reasons.push(
      "这是强制回答轮（工具预算用完或超时），模型的回答就是最终答案",
    );
    return { go: false, title: "强制回答完成，循环结束", reasons };
  }
  if (round.kind === "citation_retry") {
    reasons.push("这是引用重写轮，重写后的回答就是最终答案");
    return { go: false, title: "重写后引用检查通过，循环结束", reasons };
  }
  reasons.push(
    check
      ? "没有再调用工具，说明模型认为资料已经够了"
      : "模型判断这个问题不需要查资料",
  );
  return {
    go: false,
    title: check
      ? "资料已够，模型没有调用工具，循环结束"
      : "模型没有调用工具，直接回答，循环结束",
    reasons,
  };
}
