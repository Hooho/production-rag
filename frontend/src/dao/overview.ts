import type { Overview } from "../types/api/overview";
import { request } from "./request";

export function getOverview(days: number) {
  return request<Overview>(`/overview?days=${days}`);
}
