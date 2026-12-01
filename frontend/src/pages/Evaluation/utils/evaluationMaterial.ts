import type { EvalQuestion } from "../../../types/api/evalQuestions";
import type { EvalMaterial } from "../../../types/api/evalRetrievalResults";

// 交给模型的资料：后端记的段数、字数、token；旧记录按保存下来的来源正文现算（token 用和后端同一种估算）。
const WIDE_CHARS =
  /[\u3000-\u303f\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/g;
export function textTokens(text: string) {
  const wide = (text.match(WIDE_CHARS) ?? []).length;
  return wide + Math.ceil((text.length - wide) / 4);
}

export function fixedMaterial(question: EvalQuestion): EvalMaterial | null {
  if (question.material) return question.material;
  if (!question.stages) return null;
  if (question.cleared) return { count: 0, chars: 0, tokens: 0 };
  const sources =
    question.retry?.used && question.retry.sources
      ? question.retry.sources
      : question.sources;
  if (!sources) return null;
  return {
    count: sources.length,
    chars: sources.reduce((sum, source) => sum + (source.text ?? "").length, 0),
    tokens: sources.reduce(
      (sum, source) => sum + textTokens(source.text ?? ""),
      0,
    ),
  };
}

export function agentMaterial(question: EvalQuestion): EvalMaterial | null {
  return question.agent?.material ?? null;
}
