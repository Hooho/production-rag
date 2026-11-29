import type { EvalMaterial } from "../../../../types/api/evalRetrievalResults";
import { questionScore } from "../../utils/score";
import {
  type BatchColumn,
  columnQuestion,
} from "../../utils/evaluationBatchColumns";
import { fixedMaterial, agentMaterial } from "../../utils/evaluationMaterial";
import {
  fixedHits,
  fixedRelationHits,
  fixedExtHits,
} from "../../utils/evaluationEvidenceHits";

type ColumnTypeStat = {
  count: number;
  passed: number;
  hits: number;
  total: number;
  direct: number;
  extension: number;
  scores: number[];
  materials: EvalMaterial[];
};

// 一列里某一类题的统计，和单次报告「按类型」同一套算法（通过 = 计分项全拿到，得分规则见 score.ts）。
export function columnTypeStats(column: BatchColumn, keys: string[]) {
  const stat: ColumnTypeStat = {
    count: 0,
    passed: 0,
    hits: 0,
    total: 0,
    direct: 0,
    extension: 0,
    scores: [],
    materials: [],
  };
  for (const key of keys) {
    const question = columnQuestion(column, key);
    if (!question) continue;
    stat.count += 1;
    if (column.mode === "fixed") {
      const hits = question.answerable ? fixedHits(question) : 0;
      const extension = question.answerable ? fixedExtHits(question) : 0;
      stat.hits += hits;
      stat.total += question.answerable ? question.evidence_count : 0;
      stat.extension += extension;
      stat.direct += hits - extension - fixedRelationHits(question);
      if (
        question.answerable &&
        question.evidence_count > 0 &&
        hits >= question.evidence_count
      )
        stat.passed += 1;
      const score = questionScore(
        question.answerable,
        hits,
        question.evidence_count,
        question.cleared ? 0 : question.returned,
      );
      if (score !== null) stat.scores.push(score);
      const material = fixedMaterial(question);
      if (material) stat.materials.push(material);
    } else {
      const agent = question.agent!;
      const found = agent.evidence.filter((item) => item.found);
      const total = agent.evidence.length || question.evidence_count;
      if (question.answerable) {
        stat.hits += found.length;
        stat.total += total;
        stat.extension += found.filter(
          (item) => item.via === "extension",
        ).length;
        stat.direct += found.filter((item) => item.via === "direct").length;
        if (agent.status === "completed" && total > 0 && found.length >= total)
          stat.passed += 1;
      }
      if (agent.status === "completed") {
        const score = questionScore(
          question.answerable,
          found.length,
          total,
          agent.returned,
        );
        if (score !== null) stat.scores.push(score);
      }
      const material = agentMaterial(question);
      if (material) stat.materials.push(material);
    }
  }
  return stat;
}
