export type Provider = {
  key: string;
  name: string;
  note: string;
  baseUrl: string;
  models: string[];
  keyUrl?: string;
  defaultKey?: string;
};

// 各厂商都提供 OpenAI 兼容接口，选中后自动填好地址和推荐模型，只需粘贴密钥。
// 模型名会随厂商更新变化，这里只是常用候选，输入框里可以改成任意模型名。
export const PROVIDERS: Provider[] = [
  {
    key: "deepseek",
    name: "DeepSeek",
    note: "深度求索",
    baseUrl: "https://api.deepseek.com",
    models: ["deepseek-flash", "deepseek-v4-pro"],
    keyUrl: "https://platform.deepseek.com/api_keys",
  },
  {
    key: "minimax",
    name: "MiniMax",
    note: "国内站；海外用 api.minimax.io",
    baseUrl: "https://api.minimaxi.com/v1",
    models: ["MiniMax-M3", "MiniMax-M2.7", "MiniMax-M2.7-highspeed"],
    keyUrl: "https://platform.minimaxi.com",
  },
  {
    key: "qwen",
    name: "通义千问",
    note: "阿里云百炼",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    models: ["qwen-plus", "qwen-max", "qwen-flash"],
    keyUrl: "https://bailian.console.aliyun.com",
  },
  {
    key: "kimi",
    name: "Kimi",
    note: "月之暗面",
    baseUrl: "https://api.moonshot.cn/v1",
    models: ["kimi-k2.6", "kimi-k3"],
    keyUrl: "https://platform.moonshot.cn",
  },
  {
    key: "zhipu",
    name: "智谱 GLM",
    note: "BigModel 开放平台",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    models: ["glm-5.3", "glm-5.2"],
    keyUrl: "https://bigmodel.cn",
  },
  {
    key: "openai",
    name: "OpenAI",
    note: "需要可访问海外网络",
    baseUrl: "https://api.openai.com/v1",
    models: ["gpt-5-mini", "gpt-5.4"],
    keyUrl: "https://platform.openai.com/api-keys",
  },
  {
    key: "ollama",
    name: "Ollama",
    note: "本机模型，无需密钥",
    baseUrl: "http://host.docker.internal:11434/v1",
    models: ["qwen3:8b", "llama3.1:8b"],
    defaultKey: "ollama",
  },
  {
    key: "custom",
    name: "自定义",
    note: "任意 OpenAI 兼容服务",
    baseUrl: "",
    models: [],
  },
];

export const MODEL_LIST_PROVIDERS = new Set([
  "deepseek",
  "qwen",
  "kimi",
  "openai",
  "ollama",
]);
// 按标识找到厂商预设，找不到时当作自定义。
export function findProvider(key: string) {
  const found = PROVIDERS.find((item) => item.key === key);
  return found ?? PROVIDERS[PROVIDERS.length - 1];
}
