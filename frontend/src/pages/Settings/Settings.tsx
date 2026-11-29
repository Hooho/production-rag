import { useState } from "react";
import type { AuthUser } from "../../dao/auth";
import type { ShowToast } from "../../components/Toast/Toast";
import { ModelSettings } from "../../components/ModelSettings/ModelSettings";
import SystemSettings from "../../components/SystemSettings/SystemSettings";
import { UserSettings } from "./components/UserSettings/UserSettings";
import { GroupSettings } from "./components/GroupSettings/GroupSettings";
import { DataPermissionSettings } from "./components/DataPermissionSettings/DataPermissionSettings";
import "../../styles/settings.css";

// 设置页按 Tab 分组。模型配置、RAG 配置挪到了「系统管理」页（只有管理员）；
// 这里管理员管理系统配置（时区、配色）、用户、部门和数据权限，普通用户只能查看当前的模型配置。
type SettingsTab = "model" | "system" | "users" | "groups" | "data";
const TAB_LABELS: Record<SettingsTab, string> = {
  model: "模型配置",
  system: "系统配置",
  users: "用户",
  groups: "部门",
  data: "数据权限",
};

// 设置页外壳：标题和 Tab 切换。
export default function Settings({
  user,
  onToast,
}: {
  user: AuthUser;
  onToast: ShowToast;
}) {
  const [tab, setTab] = useState<SettingsTab>(
    user.is_admin ? "system" : "model",
  );
  const tabs: SettingsTab[] = user.is_admin
    ? ["system", "users", "groups", "data"]
    : ["model"];
  return (
    <div className="settings-page">
      <header className="topbar">
        <div>
          <h1>设置</h1>
        </div>
      </header>
      <div className="document-detail-tabs settings-tabs" role="tablist">
        {tabs.map((key) => (
          <button
            key={key}
            role="tab"
            aria-selected={tab === key}
            className={tab === key ? "active" : ""}
            onClick={() => setTab(key)}
          >
            {TAB_LABELS[key]}
          </button>
        ))}
      </div>
      {tab === "model" && (
        <ModelSettings isAdmin={user.is_admin} onToast={onToast} />
      )}
      {tab === "system" && user.is_admin && (
        <SystemSettings key="system" page="system" onToast={onToast} />
      )}
      {tab === "users" && user.is_admin && (
        <UserSettings currentUser={user.username} onToast={onToast} />
      )}
      {tab === "groups" && user.is_admin && <GroupSettings onToast={onToast} />}
      {tab === "data" && user.is_admin && (
        <DataPermissionSettings onToast={onToast} />
      )}
    </div>
  );
}
