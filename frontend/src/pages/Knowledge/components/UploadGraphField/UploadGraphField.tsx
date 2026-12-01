import { GraphOptions } from "../../../../components/GraphOptions/GraphOptions";
import type { GraphChoice } from "../../../../types/graphOptions";
import type { UploadGraphOption } from "../../../../types/api/graphChunkTypes";

export function UploadGraphField({
  value,
  onChange,
  previous,
  asVersion,
}: {
  value: UploadGraphOption | null;
  onChange: (value: UploadGraphOption | null) => void;
  previous: UploadGraphOption | null;
  asVersion: boolean;
}) {
  const enabled = value
    ? value.enabled
    : Boolean(asVersion && previous?.enabled);
  const choice: GraphChoice = {
    schema_id: value?.schema_id ?? previous?.schema_id ?? null,
    provider: value?.provider ?? previous?.provider ?? null,
    model: value?.model ?? previous?.model ?? null,
  };
  return (
    <div className="upload-graph-field">
      <label className="upload-graph-toggle">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(event) =>
            onChange({ ...choice, enabled: event.target.checked })
          }
        />{" "}
        图检索：处理完自动建图（抽取实体和关系，只影响「实体关系」和「知识图谱」页面）
      </label>
      {asVersion && value === null && (
        <small className="graph-note">
          不改就沿用上一版的设置
          {previous ? `（${previous.enabled ? "开启" : "关闭"}）` : ""}
        </small>
      )}
      {enabled && (
        <GraphOptions
          value={choice}
          onChange={(next) => onChange({ ...next, enabled: true })}
        />
      )}
    </div>
  );
}
