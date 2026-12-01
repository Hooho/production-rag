import { useEffect, useState } from "react";
import {
  activateLLMProfile,
  getLLMSettings,
  listLLMModels,
  saveLLMSettings,
  testLLMSettings,
} from "../../../dao/modelSettings";
import type {
  LLMSettings,
  LLMSettingsInput,
} from "../../../types/api/modelSettings";
import { formatDuration } from "../../../utils/format";
import type { ShowToast } from "../../../types/toast";
import {
  findProvider,
  MODEL_LIST_PROVIDERS,
  type Provider,
} from "../providers";

type ModelCatalog =
  | { status: "idle" | "loading" }
  | { status: "success"; models: string[] }
  | { status: "error"; message: string };

// 接口返回 404 说明运行中的 API 还是旧版本，没有设置接口；原来只显示 "Not Found"，看不出该怎么处理。
function explainError(reason: unknown) {
  const message = (reason as Error).message;
  if (message === "Not Found")
    return "API 服务还没有设置接口，请重新构建并启动：docker compose up -d --build api worker frontend";
  return message;
}

export function useModelSettings(isAdmin: boolean, onToast: ShowToast) {
  const [current, setCurrent] = useState<LLMSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState("custom");
  const [baseUrl, setBaseUrl] = useState("");
  const [model, setModel] = useState("");
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<
    "" | "test" | "save" | "save-only" | "activate"
  >("");
  const [editing, setEditing] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [catalog, setCatalog] = useState<ModelCatalog>({ status: "idle" });
  const [catalogRefresh, setCatalogRefresh] = useState(0);
  const supportsModelList = MODEL_LIST_PROVIDERS.has(provider);
  const selectedProfile = current?.profiles.find(
    (item) => item.provider === provider,
  );
  const keyProfile =
    selectedProfile?.base_url === baseUrl.trim()
      ? selectedProfile
      : current?.provider === provider && current.base_url === baseUrl.trim()
        ? current
        : null;
  const keepsCurrentKey = Boolean(keyProfile?.has_api_key);

  useEffect(() => {
    getLLMSettings()
      .then((value) => {
        setCurrent(value);
        setProvider(value.provider);
        setBaseUrl(value.base_url);
        setModel(value.model);
        setEditing(
          !value.profiles.some((item) => item.provider === value.provider),
        );
      })
      .catch((reason: Error) => onToast("error", explainError(reason)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setCatalog({ status: "idle" });
    if (
      loading ||
      !isAdmin ||
      !supportsModelList ||
      !baseUrl.trim() ||
      (provider !== "ollama" && !key.trim() && !keepsCurrentKey)
    )
      return;
    const controller = new AbortController();
    setCatalog({ status: "loading" });
    // 等待地址或密钥输入暂停，切换时取消旧查询，避免旧服务商的结果覆盖新列表。
    const timer = window.setTimeout(() => {
      listLLMModels(
        { provider, base_url: baseUrl.trim(), api_key: key.trim() || null },
        controller.signal,
      )
        .then((value) => {
          if (!controller.signal.aborted)
            setCatalog({ status: "success", models: value.models });
        })
        .catch((reason: unknown) => {
          if (!controller.signal.aborted)
            setCatalog({ status: "error", message: explainError(reason) });
        });
    }, 600);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [
    loading,
    isAdmin,
    supportsModelList,
    provider,
    baseUrl,
    key,
    keepsCurrentKey,
    catalogRefresh,
    selectedProfile?.updated,
  ]);

  // 切换厂商时换成该厂商的地址和第一个推荐模型；密钥清空，避免把上一个厂商的密钥发给新厂商。
  function chooseProvider(item: Provider, edit = false) {
    const profile = current?.profiles.find(
      (saved) => saved.provider === item.key,
    );
    setEditing(edit || !profile);
    setProvider(item.key);
    setTestResult(null);
    setCatalog({ status: "idle" });
    setCatalogRefresh((value) => value + 1);
    setShowKey(false);
    setBaseUrl(profile?.base_url ?? item.baseUrl);
    setModel(profile?.model ?? item.models[0] ?? "");
    setKey(item.defaultKey ?? "");
  }

  // 地址没变时可以不填密钥，后端沿用当前密钥。
  const canSubmit =
    isAdmin &&
    baseUrl.trim() !== "" &&
    model.trim() !== "" &&
    (provider === "ollama" || key.trim() !== "" || keepsCurrentKey) &&
    busy === "";
  const selected = findProvider(provider);
  const modelOptions =
    catalog.status === "success" ? catalog.models : selected.models;
  const canQueryModels =
    isAdmin &&
    baseUrl.trim() !== "" &&
    (provider === "ollama" || key.trim() !== "" || keepsCurrentKey);

  function payload(): LLMSettingsInput {
    return {
      provider,
      base_url: baseUrl.trim(),
      model: model.trim(),
      api_key: key.trim() || null,
    };
  }

  async function runTest() {
    setBusy("test");
    setTestResult(null);
    try {
      const result = await testLLMSettings(payload());
      setTestResult({
        ok: true,
        text: `连接成功，耗时 ${formatDuration(result.latency_ms)}，模型回复：${result.reply || "（空）"}`,
      });
    } catch (reason) {
      setTestResult({ ok: false, text: explainError(reason) });
    } finally {
      setBusy("");
    }
  }

  async function save(activate: boolean) {
    setBusy(activate ? "save" : "save-only");
    try {
      const value = await saveLLMSettings({ ...payload(), activate });
      setCurrent(value);
      setKey("");
      setEditing(false);
      onToast(
        "success",
        activate
          ? `已启用 ${findProvider(provider).name} · ${model}`
          : `已保存 ${findProvider(provider).name} 的配置，当前模型未切换`,
      );
    } catch (reason) {
      onToast("error", explainError(reason));
    } finally {
      setBusy("");
    }
  }

  async function activate() {
    setBusy("activate");
    try {
      const value = await activateLLMProfile(provider);
      setCurrent(value);
      chooseProvider(findProvider(provider));
      onToast(
        "success",
        `已启用 ${findProvider(provider).name} · ${value.model}`,
      );
    } catch (reason) {
      onToast("error", explainError(reason));
    } finally {
      setBusy("");
    }
  }
  return {
    current,
    loading,
    editing,
    provider,
    activate,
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
  };
}
