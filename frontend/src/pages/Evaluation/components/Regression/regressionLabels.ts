import { CHANGE_TONES, type Tone } from "../../../../utils/tags";
import { type EvalSetKind } from "../../../../dao/evalRegression";

// 巡检复测集：题目是真实用户问过的问题（多数从知识巡检加入），按提问人的权限在线上知识库里跑，
// 回答"之前出过问题的这些提问，现在还好吗"。和「调参评测集」「专项评测集」分开，那两种跑在固定的评测语料上。
export type ShowToast = (kind: "success" | "error", message: string) => void;

export const KIND_LABELS: Record<EvalSetKind, string> = {
  retrieval: "检索评测",
  generation: "生成评测",
};

export const KIND_HINTS: Record<EvalSetKind, string> = {
  retrieval: "按提问人的权限检索一遍，看能不能找到资料。不调用大模型，几秒钟。",
  generation:
    "以提问人的身份完整问一遍，看实际怎么回答。会调用大模型，每题十几秒。",
};

export function formatTime(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const pad = (number: number) => String(number).padStart(2, "0");
  const text = `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  return date.getFullYear() === new Date().getFullYear()
    ? text
    : `${date.getFullYear()}-${text}`;
}

export function passText(summary: { passed?: number; total?: number }) {
  return `${summary.passed ?? 0} / ${summary.total ?? 0} 通过`;
}

export const CHANGE_LABELS: Record<string, { label: string; tone: Tone }> = {
  fixed: { label: "新通过", tone: CHANGE_TONES.fixed },
  regressed: { label: "新失败", tone: CHANGE_TONES.regressed },
  new: { label: "新加入", tone: CHANGE_TONES.new },
};
