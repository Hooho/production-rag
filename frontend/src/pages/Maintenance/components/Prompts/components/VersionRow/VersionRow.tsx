import { useState } from "react";
import { Tag } from "../../../../../../components/Tag/Tag";
import type { PromptVersion } from "../../../../../../types/api/prompts";
import { Diff } from "../Diff/Diff";
import { formatTime } from "../../utils/formatTime";

export function VersionRow({
  version,
  isActive,
  activeText,
  onLoad,
  onActivate,
}: {
  version: PromptVersion;
  isActive: boolean;
  activeText: string;
  onLoad: () => void;
  onActivate: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  return (
    <li className={isActive ? "is-active" : ""}>
      <div className="pr-version-head">
        <Tag size="sm" plain tone={version.version ? "info" : "neutral"}>
          {version.label}
        </Tag>
        {isActive && <span className="pr-using">当前使用</span>}
        <span className="pr-version-note">
          {version.note || "（没有填写说明）"}
        </span>
        <span className="pr-version-meta">
          {version.created_by
            ? `${version.created_by} · ${formatTime(version.created)}`
            : "代码内置"}
        </span>
        <span className="pr-version-actions">
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={() => setOpen(!open)}
          >
            {open ? "收起" : "查看"}
          </button>
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={onLoad}
          >
            载入编辑
          </button>
          {!isActive &&
            (confirming ? (
              <>
                <button
                  type="button"
                  className="primary-button button-sm"
                  onClick={() => {
                    setConfirming(false);
                    onActivate();
                  }}
                >
                  确认改用
                </button>
                <button
                  type="button"
                  className="secondary-button button-sm"
                  onClick={() => setConfirming(false)}
                >
                  取消
                </button>
              </>
            ) : (
              <button
                type="button"
                className="secondary-button button-sm"
                onClick={() => setConfirming(true)}
              >
                改用这个版本
              </button>
            ))}
        </span>
      </div>
      {open && (
        <div className="pr-version-body">
          {isActive ? (
            <pre className="pr-text">{version.text}</pre>
          ) : (
            <>
              <h4>和当前使用的版本相比</h4>
              <Diff before={activeText} after={version.text} />
            </>
          )}
        </div>
      )}
    </li>
  );
}
