import type { AgentRound } from "../../../types/api/agent";

export function count(value: unknown) {
  return typeof value === "number" ? value.toLocaleString("en-US") : "—";
}

export function percent(part: number, total: number) {
  return total > 0 ? Math.round((part * 100) / total) : 0;
}

export function usageNumber(round: AgentRound, key: string) {
  const value = round.usage?.[key];
  return typeof value === "number" ? value : 0;
}
