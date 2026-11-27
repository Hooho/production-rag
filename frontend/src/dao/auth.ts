const API_BASE = "/api";

// 登录状态。原来浏览器里只保存一个永不过期的 API Key；现在保存访问令牌（30 分钟）和刷新令牌（7 天），
// 访问令牌过期后用刷新令牌自动换新，用户感觉不到；刷新令牌也失效时才回到登录页。
export type AuthUser = {
  username: string;
  is_admin: boolean;
  disabled: boolean;
  groups: string[];
  created: string;
};
type AuthTokens = {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
};
const accessStorage = "atlas-rag-access-token";
const refreshStorage = "atlas-rag-refresh-token";
const userStorage = "atlas-rag-user";
// 登录失效时通知 App 回到登录页。
export const LOGOUT_EVENT = "atlas-rag-logout";

// localStorage 在隐私模式下可能不可用，读写失败时按未登录处理。
function readStorage(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storedUser(): AuthUser | null {
  const value = readStorage(userStorage);
  if (!value || !readStorage(refreshStorage)) return null;
  try {
    return JSON.parse(value) as AuthUser;
  } catch {
    return null;
  }
}

function saveTokens(tokens: AuthTokens) {
  localStorage.setItem(accessStorage, tokens.access_token);
  localStorage.setItem(refreshStorage, tokens.refresh_token);
  localStorage.setItem(userStorage, JSON.stringify(tokens.user));
}

export function clearTokens() {
  localStorage.removeItem(accessStorage);
  localStorage.removeItem(refreshStorage);
  localStorage.removeItem(userStorage);
}

// 多个请求同时遇到 401 时只刷新一次：刷新令牌用过一次就作废，并发刷新会让后面的请求被当成重复使用，整个账号被登出。
let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const refreshToken = readStorage(refreshStorage);
  if (!refreshToken) return false;
  const response = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!response.ok) return false;
  saveTokens((await response.json()) as AuthTokens);
  return true;
}

// 带上访问令牌发请求；返回 401 时刷新令牌后重试一次，仍失败则清除登录状态并通知 App。
export async function authorizedFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  function send() {
    const headers = new Headers(options.headers);
    // 字符串请求体都是 JSON：没写 Content-Type 时补上，否则后端会把整个请求体当成一段文字，校验失败（422）。
    if (typeof options.body === "string" && !headers.has("Content-Type"))
      headers.set("Content-Type", "application/json");
    const token = readStorage(accessStorage);
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${API_BASE}${path}`, { ...options, headers });
  }
  let response = await send();
  if (response.status !== 401) return response;
  if (!refreshing)
    refreshing = refreshTokens().finally(() => {
      refreshing = null;
    });
  if (await refreshing) {
    response = await send();
    if (response.status !== 401) return response;
  }
  clearTokens();
  window.dispatchEvent(new Event(LOGOUT_EVENT));
  return response;
}

// 登录接口不带令牌，也不走自动刷新：密码错误的 401 不能被当成"令牌过期"。
export async function login(
  username: string,
  password: string,
): Promise<AuthUser> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const body = await response
    .json()
    .catch(() => ({ detail: response.statusText }));
  if (!response.ok)
    throw new Error(body.detail || `登录失败：${response.status}`);
  saveTokens(body as AuthTokens);
  return (body as AuthTokens).user;
}

// 退出登录：通知服务端作废刷新令牌；服务端不可用也要清掉本地登录状态。
export async function logout() {
  const refreshToken = readStorage(refreshStorage);
  clearTokens();
  if (!refreshToken) return;
  await fetch(`${API_BASE}/auth/logout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  }).catch(() => undefined);
}
