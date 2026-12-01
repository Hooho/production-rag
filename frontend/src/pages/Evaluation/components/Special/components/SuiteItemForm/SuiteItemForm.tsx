import EvalPreludeEditor from "../../../EvalPreludeEditor/EvalPreludeEditor";
import type { EvalPreludeTurn } from "../../../../../../types/api/evalDataset";
import { useState } from "react";
import {
  addEvalSuiteItem,
  updateEvalSuiteItem,
} from "../../../../../../dao/evalSuites";
import type {
  EvalSuiteFull,
  EvalSuiteItem,
} from "../../../../../../types/api/evalSuites";
import { ScoringItemEditor } from "../../../ScoringItemEditor/ScoringItemEditor";
import type { EvalScoringGroup } from "../../../../../../types/api/evalEvidence";
import { Tag } from "../../../../../../components/Tag/Tag";
import { hueMap as typeHues } from "../../../../../../utils/hues";
import type { ShowToast } from "../../../../../../types/toast";

// 计分项结构与题型无关；所有带检索资料的题统一填写名称和目标分片。
export function SuiteItemForm({
  suiteId,
  initial,
  types,
  onToast,
  onDone,
}: {
  suiteId: string;
  initial?: EvalSuiteItem;
  types: string[];
  onToast: ShowToast;
  onDone: (value: EvalSuiteFull | null) => void;
}) {
  const [type, setType] = useState(initial?.type ?? "");
  const hues = typeHues(types);
  const [answerable, setAnswerable] = useState(initial?.answerable !== false);
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [groups, setGroups] = useState<EvalScoringGroup[]>(
    initial?.evidence_groups ?? [{ label: "", targets: [] }],
  );
  const grouped = true;
  const [reference, setReference] = useState(initial?.reference_answer ?? "");
  const [prelude, setPrelude] = useState<EvalPreludeTurn[]>(
    initial?.prelude ??
      (initial?.turns ?? []).map((question) => ({
        question,
        answer: "",
        confirmed: false,
      })),
  );
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    const payload = {
      version: 2 as const,
      question: question.trim(),
      answerable,
      evidence: [],
      ...(answerable && grouped && groups.length > 0
        ? { evidence_groups: groups }
        : {}),
      reference_answer: reference.trim() || null,
      turns: [],
      prelude,
      type: type.trim() || null,
    };
    try {
      onDone(
        initial
          ? await updateEvalSuiteItem(suiteId, initial.id, payload)
          : await addEvalSuiteItem(suiteId, payload),
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const ready =
    question.trim() &&
    (!answerable ||
      (groups.every(
        (group) => group.label.trim() && group.targets.length > 0,
      ) &&
        (groups.length > 0 || reference.trim()))) &&
    prelude.every((turn) => turn.confirmed);
  return (
    <div className="rg-form is-wide">
      <div className="rg-form-title">{initial ? "编辑题目" : "添加题目"}</div>
      <EvalPreludeEditor value={prelude} onChange={setPrelude} />
      <label className="rg-field">
        <span>问题</span>
        <input
          value={question}
          maxLength={500}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="本次评测的目标问题"
          autoFocus
        />
      </label>
      <label className="rg-field">
        <span>可回答</span>
        <input
          type="checkbox"
          checked={answerable}
          onChange={(event) => setAnswerable(event.target.checked)}
        />
      </label>
      {answerable && grouped && (
        <div className="rg-field is-top">
          <span>计分项</span>
          <ScoringItemEditor groups={groups} onChange={setGroups} />
        </div>
      )}

      {/* 类型：普通文本框，可以输入新类型；下面列出这个专项已经用过的类型，点一下填进去（同一类别写成同一个名字）。 */}
      <div className="rg-field is-top">
        <span>类型</span>
        <div className="sp-type-input">
          <input
            value={type}
            maxLength={20}
            onChange={(event) => setType(event.target.value)}
            placeholder="可选，例如多跳、比较；结果会按类型统计"
          />
          {types.length > 0 && (
            <div className="tag-row">
              <small>已有：</small>
              {types.map((item) => (
                <Tag
                  key={item}
                  size="sm"
                  hue={hues.get(item)}
                  outline={item !== type.trim()}
                  onClick={() => setType(item)}
                >
                  {item}
                </Tag>
              ))}
            </div>
          )}
        </div>
      </div>
      <label className="rg-field is-top">
        <span>参考答案</span>
        <textarea
          value={reference}
          maxLength={2000}
          rows={2}
          onChange={(event) => setReference(event.target.value)}
          placeholder="生成评测时用来评审回答；检索评测可不填"
        />
      </label>
      <div className="rg-buttons">
        <button
          type="button"
          className="secondary-button"
          onClick={() => onDone(null)}
          disabled={busy}
        >
          取消
        </button>
        <button
          type="button"
          className={`primary-button${busy ? " is-loading" : ""}`}
          onClick={() => void submit()}
          disabled={busy || !ready}
        >
          {initial ? "保存" : "添加"}
        </button>
      </div>
    </div>
  );
}
