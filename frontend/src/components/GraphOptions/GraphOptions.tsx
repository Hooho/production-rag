import type { GraphChoice } from "../../types/graphOptions";
import { useEffect, useState } from "react";
import { getGraphSchemas } from "../../dao/graphBuild";
import type { GraphSchemas } from "../../types/api/graphBuild";
import { getLLMSettings } from "../../dao/modelSettings";
import type { LLMProfile } from "../../types/api/modelSettings";
import { GraphMatchingDialog } from "./components/GraphMatchingDialog/GraphMatchingDialog";
import { GraphSchemaDialog } from "./components/GraphSchemaDialog/GraphSchemaDialog";

// 清单和抽取模型的选择，建图对话框和上传弹窗共用。
// 每项一行：左边名字、右边下拉框；清单内容和「如何匹配」点开用抽屉弹窗（DetailDialog）看，不占对话框的地方。
export function GraphOptions({
  value,
  onChange,
}: {
  value: GraphChoice;
  onChange: (value: GraphChoice) => void;
}) {
  const [schemas, setSchemas] = useState<GraphSchemas | null>(null);
  const [profiles, setProfiles] = useState<LLMProfile[]>([]);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState<"schema" | "matching" | null>(null);
  useEffect(() => {
    let cancelled = false;
    Promise.all([getGraphSchemas(), getLLMSettings().catch(() => null)])
      .then(([schemaList, llm]) => {
        if (cancelled) return;
        setSchemas(schemaList);
        const items = llm?.profiles ?? [];
        setProfiles(items);
        const active = items.find((item) => item.is_active) ?? null;
        onChange({
          schema_id: value.schema_id ?? schemaList.default_id,
          provider: value.provider ?? active?.provider ?? llm?.provider ?? null,
          model: value.model ?? active?.model ?? llm?.model ?? null,
        });
      })
      .catch((reason: Error) => !cancelled && setError(reason.message));
    return () => {
      cancelled = true;
    };
    // 只在打开时读一次。
  }, []);
  const schema =
    schemas?.schemas.find((item) => item.id === value.schema_id) ?? null;
  if (error) return <div className="field-error">{error}</div>;
  if (!schemas) return <p className="graph-note">正在读取清单和模型配置…</p>;
  return (
    <div className="graph-options">
      <span className="graph-options-label">清单</span>
      <div className="graph-options-control">
        <select
          value={value.schema_id ?? ""}
          onChange={(event) =>
            onChange({ ...value, schema_id: event.target.value })
          }
        >
          {schemas.schemas.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} v{item.version}
              {item.source === "default" ? "（内置）" : ""}
            </option>
          ))}
        </select>
        <div className="graph-options-links">
          <button
            type="button"
            className="link-button"
            disabled={!schema}
            onClick={() => setDrawer("schema")}
          >
            清单内容
          </button>
          <button
            type="button"
            className="link-button"
            onClick={() => setDrawer("matching")}
          >
            如何匹配
          </button>
        </div>
      </div>
      <span className="graph-options-label">抽取模型</span>
      <div className="graph-options-control">
        {profiles.length > 0 ? (
          <select
            value={value.provider ?? ""}
            onChange={(event) => {
              const profile = profiles.find(
                (item) => item.provider === event.target.value,
              );
              onChange({
                ...value,
                provider: profile?.provider ?? null,
                model: profile?.model ?? null,
              });
            }}
          >
            {profiles.map((item) => (
              <option key={item.provider} value={item.provider}>
                {item.provider} · {item.model}
                {item.is_active ? "（当前启用）" : ""}
              </option>
            ))}
          </select>
        ) : (
          <span className="graph-note">
            {value.model
              ? `${value.provider} · ${value.model}（当前启用）`
              : "还没有配置聊天模型，请先在「系统管理 → 模型配置」里配置"}
          </span>
        )}
      </div>
      {schemas.model_mode !== "openai" && (
        <p className="graph-estimate is-warn graph-options-full">
          现在是演示模式（MODEL_MODE=demo），没有大模型，不能建图。
        </p>
      )}
      {drawer === "schema" && schema && (
        <GraphSchemaDialog schema={schema} onClose={() => setDrawer(null)} />
      )}
      {drawer === "matching" && (
        <GraphMatchingDialog
          schemas={schemas}
          onClose={() => setDrawer(null)}
        />
      )}
    </div>
  );
}
