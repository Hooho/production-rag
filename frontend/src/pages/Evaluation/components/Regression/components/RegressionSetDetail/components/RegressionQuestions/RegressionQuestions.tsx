import { ConfirmPopover } from "../../../../../../../../components/ConfirmPopover/ConfirmPopover";
import type { EvalSetFull } from "../../../../../../../../types/api/evalRegression";
import type { ShowToast } from "../../../../../../../../types/toast";
import { RegressionItemForm } from "../../../RegressionItemForm/RegressionItemForm";

export function RegressionQuestions({
  data,
  setId,
  onToast,
  adding,
  editing,
  setAdding,
  setEditing,
  load,
  removeItem,
}: {
  data: EvalSetFull;
  setId: string;
  onToast: ShowToast;
  adding: boolean;
  editing: string | null;
  setAdding: (value: boolean) => void;
  setEditing: (value: string | null) => void;
  load: () => Promise<EvalSetFull>;
  removeItem: (value: string) => Promise<void>;
}) {
  return (
    <section className="rg-section">
      <div className="rg-section-head">
        <span className="rg-muted">{data.items.length} 题</span>
        {!adding && (
          <button
            type="button"
            className="secondary-button"
            onClick={() => {
              setEditing(null);
              setAdding(true);
            }}
          >
            添加题目
          </button>
        )}
      </div>
      {adding && (
        <RegressionItemForm
          setId={setId}
          onToast={onToast}
          onDone={(changed) => {
            setAdding(false);
            if (changed) void load();
          }}
        />
      )}
      {data.items.length === 0 && !adding && (
        <p className="rg-muted">
          还没有题目。在知识巡检的问题详情里点「加入巡检复测集」，或点「添加题目」手动添加。
        </p>
      )}
      <ul className="rg-items">
        {data.items.map((item) =>
          editing === item.id ? (
            <li key={item.id}>
              <RegressionItemForm
                setId={setId}
                initial={item}
                onToast={onToast}
                onDone={(changed) => {
                  setEditing(null);
                  if (changed) void load();
                }}
              />
            </li>
          ) : (
            <li key={item.id} className="rg-item">
              <div className="rg-item-main">
                <div className="rg-item-question">{item.question}</div>
                <div className="rg-item-meta">
                  <span className={`rg-expect is-${item.expect}`}>
                    {item.expect_label}
                  </span>
                  <span>提问人 {item.asker}</span>
                  {item.documents.length > 0 && (
                    <span>
                      期望命中{" "}
                      {item.documents
                        .map((document) => `《${document.title}》`)
                        .join("、")}
                    </span>
                  )}
                  {item.issue_id && <span>来自知识巡检</span>}
                </div>
                {item.reference_answer && (
                  <details className="rg-details">
                    <summary>参考答案</summary>
                    <div className="rg-text">{item.reference_answer}</div>
                  </details>
                )}
              </div>
              <div className="rg-item-actions">
                <button
                  type="button"
                  className="rg-link is-edit"
                  onClick={() => {
                    setAdding(false);
                    setEditing(item.id);
                  }}
                >
                  编辑
                </button>
                <ConfirmPopover
                  message="从巡检复测集里移除这道题？以后可以重新添加。"
                  confirmText="移除"
                  danger
                  onConfirm={() => removeItem(item.id)}
                >
                  <button type="button" className="rg-link">
                    移除
                  </button>
                </ConfirmPopover>
              </div>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
