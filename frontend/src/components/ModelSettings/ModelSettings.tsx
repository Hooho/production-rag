import type { ShowToast } from "../../types/toast";
import { CurrentModel } from "./components/CurrentModel/CurrentModel";
import { ModelForm } from "./components/ModelForm/ModelForm";
import { ModelLoading } from "./components/ModelLoading/ModelLoading";
import { ProviderPicker } from "./components/ProviderPicker/ProviderPicker";
import { ProviderSummary } from "./components/ProviderSummary/ProviderSummary";
import { useModelSettings } from "./hooks/useModelSettings";

// 模型配置 Tab：选择厂商快速填充配置，测试连接后保存，后端立即切换聊天模型。
// 模型配置对所有用户生效，只有管理员可以测试和保存，其他用户只能查看当前配置。
export function ModelSettings({
  isAdmin,
  onToast,
}: {
  isAdmin: boolean;
  onToast: ShowToast;
}) {
  const settings = useModelSettings(isAdmin, onToast);
  const {
    current,
    provider,
    selected,
    selectedProfile,
    busy,
    editing,
    chooseProvider,
    activate,
  } = settings;

  if (settings.loading) return <ModelLoading />;
  return (
    <div className="settings-panel">
      <CurrentModel current={current} />
      <ProviderPicker
        current={current}
        provider={provider}
        disabled={busy !== ""}
        onSelect={chooseProvider}
      />
      {selectedProfile && !editing && (
        <ProviderSummary
          selectedProfile={selectedProfile}
          providerName={selected.name}
          busy={busy}
          isAdmin={isAdmin}
          onEdit={() => chooseProvider(selected, true)}
          onActivate={() => void activate()}
        />
      )}
      {editing && isAdmin && <ModelForm settings={settings} />}
    </div>
  );
}
