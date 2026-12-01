import { Tag } from "../../../../components/Tag/Tag";
import { TOOL_LABELS, toolHue } from "../../utils/agentTraceLabels";

export function AgentToolTag({ name }: { name: string }) {
  return (
    <Tag size="sm" mono hue={toolHue(name)} title={TOOL_LABELS[name]}>
      {name}
    </Tag>
  );
}
