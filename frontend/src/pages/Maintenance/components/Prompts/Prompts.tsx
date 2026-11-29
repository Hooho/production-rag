import { useEffect, useState } from "react";
import { listPrompts } from "../../../../dao/prompts";
import type { PromptBrief, PromptGroup } from "../../../../types/api/prompts";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { PromptList } from "./components/PromptList/PromptList";
import { PromptEditor } from "./components/PromptEditor/PromptEditor";
import type { ShowToast } from "../../../../types/toast";
import "./Prompts.css";
import "./components/PromptList/PromptList.css";
import "./components/PromptEditor/PromptEditor.css";
import "./components/Diff/Diff.css";
import "./components/VersionRow/VersionRow.css";
import "./components/PromptEditor/PromptContent.css";
import "./components/Segment/Segment.css";
import "./PromptResponsive.css";

// 提示词管理（只有管理员）：线上问答和文档导入用到的 6 段大模型提示词。
// 每段分成可以修改的「指令」和不能修改的「固定部分」（输出格式、安全规则），发给模型的是两者拼起来。
// 保存生成新版本并立即生效；版本历史里可以对比、载入编辑、改用旧版本（回滚），内置版本永远可以恢复。

export default function Prompts({
  promptId,
  onNavigate,
  onToast,
}: {
  promptId: string | null;
  onNavigate: (path: string) => void;
  onToast: ShowToast;
}) {
  const [list, setList] = useState<{
    groups: PromptGroup[];
    items: PromptBrief[];
  } | null>(null);
  const [error, setError] = useState("");
  const reload = () =>
    listPrompts()
      .then(setList)
      .catch((reason: Error) => setError(reason.message));
  useEffect(() => {
    void reload();
  }, []);
  const selected = promptId ?? list?.items[0]?.id ?? null;
  return (
    <div className="pr-page">
      <p className="pr-subtitle">
        线上问答和文档导入用到的大模型提示词。每段分成可以修改的「指令」和不能修改的「固定部分」（代码要解析的输出格式、安全规则）。保存后生成新版本并立即生效，随时可以改回旧版本或内置版本。
      </p>
      {error && <div className="field-error">{error}</div>}
      {!list && !error && (
        <LoadingSkeleton label="正在加载提示词">
          <SkeletonBlock className="pr-skeleton" />
        </LoadingSkeleton>
      )}
      {list && (
        <div className="pr-layout">
          <PromptList
            groups={list.groups}
            items={list.items}
            selected={selected}
            onNavigate={onNavigate}
          />
          {selected && (
            <PromptEditor
              key={selected}
              promptId={selected}
              onChanged={reload}
              onToast={onToast}
            />
          )}
        </div>
      )}
    </div>
  );
}
