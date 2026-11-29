import type { EvalQuestion } from "../../../types/api/evalQuestions";

// 每次调用新拿到了哪些分块（之前的调用没拿到过的），以及一个新分块都没拿到的检索有几次。
// 后端从这次起会记 new_chunks / wasted_searches；旧记录没有，就按每次调用的 chunk_ids 现算，结果一样。
export function freshness(question: EvalQuestion) {
  const seen = new Set<string>();
  const perCall = new Map<number, Set<string>>();
  let wasted = 0;
  for (const call of question.agent?.calls ?? []) {
    const fresh = new Set(
      call.chunk_ids.filter((chunkId) => !seen.has(chunkId)),
    );
    fresh.forEach((chunkId) => seen.add(chunkId));
    perCall.set(call.call, fresh);
    if (
      call.name === "search_knowledge" &&
      (call.status === "ok" || call.status === "error") &&
      (call.new_chunks ?? fresh.size) === 0
    )
      wasted += 1;
  }
  return { perCall, wasted: question.agent?.wasted_searches ?? wasted };
}
