import type {
  RuntimeSettingItem,
  RuntimeSettingValue,
  RuntimeSettingsView,
} from "../../../../types/api/runtimeSettings";
import {
  META,
  settingLabel,
} from "../../../../utils/runtimeSettings/settingMetadata";
import { SettingRow } from "../SettingRow/SettingRow";

const GROUP_INTROS: Record<string, string> = {
  retrieval:
    "决定找哪些资料、交给模型多少。全部即时生效，不动已有文档和向量，但都会改变评测分数。",
  chunking:
    "上传文档时怎么切成分片。改了只影响之后上传的文档，已导入的分片不变；要让已有文档按新值切，在知识库里重新上传。评测语料下次评测时会自动按新值重新导入。",
  answer: "决定问答流程里多做哪几步。",
  memory:
    "同一个会话里对话变长后，把早期的问答压缩成摘要。保存后回答模块在下一次提问前自动重建，不用重启。",
  security:
    "问题进入问答之前的三层检查，每层可以单独开关：第一层规则匹配 → 第二层和「安全样本」里的攻击样本比语义相似度 → 第三层交给注入检测模型判断。前一层拦下就不再往后查。即时生效。",
  inspection:
    "只影响知识巡检怎么归类和报问题，不影响问答本身。下一次巡检或点「重新检索」时生效，已有的问题和诊断结论不会回头重算。",
  general: "和检索、回答效果无关的系统设置。",
  service: "调用向量模型、重排模型的等待时间，一般只在出问题时才调。",
};

export function SettingsGroup({
  group,
  title,
  items,
  cards,
  draft,
  saving,
  current,
  inactiveReasons,
  onChange,
  onDiscard,
  onSave,
}: {
  group: string;
  title: string;
  items: RuntimeSettingItem[];
  cards: RuntimeSettingsView["cards"];
  draft: Record<string, RuntimeSettingValue | null>;
  saving: boolean;
  current: (key: string) => RuntimeSettingValue | null | undefined;
  inactiveReasons: (item: RuntimeSettingItem) => string[];
  onChange: (key: string, value: RuntimeSettingValue | null) => void;
  onDiscard: () => void;
  onSave: () => void;
}) {
  // 一行设置；卡片里和组里共用。
  function row(item: RuntimeSettingItem) {
    return (
      <SettingRow
        key={item.key}
        item={item}
        value={current(item.key)}
        dirty={item.key in draft}
        reasons={inactiveReasons(item)}
        onChange={(value) => onChange(item.key, value)}
      />
    );
  }

  // 组里的设置按顺序显示；属于卡片的几项合成一张卡片，放在其中第一项原来的位置。
  function rows(list: RuntimeSettingItem[]) {
    const shown = new Set<string>();
    return list.flatMap((item) => {
      if (!item.card) return [row(item)];
      if (shown.has(item.card)) return [];
      shown.add(item.card);
      const card = cards?.[item.card];
      const members = (card?.keys ?? [item.key])
        .map((key) => list.find((entry) => entry.key === key))
        .filter((entry): entry is RuntimeSettingItem => Boolean(entry));
      return [
        <div className="sys-card" key={`card-${item.card}`}>
          <h3>{card?.title ?? item.card}</h3>
          {members.map((entry) => row(entry))}
        </div>,
      ];
    });
  }
  const dirty = Object.keys(draft);
  const warnings = new Set(
    dirty
      .map((key) => META[key]?.impact)
      .filter((impact) => impact && impact !== "now"),
  );
  return (
    <section className="settings-section sys-group">
      <div className="sys-group-head">
        <div>
          <h2>{title}</h2>
          <p className="settings-hint">{GROUP_INTROS[group]}</p>
        </div>
      </div>
      <div className="sys-items">
        {rows(items.filter((item) => !item.advanced))}
      </div>
      {items.some((item) => item.advanced) && (
        <details
          className="sys-advanced"
          open={items.some((item) => item.advanced && item.key in draft)}
        >
          <summary>高级</summary>
          <div className="sys-items">
            {rows(items.filter((item) => item.advanced))}
          </div>
        </details>
      )}
      {dirty.length > 0 && (
        <div className="sys-save">
          <span>
            改了 {dirty.length} 项：
            {dirty.map(settingLabel).join("、")}
          </span>
          {warnings.has("judgement") && (
            <span className="sys-warning">
              会改变评测分数或巡检结论，改前改后的结果不能直接比较。
            </span>
          )}
          {warnings.has("new_docs") && (
            <span className="sys-warning">
              只影响之后上传的文档，已有文档需要手动补全。
            </span>
          )}
          <div className="settings-actions">
            <button
              type="button"
              className="secondary-button"
              disabled={saving}
              onClick={onDiscard}
            >
              取消
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={saving}
              onClick={onSave}
            >
              {saving ? "保存中…" : "保存"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
