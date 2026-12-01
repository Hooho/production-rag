// 设置页：当前生效的聊天模型配置，密钥只返回脱敏值。
export type LLMSettings = {
  model_mode: string;
  provider: string;
  base_url: string;
  model: string;
  api_key_masked: string;
  has_api_key: boolean;
  source: "env" | "settings";
  updated: string | null;
  profiles: LLMProfile[];
};

export type LLMProfile = {
  provider: string;
  base_url: string;
  model: string;
  api_key_masked: string;
  has_api_key: boolean;
  updated: string | null;
  is_active: boolean;
  has_changes: boolean;
};

export type LLMSettingsInput = {
  provider: string;
  base_url: string;
  model: string;
  api_key?: string | null;
  activate?: boolean;
};
