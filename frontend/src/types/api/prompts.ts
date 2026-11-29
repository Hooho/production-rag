// 提示词管理（GET /prompts、/prompts/{id}，POST 保存新版本、改用某个版本）：只有管理员。
export type PromptGroup = { key: string; label: string; description: string };

export type PromptBrief = {
  id: string;
  group: string;
  label: string;
  where: string;
  active_version: number;
  active_label: string;
  versions: number;
  updated: string | null;
};

export type PromptVersion = {
  version: number;
  label: string;
  text: string;
  note: string;
  created_by: string | null;
  created: string | null;
};

export type PromptPart =
  | "instructions"
  | "locked"
  | { input: string; template: string };

export type PromptBox = { title: string; parts: PromptPart[] };

export type PromptDetail = {
  id: string;
  group: string;
  label: string;
  where: string;
  input: string;
  locked: string;
  locked_reason: string;
  note: string;
  locked_label: string;
  locked_display: string;
  boxes: PromptBox[];
  active_version: number;
  active_label: string;
  activated_by: string | null;
  activated_at: string | null;
  versions: PromptVersion[];
};
