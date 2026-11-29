import { useEffect, useState } from "react";
import {
  addEvalSetItems,
  listEvalDocuments,
  updateEvalSetItem,
} from "../../../../../../dao/evalRegression";
import type {
  EvalSetDocument,
  EvalSetExpect,
  EvalSetItem,
} from "../../../../../../types/api/evalRegression";
import type { ShowToast } from "../../../../../../types/toast";
import { RegressionUserPicker } from "../RegressionUserPicker/RegressionUserPicker";

// 添加或编辑一道题。期望命中的文档可选：填了之后，只有检索到或回答用到其中一份才算通过。
export function RegressionItemForm({
  setId,
  initial,
  onToast,
  onDone,
}: {
  setId: string;
  initial?: EvalSetItem;
  onToast: ShowToast;
  onDone: (changed: boolean) => void;
}) {
  const [question, setQuestion] = useState(initial?.question ?? "");
  const [asker, setAsker] = useState(initial?.asker ?? "");
  const [expect, setExpect] = useState<EvalSetExpect>(
    initial?.expect ?? "answer",
  );
  const [documents, setDocuments] = useState<EvalSetDocument[]>(
    initial?.documents ?? [],
  );
  const [reference, setReference] = useState(initial?.reference_answer ?? "");
  const [options, setOptions] = useState<EvalSetDocument[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listEvalDocuments()
      .then((value) => setOptions(value.documents))
      .catch(() => setOptions([]));
  }, []);

  async function submit() {
    setBusy(true);
    const payload = {
      question: question.trim(),
      asker: asker.trim(),
      expect,
      documents:
        expect === "answer"
          ? documents.map((document) => document.doc_key)
          : [],
      reference_answer: expect === "answer" ? reference.trim() || null : null,
    };
    try {
      if (initial)
        await updateEvalSetItem(setId, initial.id, {
          ...payload,
          note: initial.note,
          issue_id: initial.issue_id,
        });
      else await addEvalSetItems(setId, [payload]);
      onDone(true);
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const available = options.filter(
    (option) =>
      !documents.some((document) => document.doc_key === option.doc_key),
  );
  return (
    <div className="rg-form">
      <div className="rg-form-title">{initial ? "编辑题目" : "添加题目"}</div>
      <label className="rg-field">
        <span>问题</span>
        <input
          value={question}
          maxLength={2000}
          onChange={(event) => setQuestion(event.target.value)}
          placeholder="完整的问题，不要用「那它呢」这类依赖上文的说法"
          autoFocus
        />
      </label>
      <div className="rg-field">
        <span>提问人</span>
        <RegressionUserPicker value={asker} onChange={setAsker} />
      </div>
      <div className="rg-field">
        <span>期望结果</span>
        <div className="rg-radios" role="radiogroup">
          {(["answer", "refuse"] as EvalSetExpect[]).map((key) => (
            <label key={key}>
              <input
                type="radio"
                name={`rg-expect-${initial?.id ?? "new"}`}
                checked={expect === key}
                onChange={() => setExpect(key)}
              />
              {key === "answer" ? "应该回答" : "应该拒答"}
            </label>
          ))}
        </div>
      </div>
      {expect === "answer" && (
        <div className="rg-field is-top">
          <span>期望命中</span>
          <div className="rg-documents">
            {documents.map((document) => (
              <span key={document.doc_key} className="rg-document">
                《{document.title}》
                <button
                  type="button"
                  aria-label={`去掉《${document.title}》`}
                  onClick={() =>
                    setDocuments(
                      documents.filter(
                        (item) => item.doc_key !== document.doc_key,
                      ),
                    )
                  }
                >
                  ×
                </button>
              </span>
            ))}
            <select
              value=""
              onChange={(event) => {
                const picked = options.find(
                  (option) => option.doc_key === event.target.value,
                );
                if (picked)
                  setDocuments([
                    ...documents,
                    { doc_key: picked.doc_key, title: picked.title },
                  ]);
              }}
            >
              <option value="">
                {documents.length ? "再加一份文档…" : "不限文档（可选）"}
              </option>
              {available.map((option) => (
                <option key={option.doc_key} value={option.doc_key}>
                  {option.title}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {expect === "answer" && (
        <label className="rg-field is-top">
          <span>参考答案</span>
          <textarea
            value={reference}
            maxLength={4000}
            rows={2}
            onChange={(event) => setReference(event.target.value)}
            placeholder="可选：正确的说法。生成评测时由评审模型核对回答和它是否一致。"
          />
        </label>
      )}
      <div className="rg-buttons">
        <button
          type="button"
          className="secondary-button"
          onClick={() => onDone(false)}
          disabled={busy}
        >
          取消
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => void submit()}
          disabled={busy || !question.trim() || !asker}
        >
          {initial ? "保存" : "添加"}
        </button>
      </div>
    </div>
  );
}
