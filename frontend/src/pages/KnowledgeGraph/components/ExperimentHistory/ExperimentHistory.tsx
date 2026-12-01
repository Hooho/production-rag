import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { statuses } from "../../utils/experimentStatus";
import type { ExperimentState } from "../../hooks/useGraphExperiments";

export function ExperimentHistory({ state }: { state: ExperimentState }) {
  const { history, selected, setSelected } = state;
  return (
    <section className="gx-history">
      <h2>实验记录</h2>
      <p className="graph-note">选择一条查看结果，选择两条并排比较。</p>
      {history === null ? (
        <LoadingSkeleton>
          <SkeletonBlock style={{ height: 72 }} />
        </LoadingSkeleton>
      ) : !history.length ? (
        <p className="graph-note">暂无实验记录</p>
      ) : (
        <div className="gx-records">
          {history.map((item) => (
            <label
              className={`gx-record${selected.includes(item.id) ? " is-selected" : ""}`}
              key={item.id}
            >
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                disabled={!selected.includes(item.id) && selected.length >= 2}
                onChange={(event) =>
                  setSelected((previous) =>
                    event.target.checked
                      ? [...previous, item.id]
                      : previous.filter((id) => id !== item.id),
                  )
                }
              />
              <span>
                <strong>{new Date(item.created).toLocaleString()}</strong>
                <small>
                  {statuses[item.status] ?? item.status} · {item.id.slice(0, 8)}
                </small>
              </span>
            </label>
          ))}
        </div>
      )}
    </section>
  );
}
