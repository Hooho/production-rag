import { useEffect, useState } from "react";
import type { AuthUser } from "../types/api/auth";
import { readRoute, type Route } from "./readRoute";

export function useAppRoute(
  user: AuthUser | null,
  dataAllowed: boolean | null,
) {
  const [route, setRoute] = useState<Route>(() => readRoute());

  // 直接打开没有权限的页面地址时回到知识问答，不显示一个只会报 403 的页面。
  useEffect(() => {
    if (!user) return;
    if (
      ((route.page === "eval" ||
        route.page === "inspection" ||
        route.page === "retrieval-lab" ||
        route.page === "graph" ||
        route.page === "overview" ||
        route.page === "maintenance") &&
        !user.is_admin) ||
      (route.page === "data" && dataAllowed === false)
    )
      navigate("/chat");
  }, [route.page, user, dataAllowed]);

  useEffect(() => {
    if (window.location.pathname === "/")
      window.history.replaceState({}, "", "/chat");
    function handlePopState() {
      setRoute(readRoute());
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // 切换页面并同步浏览器历史记录。
  function navigate(path: string) {
    if (window.location.pathname !== path)
      window.history.pushState({}, "", path);
    setRoute(readRoute(path));
  }

  return { route, navigate };
}
