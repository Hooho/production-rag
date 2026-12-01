import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import "./GraphExperiments.css";
import { useGraphExperiments } from "../../hooks/useGraphExperiments";
import { ExperimentForm } from "../../components/ExperimentForm/ExperimentForm";
import { ExperimentHistory } from "../../components/ExperimentHistory/ExperimentHistory";
import { ExperimentResults } from "../../components/ExperimentResults/ExperimentResults";

export function GraphExperiments() {
  const state = useGraphExperiments();
  const { detail, setDetail } = state;
  return (
    <div className="gx-page">
      <ExperimentForm state={state} />
      <ExperimentHistory state={state} />
      <ExperimentResults state={state} />
      <DetailDialog
        open={detail !== null}
        title={detail?.title ?? "详情"}
        onClose={() => setDetail(null)}
      >
        {detail &&
          (typeof detail.value === "string" ? (
            <pre className="gx-text">{detail.value}</pre>
          ) : detail.title === "分片原文" ? (
            (detail.value as React.ReactNode)
          ) : (
            <pre className="gx-text">
              {JSON.stringify(detail.value, null, 2)}
            </pre>
          ))}
      </DetailDialog>
    </div>
  );
}
