import type { LLMProfile } from "../../../../types/api/modelSettings";

export function ProviderSummary({
  selectedProfile,
  providerName,
  isAdmin,
  busy,
  onEdit,
  onActivate,
}: {
  selectedProfile: LLMProfile;
  providerName: string;
  isAdmin: boolean;
  busy: "" | "test" | "save" | "save-only" | "activate";
  onEdit: () => void;
  onActivate: () => void;
}) {
  return (
    <section className="settings-section provider-summary">
      <div className="provider-summary-heading">
        <h2>
          {providerName} · {selectedProfile.is_active ? "当前启用" : "已配置"}
        </h2>
        {selectedProfile.has_changes && (
          <span className="provider-status">有未启用的更改</span>
        )}
      </div>
      <dl>
        <div>
          <dt>模型名称</dt>
          <dd>{selectedProfile.model}</dd>
        </div>
        <div>
          <dt>服务地址</dt>
          <dd>{selectedProfile.base_url}</dd>
        </div>
        <div>
          <dt>API Key</dt>
          <dd>{selectedProfile.api_key_masked || "无需密钥"}</dd>
        </div>
      </dl>
      {isAdmin && (
        <div className="settings-actions">
          <button
            type="button"
            className="secondary-button"
            disabled={busy !== ""}
            onClick={onEdit}
          >
            编辑配置
          </button>
          {(!selectedProfile.is_active || selectedProfile.has_changes) && (
            <button
              type="button"
              className="primary-button"
              disabled={busy !== ""}
              onClick={onActivate}
            >
              {busy === "activate" ? "启用中…" : "重新启用"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
