// 登录状态。原来浏览器里只保存一个永不过期的 API Key；现在保存访问令牌（30 分钟）和刷新令牌（7 天），
// 访问令牌过期后用刷新令牌自动换新，用户感觉不到；刷新令牌也失效时才回到登录页。
export type AuthUser = {
  username: string;
  is_admin: boolean;
  disabled: boolean;
  groups: string[];
  created: string;
};

export type AuthTokens = {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
};
