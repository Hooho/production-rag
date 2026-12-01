export function AgentFieldLabel({
  name,
  note,
}: {
  name: string;
  note: string;
}) {
  return (
    <div className="agent-msg-field">
      <span className="agent-field-tag">AI 响应字段</span>
      <b>{name}</b>
      <span>· {note}</span>
    </div>
  );
}
