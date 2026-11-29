import { useState } from "react";
import { login } from "../../dao/auth";
import type { AuthUser } from "../../types/api/auth";

// 用户名密码登录。原来粘贴一个永不过期的访问密钥；现在登录后拿到会自动续期的短期令牌。
export default function Login({
  onLogin,
}: {
  onLogin: (user: AuthUser) => void;
}) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      onLogin(await login(username.trim(), password));
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form
        className="login-card"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="brand">
          <img className="brand-mark" src="/logo.svg" alt="" />
          <span>
            ATLAS<span className="brand-muted"> / RAG</span>
          </span>
        </div>
        <div className="eyebrow">知识系统</div>
        <h1>进入你的知识空间</h1>
        <p>
          使用账号密码登录。对话按用户隔离，文档按上传者设置的可见范围共享。
        </p>
        <label>
          用户名
          <input
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            autoComplete="username"
            placeholder="例如 alice"
          />
        </label>
        <label>
          密码
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            placeholder="输入密码"
          />
        </label>
        {error && <div className="field-error">{error}</div>}
        <button
          className="primary-button"
          type="submit"
          disabled={busy || !username.trim() || !password}
        >
          {busy ? "登录中…" : "登录"} <span>→</span>
        </button>
      </form>
    </div>
  );
}
