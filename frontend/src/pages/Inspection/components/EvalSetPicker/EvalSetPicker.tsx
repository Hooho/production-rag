import { useEffect, useState } from "react";
import {
  addEvalSetItems,
  createEvalSet,
  listEvalSets,
} from "../../../../dao/evalRegression";
import type {
  EvalSetBrief,
  EvalSetExpect,
} from "../../../../types/api/evalRegression";
import { getInspectionEvalCandidates } from "../../../../dao/inspection";
import type { EvalCandidates } from "../../../../types/api/inspection";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import type { ShowToast } from "../../../../types/toast";

export function EvalSetPicker({
  issueId,
  onToast,
  onDone,
}: {
  issueId: string;
  onToast: ShowToast;
  onDone: () => void;
}) {
  const [data, setData] = useState<EvalCandidates | null>(null);
  const [sets, setSets] = useState<EvalSetBrief[]>([]);
  const [setId, setSetId] = useState<string>("new");
  const [name, setName] = useState("巡检回归");
  const [chosen, setChosen] = useState<number[]>([]);
  const [expect, setExpect] = useState<EvalSetExpect>("answer");
  const [documents, setDocuments] = useState<string[]>([]);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getInspectionEvalCandidates(issueId), listEvalSets()])
      .then(([candidates, list]) => {
        if (cancelled) return;
        setData(candidates);
        setSets(list.items);
        if (list.items.length) setSetId(list.items[0].id);
        setExpect(candidates.expect);
        setDocuments(candidates.documents.map((item) => item.doc_key));
        setChosen(candidates.candidates.length ? [0] : []);
      })
      .catch((reason: Error) => onToast("error", reason.message));
    return () => {
      cancelled = true;
    };
  }, [issueId]);

  if (!data)
    return (
      <div className="inspection-close">
        <LoadingSkeleton label="正在加载">
          <SkeletonBlock className="skeleton-line" />
        </LoadingSkeleton>
      </div>
    );
  const targetName =
    setId === "new"
      ? name.trim()
      : (sets.find((item) => item.id === setId)?.name ?? "");
  const inSet = (index: number) =>
    data.candidates[index].in_sets.includes(targetName);
  const selected = chosen.filter((index) => !inSet(index));

  async function submit() {
    setBusy(true);
    try {
      const target =
        setId === "new"
          ? await createEvalSet(name.trim())
          : { id: setId, name: targetName };
      await addEvalSetItems(
        target.id,
        selected.map((index) => ({
          question: data!.candidates[index].question,
          asker: data!.candidates[index].asker,
          expect,
          documents: expect === "answer" ? documents : [],
          reference_answer: reference.trim() || null,
          issue_id: issueId,
        })),
      );
      onToast(
        "success",
        `已把 ${selected.length} 个问题加入「${target.name}」`,
      );
      onDone();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="inspection-close inspection-eval">
      <div className="inspection-close-title">加入巡检复测集</div>
      <p className="inspection-hint">{data.hint}</p>
      <div className="inspection-eval-row">
        <span className="inspection-eval-label">复测集</span>
        <select
          value={setId}
          onChange={(event) => setSetId(event.target.value)}
        >
          {sets.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}（{item.item_count} 题）
            </option>
          ))}
          <option value="new">新建复测集…</option>
        </select>
        {setId === "new" && (
          <input
            value={name}
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            placeholder="复测集名字"
          />
        )}
      </div>
      <div className="inspection-eval-row is-top">
        <span className="inspection-eval-label">问题</span>
        <div className="inspection-eval-checks">
          {data.candidates.length === 0 && (
            <span className="inspection-hint">
              这个问题没有可以加入的提问记录。
            </span>
          )}
          {data.candidates.length > 0 &&
            data.candidates.every((_, index) => inSet(index)) && (
              <span className="inspection-eval-done">
                这些问题都已经在「{targetName}
                」里了，可以换一个复测集，或者到「巡检复测集」页签里编辑题目。
              </span>
            )}
          {data.candidates.map((item, index) => (
            <label
              key={index}
              className={`inspection-eval-check ${inSet(index) ? "is-disabled" : ""}`}
            >
              <input
                type="checkbox"
                disabled={inSet(index)}
                checked={chosen.includes(index) && !inSet(index)}
                onChange={() =>
                  setChosen(
                    chosen.includes(index)
                      ? chosen.filter((value) => value !== index)
                      : [...chosen, index],
                  )
                }
              />
              <span>
                {item.question}
                <em>
                  提问人 {item.asker}
                  {item.question !== item.original &&
                    ` · 原话：${item.original}`}
                  {inSet(index) && " · 已在这个复测集里"}
                </em>
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="inspection-eval-row">
        <span className="inspection-eval-label">期望结果</span>
        <div className="inspection-eval-checks is-inline" role="radiogroup">
          {(["answer", "refuse"] as EvalSetExpect[]).map((key) => (
            <label key={key} className="inspection-eval-check">
              <input
                type="radio"
                name={`eval-expect-${issueId}`}
                checked={expect === key}
                onChange={() => setExpect(key)}
              />
              <span>
                {key === "answer" ? "应该回答" : "应该拒答"}
                {key === data.expect && (
                  <em className="is-recommended">推荐</em>
                )}
              </span>
            </label>
          ))}
        </div>
      </div>
      {expect === "answer" && data.documents.length > 0 && (
        <div className="inspection-eval-row is-top">
          <span className="inspection-eval-label">期望命中</span>
          <div className="inspection-eval-checks">
            {data.documents.map((item) => (
              <label key={item.doc_key} className="inspection-eval-check">
                <input
                  type="checkbox"
                  checked={documents.includes(item.doc_key)}
                  onChange={() =>
                    setDocuments(
                      documents.includes(item.doc_key)
                        ? documents.filter((value) => value !== item.doc_key)
                        : [...documents, item.doc_key],
                    )
                  }
                />
                <span>《{item.title}》</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {expect === "answer" && (
        <div className="inspection-eval-row is-top">
          <span className="inspection-eval-label">参考答案</span>
          <textarea
            value={reference}
            maxLength={4000}
            rows={2}
            onChange={(event) => setReference(event.target.value)}
            placeholder="可选：正确的说法。生成评测时由评审模型核对回答和它是否一致。"
          />
        </div>
      )}
      <div className="inspection-action-buttons">
        <button
          type="button"
          className="secondary-button"
          onClick={onDone}
          disabled={busy}
        >
          取消
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => void submit()}
          disabled={busy || selected.length === 0 || !targetName}
        >
          {busy ? "加入中…" : `加入 ${selected.length} 个问题`}
        </button>
      </div>
    </div>
  );
}
