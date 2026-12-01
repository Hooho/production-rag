import type { useModelSettings } from "../../hooks/useModelSettings";

export function ModelForm({
  settings,
}: {
  settings: Pick<
    ReturnType<typeof useModelSettings>,
    | "baseUrl"
    | "setBaseUrl"
    | "model"
    | "setModel"
    | "modelOptions"
    | "supportsModelList"
    | "isAdmin"
    | "catalog"
    | "canQueryModels"
    | "setCatalogRefresh"
    | "showKey"
    | "key"
    | "setKey"
    | "keepsCurrentKey"
    | "keyProfile"
    | "setShowKey"
    | "selected"
    | "testResult"
    | "canSubmit"
    | "runTest"
    | "busy"
    | "save"
    | "selectedProfile"
    | "chooseProvider"
  >;
}) {
  const {
    baseUrl,
    setBaseUrl,
    model,
    setModel,
    modelOptions,
    supportsModelList,
    isAdmin,
    catalog,
    canQueryModels,
    setCatalogRefresh,
    showKey,
    key,
    setKey,
    keepsCurrentKey,
    keyProfile,
    setShowKey,
    selected,
    testResult,
    canSubmit,
    runTest,
    busy,
    save,
    selectedProfile,
    chooseProvider,
  } = settings;
  return (
    <section className="settings-section settings-form">
      <label>
        服务地址（Base URL）
        <input
          value={baseUrl}
          onChange={(event) => setBaseUrl(event.target.value)}
          placeholder="https://example.com/v1"
        />
      </label>
      <label>
        模型名称
        <input
          value={model}
          onChange={(event) => setModel(event.target.value)}
          list="settings-model-options"
          placeholder="例如 deepseek-flash"
        />
      </label>
      <datalist id="settings-model-options">
        {modelOptions.map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      {(modelOptions.length > 0 || (supportsModelList && isAdmin)) && (
        <div className="model-chips">
          {modelOptions.slice(0, 12).map((item) => (
            <button
              type="button"
              key={item}
              className={item === model ? "active" : ""}
              onClick={() => setModel(item)}
            >
              {item}
            </button>
          ))}
          {supportsModelList && isAdmin && (
            <button
              type="button"
              className="model-refresh-button"
              aria-busy={catalog.status === "loading"}
              disabled={!canQueryModels || catalog.status === "loading"}
              onClick={() => setCatalogRefresh((value) => value + 1)}
            >
              {catalog.status === "loading" && (
                <span className="model-refresh-spinner" aria-hidden="true" />
              )}
              {catalog.status === "loading" ? "加载中…" : "刷新模型"}
            </button>
          )}
        </div>
      )}
      {supportsModelList && isAdmin && (
        <div>
          <p className="settings-hint" role="status">
            {catalog.status === "loading"
              ? "正在查询服务商模型列表…"
              : catalog.status === "success"
                ? catalog.models.length
                  ? `已从服务商获取 ${catalog.models.length} 个模型；快捷展示前 12 个，在模型名称输入框中可搜索全部结果。`
                  : "服务商返回的模型列表为空，可手动输入模型名称。"
                : catalog.status === "error"
                  ? `${catalog.message}。当前显示预设候选，可重试或手动填写。`
                  : "当前显示预设候选，填写 API Key 后自动获取模型列表，也可手动填写。"}
          </p>
        </div>
      )}
      <label>
        API Key
        <span className="key-input">
          <input
            type={showKey ? "text" : "password"}
            value={key}
            onChange={(event) => setKey(event.target.value)}
            placeholder={
              keepsCurrentKey
                ? `留空沿用当前密钥 ${keyProfile?.api_key_masked}`
                : "粘贴该服务的 API Key"
            }
            autoComplete="off"
          />
          <button type="button" onClick={() => setShowKey(!showKey)}>
            {showKey ? "隐藏" : "显示"}
          </button>
        </span>
      </label>
      {selected.keyUrl && (
        <a
          className="key-link"
          href={selected.keyUrl}
          target="_blank"
          rel="noreferrer"
        >
          去 {selected.name} 控制台获取 API Key ↗
        </a>
      )}
      {testResult && (
        <div className={testResult.ok ? "test-result ok" : "test-result fail"}>
          {testResult.text}
        </div>
      )}
      <div className="settings-actions">
        <button
          type="button"
          className="secondary-button"
          disabled={!canSubmit}
          onClick={() => void runTest()}
        >
          {busy === "test" ? "测试中…" : "测试连接"}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={!canSubmit}
          onClick={() => void save(false)}
        >
          {busy === "save-only" ? "保存中…" : "保存"}
        </button>
        {selectedProfile && (
          <button
            type="button"
            className="secondary-button"
            disabled={busy !== ""}
            onClick={() => chooseProvider(selected)}
          >
            取消
          </button>
        )}
        <button
          type="button"
          className="primary-button"
          disabled={!canSubmit}
          onClick={() => void save(true)}
        >
          {busy === "save" ? "保存中…" : "保存并启用"}
        </button>
      </div>
      {!isAdmin && (
        <p className="settings-hint">
          模型配置对所有用户生效，只有管理员可以修改。
        </p>
      )}
      <p className="settings-hint">
        “保存”只更新该服务商的配置；“保存并启用”立即对所有用户生效，无需重启。
      </p>
    </section>
  );
}
