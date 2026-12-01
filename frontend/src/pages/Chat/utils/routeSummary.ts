import { ROUTE_TARGETS } from "./routeTargets";

export function routeSummary(result: Record<string, unknown>) {
  const route = String(result.route);
  const destination = String(result.destination ?? "");
  const [intent, target] = ROUTE_TARGETS[route] ?? [route, destination];
  return target === destination || destination === "直接回答"
    ? `${intent} → ${target}`
    : `${intent} → ${target}（${destination}）`;
}
