import { ScoringItems } from "../../../../../ScoringItems/ScoringItems";
import type {
  EvalSuiteFull,
  EvalSuiteItem,
} from "../../../../../../../../types/api/evalSuites";
import { Tag } from "../../../../../../../../components/Tag/Tag";
import { TypeTag } from "../../../../../TypeTag/TypeTag";
import { hueMap as typeHues } from "../../../../../../../../utils/hues";
import type { ShowToast } from "../../../../../../../../types/toast";
import { SuiteItemForm } from "../../../SuiteItemForm/SuiteItemForm";

export function SuiteQuestions({
  data,
  suiteId,
  onToast,
  adding,
  editing,
  setAdding,
  setEditing,
  setData,
  toggling,
  toggleItem,
  removeItem,
}: {
  data: EvalSuiteFull;
  suiteId: string;
  onToast: ShowToast;
  adding: boolean;
  editing: string | null;
  setAdding: (value: boolean) => void;
  setEditing: (value: string | null) => void;
  setData: (value: EvalSuiteFull) => void;
  toggling: string | null;
  toggleItem: (value: EvalSuiteItem) => Promise<void>;
  removeItem: (value: string) => Promise<void>;
}) {
  const hues = typeHues(data.items.map((item) => item.type));
  const types = [...hues.keys()];
  const typeCounts = types.map((type): [string, number] => [
    type,
    data.items.filter((item) => item.type === type).length,
  ]);
  return (
    <section className="rg-section">
      {typeCounts.length > 0 && (
        <div className="sp-type-line">
          {typeCounts.map(([type, count]) => (
            <span key={type}>
              <TypeTag type={type} hues={hues} /> {count} 题
            </span>
          ))}
        </div>
      )}
      <div className="rg-section-head">
        <span className="rg-muted">
          {data.items.length} 题 · 启用{" "}
          {data.items.filter((item) => item.enabled !== false).length} · 禁用{" "}
          {data.items.filter((item) => item.enabled === false).length}
        </span>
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
        <SuiteItemForm
          suiteId={suiteId}
          types={types}
          onToast={onToast}
          onDone={(value) => {
            setAdding(false);
            if (value) setData(value);
          }}
        />
      )}
      {data.items.length === 0 && !adding && (
        <p className="rg-muted">还没有题目，点「添加题目」。</p>
      )}
      <ul className="rg-items">
        {data.items.map((item) =>
          editing === item.id ? (
            <li key={item.id}>
              <SuiteItemForm
                suiteId={suiteId}
                initial={item}
                types={types}
                onToast={onToast}
                onDone={(value) => {
                  setEditing(null);
                  if (value) setData(value);
                }}
              />
            </li>
          ) : (
            <li key={item.id} className="rg-item">
              <div className="rg-item-main">
                <details className="sp-question-details">
                  <summary className="sp-question-summary">
                    <div className="rg-item-question">{item.question}</div>
                    <div className="rg-item-meta">
                      <TypeTag type={item.type} hues={hues} />
                      {item.enabled === false && (
                        <Tag tone="neutral">已禁用</Tag>
                      )}
                      {item.turns && item.turns.length > 0 && (
                        <span>前面 {item.turns.length} 轮提问</span>
                      )}
                      {item.evidence && item.evidence.length > 0 && (
                        <span>{`${(item.evidence_groups ?? []).length} 个计分项`}</span>
                      )}
                      {item.reference_answer && <span>有参考答案</span>}
                    </div>
                  </summary>
                  <div className="sp-question-content">
                    {item.turns && item.turns.length > 0 && (
                      <div className="rg-text">
                        <span className="rg-muted">前面的提问：</span>
                        <ol className="sp-turns">
                          {item.turns.map((turn, index) => (
                            <li key={index}>{turn}</li>
                          ))}
                        </ol>
                      </div>
                    )}
                    <ScoringItems items={item.evidence_groups ?? []} />
                    {item.reference_answer && (
                      <div className="rg-text">
                        <span className="rg-muted">参考答案：</span>
                        {item.reference_answer}
                      </div>
                    )}
                  </div>
                </details>
              </div>
              <div className="rg-item-actions">
                <button
                  type="button"
                  className={`link-button button-sm${toggling === item.id ? " is-loading" : ""}`}
                  disabled={toggling !== null}
                  onClick={() => void toggleItem(item)}
                >
                  {item.enabled === false ? "启用" : "禁用"}
                </button>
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
                <button
                  type="button"
                  className="rg-link"
                  onClick={() => void removeItem(item.id)}
                >
                  移除
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </section>
  );
}
