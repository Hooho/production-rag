import { authorizedFetch } from "./auth";

// FastAPI 校验失败（422）时 detail 是数组，拼成文字，避免页面显示 [object Object]。
function detailText(detail: unknown): string {
  if (!detail) return "";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((item) =>
        item && typeof item === "object" && "msg" in item
          ? `${((item as { loc?: unknown[] }).loc ?? []).join(".")}: ${(item as { msg: string }).msg}`
          : JSON.stringify(item),
      )
      .join("；");
  return JSON.stringify(detail);
}

export async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await authorizedFetch(path, options);
  if (!response.ok) {
    const body = await response
      .json()
      .catch(() => ({ detail: response.statusText }));
    throw new Error(detailText(body.detail) || `请求失败：${response.status}`);
  }
  return response.json() as Promise<T>;
}

// 删除接口返回 204 没有内容，不能按 JSON 解析。
export async function requestEmpty(path: string, options: RequestInit = {}) {
  const response = await authorizedFetch(path, options);
  if (!response.ok) {
    const body = await response
      .json()
      .catch(() => ({ detail: response.statusText }));
    throw new Error(body.detail || `请求失败：${response.status}`);
  }
}
