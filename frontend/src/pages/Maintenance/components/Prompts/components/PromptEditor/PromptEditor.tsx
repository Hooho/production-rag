import { useEffect, useState } from "react";
import { Tag } from "../../../../../../components/Tag/Tag";
import {
  activatePromptVersion,
  getPrompt,
  savePromptVersion,
} from "../../../../../../dao/prompts";
import type {
  PromptDetail,
  PromptVersion,
} from "../../../../../../types/api/prompts";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import { Diff } from "../Diff/Diff";
import { Segment } from "../Segment/Segment";
import { VersionRow } from "../VersionRow/VersionRow";
import { formatTime } from "../../utils/formatTime";
import type { ShowToast } from "../../../../../../types/toast";

export function PromptEditor({
  promptId,
  onChanged,
  onToast,
}: {
  promptId: string;
  onChanged: () => void;
  onToast: ShowToast;
}) {
  const [data, setData] = useState<PromptDetail | null>(null);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  // 输入部分默认显示模板（代码每次填进去的是什么），切换后显示一次调用的示例。
  const [showExample, setShowExample] = useState(false);
  const active =
    data?.versions.find((item) => item.version === data.active_version) ?? null;
  const apply = (detail: PromptDetail) => {
    setData(detail);
    setDraft(
      detail.versions.find((item) => item.version === detail.active_version)
        ?.text ?? "",
    );
    setNote("");
    setEditing(false);
  };
  useEffect(() => {
    getPrompt(promptId)
      .then(apply)
      .catch((reason: Error) => setError(reason.message));
  }, [promptId]);
  const dirty = active !== null && draft.trim() !== active.text.trim();

  const save = async () => {
    if (!data || !dirty || !draft.trim()) return;
    setSaving(true);
    try {
      const detail = await savePromptVersion(data.id, draft, note);
      apply(detail);
      onChanged();
      onToast("success", `已保存为 ${detail.active_label}，下一次调用开始生效`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setSaving(false);
    }
  };
  const activate = async (version: PromptVersion) => {
    if (!data) return;
    try {
      const detail = await activatePromptVersion(data.id, version.version);
      apply(detail);
      onChanged();
      onToast("success", `已改用 ${version.label}`);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  };

  if (error) return <div className="field-error">{error}</div>;
  if (!data || !active)
    return (
      <LoadingSkeleton label="正在加载提示词">
        <SkeletonBlock className="pr-skeleton" />
      </LoadingSkeleton>
    );
  return (
    <div className="pr-detail">
      <section className="pr-card">
        <div className="pr-head">
          <h2>{data.label}</h2>
          <span className="pr-current">
            当前使用{" "}
            <Tag
              size="sm"
              plain
              tone={data.active_version ? "info" : "neutral"}
            >
              {data.active_label}
            </Tag>
            {data.activated_at && (
              <small>
                {data.activated_by} · {formatTime(data.activated_at)}
              </small>
            )}
          </span>
        </div>
        <p className="pr-where">{data.where}</p>
        {data.note && <p className="pr-note">{data.note}</p>}

        <div className="pr-legend-bar">
          <span>
            <i className="is-edit" />
            指令（点击修改）
          </span>
          {data.locked && (
            <span>
              <i className="is-locked" />
              {data.locked_label}（固定）
            </span>
          )}
          <span>
            <i className="is-input" />
            输入（每次调用时由代码填入）
          </span>
          <button
            type="button"
            className="pr-example-toggle"
            onClick={() => setShowExample(!showExample)}
          >
            {showExample ? "看模板" : "看示例"}
          </button>
        </div>
        {data.boxes.map((box, boxIndex) => (
          <div className="pr-box" key={boxIndex}>
            <div className="pr-box-title">
              {box.title}
              {showExample && box.parts.some((part) => typeof part === "object")
                ? "（示例）"
                : ""}
            </div>
            {box.parts.map((part, partIndex) => {
              if (part === "instructions")
                return editing ? (
                  <div className="pr-seg is-edit is-editing" key={partIndex}>
                    <textarea
                      className="pr-textarea"
                      autoFocus
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      rows={Math.min(
                        14,
                        Math.max(4, Math.ceil(draft.length / 60)),
                      )}
                      spellCheck={false}
                    />
                    <div className="pr-editbar">
                      <span
                        className={
                          draft.length > 4000 ? "pr-count is-over" : "pr-count"
                        }
                      >
                        {draft.length} / 4000 字
                      </span>
                      <input
                        className="pr-note-input"
                        value={note}
                        maxLength={200}
                        placeholder="修改说明（可选），例如：回答改成先给结论"
                        onChange={(event) => setNote(event.target.value)}
                      />
                      <button
                        type="button"
                        className="secondary-button"
                        disabled={saving}
                        onClick={() => {
                          setDraft(active.text);
                          setNote("");
                          setEditing(false);
                        }}
                      >
                        {dirty ? "撤销修改" : "收起"}
                      </button>
                      <button
                        type="button"
                        className="primary-button"
                        disabled={
                          !dirty ||
                          saving ||
                          !draft.trim() ||
                          draft.length > 4000
                        }
                        onClick={() => void save()}
                      >
                        {saving ? "保存中…" : "保存为新版本"}
                      </button>
                    </div>
                    {dirty && (
                      <div className="pr-diff-box">
                        <h4>和当前版本（{active.label}）相比</h4>
                        <Diff before={active.text} after={draft} />
                      </div>
                    )}
                  </div>
                ) : (
                  <Segment
                    key={partIndex}
                    kind="edit"
                    tip="指令：告诉模型怎么判断、怎么做。点击修改，保存后生成新版本。"
                    onClick={() => setEditing(true)}
                  >
                    {draft}
                  </Segment>
                );
              if (part === "locked")
                return data.locked ? (
                  <Segment
                    key={partIndex}
                    kind="locked"
                    tip={`${data.locked_label}，不能修改。${data.locked_reason}`}
                  >
                    {data.locked_display}
                  </Segment>
                ) : null;
              return (
                <Segment
                  key={partIndex}
                  kind="input"
                  tip={
                    showExample
                      ? `输入，不能修改：每次调用时由代码填进去的数据，这里是一次调用的示例。${data.input}`
                      : `输入，不能修改：每次调用时由代码填进去的数据，尖括号里是要填的内容。${data.input}`
                  }
                >
                  {showExample ? part.input : part.template}
                </Segment>
              );
            })}
          </div>
        ))}
      </section>

      <section className="pr-card">
        <h2>版本历史</h2>
        <ol className="pr-versions">
          {data.versions.map((version) => (
            <VersionRow
              key={version.version}
              version={version}
              isActive={version.version === data.active_version}
              activeText={active.text}
              onLoad={() => {
                setDraft(version.text);
                setNote(`基于 ${version.label} 修改`);
                setEditing(true);
              }}
              onActivate={() => void activate(version)}
            />
          ))}
        </ol>
      </section>
    </div>
  );
}
