import { KIND_TEXT } from "../AgentRequestInput/agentTraceMessages";
import { kindHue } from "../AgentRequestInput/agentTraceMessages";
import type { ReactNode } from "react";
import type { CSSProperties } from "react";
import type { GroupKind } from "../AgentRequestInput/agentTraceMessages";
import { Tag } from "../../../../components/Tag/Tag";
import { AgentTraceContent } from "../AgentTraceContent/AgentTraceContent";

export function AgentInputRow({
  no,
  kind,
  label,
  note,
  size,
  id,
  children,
  hue,
}: {
  no: string;
  kind: GroupKind;
  label: ReactNode;
  note?: ReactNode;
  size: string;
  id?: string;
  children: ReactNode;
  hue?: number;
}) {
  const head = (
    <>
      <span className="agent-input-no">{no}</span>
      <Tag size="sm" hue={kindHue(kind)} className="agent-kind">
        {KIND_TEXT[kind]}
      </Tag>
      <strong>{label}</strong>
      {note && <span className="agent-input-note">{note}</span>}
      <small>{size}</small>
    </>
  );
  // hue：工具返回的消息按工具颜色着色（和 ③④ 里同一个工具的卡片一致）。
  return (
    <AgentTraceContent
      className={`agent-input-row ${hue !== undefined ? "tool-tinted-row" : ""}`}
      id={id}
      title={`${no} · ${typeof label === "string" ? label : KIND_TEXT[kind]}`}
      style={
        hue !== undefined ? ({ "--tool-h": hue } as CSSProperties) : undefined
      }
      label={head}
    >
      {children}
    </AgentTraceContent>
  );
}
