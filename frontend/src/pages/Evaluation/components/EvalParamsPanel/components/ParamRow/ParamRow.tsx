import type { ReactNode } from "react";

// 参数直接编辑，系统值可一键填入并恢复跟随。
export function ParamRow({
  label,
  hint,
  systemText,
  fillable = false,
  custom,
  onFollow,
  children,
}: {
  label: string;
  hint?: string;
  systemText: string;
  fillable?: boolean;
  custom: boolean;
  onFollow: () => void;
  children: ReactNode;
}) {
  return (
    <div className={`evp-row ${custom ? "is-custom" : ""}`}>
      <div className="evp-label">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <div className="evp-control">
        <div className="evp-input">{children}</div>
        {fillable && (
          <div className="evp-system-value">
            <small>系统：{systemText}</small>
            <button
              type="button"
              className="link-button button-sm"
              onClick={onFollow}
            >
              填入
            </button>
          </div>
        )}
        {custom && <small className="evp-modified">已修改</small>}
      </div>
    </div>
  );
}
