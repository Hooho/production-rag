import type { LLMSettings } from "../../../../types/api/modelSettings";
import { PROVIDERS, type Provider } from "../../providers";

export function ProviderPicker({
  current,
  provider,
  disabled,
  onSelect,
}: {
  current: LLMSettings | null;
  provider: string;
  disabled: boolean;
  onSelect: (provider: Provider) => void;
}) {
  return (
    <section className="settings-section">
      <h2>选择服务商</h2>
      <div className="provider-grid">
        {PROVIDERS.map((item) => (
          <button
            type="button"
            key={item.key}
            className={
              item.key === provider ? "provider-card active" : "provider-card"
            }
            disabled={disabled}
            aria-pressed={item.key === provider}
            onClick={() => onSelect(item)}
          >
            <strong>{item.name}</strong>
            <span
              className={
                current?.profiles.find((saved) => saved.provider === item.key)
                  ?.is_active
                  ? "provider-status enabled"
                  : "provider-status"
              }
            >
              {current?.profiles.some((saved) => saved.provider === item.key)
                ? current.provider === item.key
                  ? "使用中"
                  : "已配置"
                : "未配置"}
            </span>
            <small>{item.note}</small>
            {current?.profiles.find((saved) => saved.provider === item.key) && (
              <small className="provider-model">
                {
                  current.profiles.find((saved) => saved.provider === item.key)
                    ?.model
                }
              </small>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
