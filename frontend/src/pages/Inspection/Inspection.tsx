import { useInspectionList } from "./hooks/useInspectionList";
import type {
  InspectionStatus,
  InspectionKind,
  InspectionCloseReason,
} from "../../types/api/inspection";
import "./Inspection.css";
import { formatTime } from "./utils/formatTime";
import { ScheduleBar } from "./components/ScheduleBar/ScheduleBar";
import { GapSummary } from "./components/GapSummary/GapSummary";
import { InspectionSkeleton } from "./components/InspectionSkeleton/InspectionSkeleton";
import { IssueRow } from "./components/IssueRow/IssueRow";
import { DIAGNOSIS_ORDER } from "./utils/inspectionLabels";
import { TRIGGERS } from "./utils/inspectionLabels";
import type { ShowToast } from "../../types/toast";

const STATUS_TABS: { key: InspectionStatus | null; label: string }[] = [
  { key: "open", label: "待处理" },
  { key: "handled", label: "已处理" },
  { key: "resolved", label: "已解决" },
  { key: "ignored", label: "无需处理" },
  { key: null, label: "全部" },
];
// 诊断结论筛选的顺序：越靠前越需要管理员动手。

// 知识巡检页（只有管理员可见）：从问答日志合并出来的问题清单，逐条查看、处理、标记状态。
export default function Inspection({ onToast }: { onToast: ShowToast }) {
  const {
    status,
    setStatus,
    kind,
    setKind,
    reason,
    setReason,
    diagnosis,
    setDiagnosis,
    page,
    setPage,
    data,
    loading,
    expanded,
    setExpanded,
    toggle,
    starting,
    running,
    runNow,
    handleChanged,
    lastRun,
    totalPages,
  } = useInspectionList(onToast);
  return (
    <div className="inspection-page">
      <header className="topbar inspection-topbar">
        <div>
          <h1>知识巡检</h1>
          <p className="inspection-subtitle">
            其实就是问题工单，把回答不出来的，报错的，资料不够的，全部列出来，统一解决。
          </p>
        </div>
        <div className="inspection-run">
          <span className="inspection-run-info">
            {running ? (
              "巡检进行中…"
            ) : lastRun ? (
              <>
                上次巡检 {formatTime(lastRun.started)}（
                {TRIGGERS[lastRun.trigger] ?? lastRun.trigger}）
                {lastRun.status === "failed" && (
                  <span
                    className="inspection-run-failed"
                    title={lastRun.error ?? ""}
                  >
                    失败
                  </span>
                )}
              </>
            ) : (
              "还没有巡检记录"
            )}
          </span>
          <button
            type="button"
            className="primary-button inspection-run-button"
            onClick={() => void runNow()}
            disabled={starting || running}
          >
            {running ? "巡检中…" : "立即巡检"}
          </button>
        </div>
      </header>

      <ScheduleBar running={running} onToast={onToast} />

      {data && (
        <GapSummary summary={data.gap_summary} reasons={data.close_reasons} />
      )}

      <div className="document-detail-tabs inspection-tabs" role="tablist">
        {STATUS_TABS.map((tab) => {
          const count = tab.key ? (data?.status_counts[tab.key] ?? 0) : null;
          return (
            <button
              key={tab.label}
              role="tab"
              aria-selected={status === tab.key}
              className={status === tab.key ? "active" : ""}
              onClick={() => {
                setStatus(tab.key);
                setReason(null);
                setPage(1);
                setExpanded(new Set());
              }}
            >
              {tab.label}
              {count !== null && <span>{count}</span>}
            </button>
          );
        })}
      </div>

      <div className="inspection-kinds" role="group" aria-label="问题类型">
        <button
          type="button"
          className={`inspection-chip ${kind === null ? "is-selected" : ""}`}
          onClick={() => {
            setKind(null);
            setDiagnosis(null);
            setPage(1);
          }}
        >
          全部类型
        </button>
        {data &&
          (Object.keys(data.kinds) as InspectionKind[]).map((key) => (
            <button
              key={key}
              type="button"
              className={`inspection-chip ${kind === key ? "is-selected" : ""}`}
              onClick={() => {
                setKind(key);
                setDiagnosis(null);
                setPage(1);
              }}
            >
              {data.kinds[key]}
              <span>{data.kind_counts[key] ?? 0}</span>
            </button>
          ))}
      </div>

      {kind === "knowledge_gap" && data && (
        <div className="inspection-kinds" role="group" aria-label="诊断结论">
          <button
            type="button"
            className={`inspection-chip ${diagnosis === null ? "is-selected" : ""}`}
            onClick={() => {
              setDiagnosis(null);
              setPage(1);
            }}
          >
            全部结论
          </button>
          {DIAGNOSIS_ORDER.filter((key) => data.diagnosis_counts[key]).map(
            (key) => (
              <button
                key={key}
                type="button"
                className={`inspection-chip is-diagnosis is-${key} ${diagnosis === key ? "is-selected" : ""}`}
                onClick={() => {
                  setDiagnosis(key);
                  setPage(1);
                }}
              >
                {data.diagnoses[key]}
                <span>{data.diagnosis_counts[key]}</span>
              </button>
            ),
          )}
          {data.diagnosis_counts.none ? (
            <button
              type="button"
              className={`inspection-chip ${diagnosis === "none" ? "is-selected" : ""}`}
              onClick={() => {
                setDiagnosis("none");
                setPage(1);
              }}
            >
              还没诊断<span>{data.diagnosis_counts.none}</span>
            </button>
          ) : null}
        </div>
      )}

      {status === "ignored" && data && (
        <div
          className="inspection-kinds"
          role="group"
          aria-label="无需处理的原因"
        >
          <button
            type="button"
            className={`inspection-chip ${reason === null ? "is-selected" : ""}`}
            onClick={() => {
              setReason(null);
              setPage(1);
            }}
          >
            全部原因
          </button>
          {(Object.keys(data.close_reasons) as InspectionCloseReason[])
            .filter((key) => data.reason_counts[key])
            .map((key) => (
              <button
                key={key}
                type="button"
                className={`inspection-chip ${reason === key ? "is-selected" : ""}`}
                onClick={() => {
                  setReason(key);
                  setPage(1);
                }}
              >
                {data.close_reasons[key]}
                <span>{data.reason_counts[key]}</span>
              </button>
            ))}
          {data.reason_counts.none ? (
            <button
              type="button"
              className={`inspection-chip ${reason === "none" ? "is-selected" : ""}`}
              onClick={() => {
                setReason("none");
                setPage(1);
              }}
            >
              未注明<span>{data.reason_counts.none}</span>
            </button>
          ) : null}
        </div>
      )}

      {loading && !data ? (
        <InspectionSkeleton />
      ) : data && data.items.length === 0 ? (
        <div className="inspection-empty">
          {status === "open" ? "没有待处理的问题。" : "没有符合条件的问题。"}
          {!lastRun && " 点击「立即巡检」开始第一次巡检。"}
        </div>
      ) : (
        <ul className="inspection-list">
          {data?.items.map((issue) => (
            <IssueRow
              key={issue.id}
              issue={issue}
              signals={data.signals}
              open={expanded.has(issue.id)}
              onToggle={() => toggle(issue.id)}
              onChanged={handleChanged}
              onToast={onToast}
            />
          ))}
        </ul>
      )}

      {data && data.total > data.page_size && (
        <div className="inspection-pager">
          <span>共 {data.total} 个问题</span>
          <button
            type="button"
            className="secondary-button"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            上一页
          </button>
          <span>
            {page} / {totalPages}
          </span>
          <button
            type="button"
            className="secondary-button"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            下一页
          </button>
        </div>
      )}
    </div>
  );
}
