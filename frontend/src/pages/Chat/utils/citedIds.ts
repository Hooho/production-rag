// 回答里引用的资料编号（去重，按出现顺序）。
export function citedIds(answer: string | undefined, agentMode = true) {
  const text = (answer ?? "").replace(/<think>[\s\S]*?<\/think>/g, "");
  return [
    ...new Set(text.match(agentMode ? /\[[SODG]\d+\]/g : /\[[SG]\d+\]/g) ?? []),
  ].map((item) => item.slice(1, -1));
}
