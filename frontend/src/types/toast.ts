// 操作反馈统一用 Toast（AGENTS.md「前端交互约束 · 操作反馈」）：成功、失败都从这里弹出，不在页面正文或弹窗里放错误横幅。
// 用法：组件里 const toast = useToast(); toast("error", errorText(reason))。老代码通过 onToast 属性传进来的是同一个函数。
export type ToastKind = "success" | "error";

export type ShowToast = (kind: ToastKind, message: string) => void;
