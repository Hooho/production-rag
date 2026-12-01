import type {
  InjectionView,
  InjectionCheck,
  InjectionFalsePositives,
} from "../types/api/securitySamples";
import { request } from "./request";

export function getInjectionSamples() {
  return request<InjectionView>("/security/samples");
}

export function addInjectionSample(text: string, category: string) {
  return request<InjectionView>("/security/samples", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, category }),
  });
}

export function deleteInjectionSample(id: string) {
  return request<InjectionView>(`/security/samples/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export function confirmInjectionSample(id: string, category: string) {
  return request<InjectionView>(
    `/security/samples/${encodeURIComponent(id)}/confirm`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category }),
    },
  );
}

export function checkInjection(text: string) {
  return request<InjectionCheck>("/security/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
}

export function checkFalsePositives() {
  return request<InjectionFalsePositives>("/security/false-positives", {
    method: "POST",
  });
}
