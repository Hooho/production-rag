import { Fragment } from "react";
import { messageNames } from "../AgentRequestInput/agentTraceMessages";
import type { ReactNode } from "react";
import type { AgentRound } from "../../../../types/api/agent";
import type { Placed } from "../AgentRequestInput/agentTraceMessages";
import { AgentEvidenceId } from "../AgentEvidenceId/AgentEvidenceId";
import { AgentRoundOverview } from "../AgentRoundOverview/AgentRoundOverview";
import { AgentRoundView } from "../AgentRoundView/AgentRoundView";

// 全部轮次：概览表 + 逐轮展开。每条消息只在第一次出现的那一轮完整显示，之后的轮次列成“同第几轮的 xx”，点击跳转。
export function AgentRounds({
  rounds,
  anchor,
  stopReason,
}: {
  rounds: AgentRound[];
  anchor: string;
  stopReason?: string;
}) {
  let placed: Placed[] = [];
  const views: ReactNode[] = [];
  rounds.forEach((round, position) => {
    views.push(
      <AgentRoundView
        key={round.round}
        round={round}
        before={placed}
        anchor={anchor}
        next={rounds[position + 1]}
        stopReason={stopReason}
      />,
    );
    const { names, groups } = messageNames(round.new_messages, round.round);
    placed = placed.concat(
      round.new_messages.map((message, index) => ({
        message,
        round: round.round,
        index: placed.length + index,
        name: names[index],
        group: groups[index].label || names[index],
        kind: groups[index].kind,
      })),
    );
  });
  return (
    <div className="agent-rounds">
      <div className="agent-legend">
        <span>
          <i className="dot in" />① 收到 模型收到的输入
        </span>
        <span>
          <i className="dot out" />② 输出 模型返回的内容
        </span>
        <span>
          <i className="dot prog" />③ 内置程序处理
        </span>
        <span>
          <i className="dot ret" />④ 工具返回结果
        </span>
        <span>
          <i className="dot next" />
          本轮执行结果 是否开启下一轮
        </span>
        <span>
          资料编号：
          <AgentEvidenceId id="S1" /> 知识库 <AgentEvidenceId id="O1" /> 订单{" "}
          <AgentEvidenceId id="D1" /> 业务数据，带 + 表示本轮新增
        </span>
      </div>
      {rounds.length > 0 && <AgentRoundOverview rounds={rounds} />}
      {views.map((view, index) => (
        <Fragment key={index}>{view}</Fragment>
      ))}
    </div>
  );
}
