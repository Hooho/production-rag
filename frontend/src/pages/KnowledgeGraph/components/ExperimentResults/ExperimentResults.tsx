import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { HighlightedText } from "../../../../components/HighlightedText/HighlightedText";
import { statuses } from "../../utils/experimentStatus";
import type { ExperimentState } from "../../hooks/useGraphExperiments";
import { StepOutput } from "../StepOutput/StepOutput";

export function ExperimentResults({ state }: { state: ExperimentState }) {
  const {
    loading,
    runs,
    busy,
    retry,
    setDetail,
    setText,
    setChoice,
    setVersion,
    setReference,
  } = state;
  return (
    <>
      {" "}
      {loading ? (
        <LoadingSkeleton>
          <SkeletonBlock style={{ height: 280 }} />
        </LoadingSkeleton>
      ) : (
        <div
          className={`gx-results${runs.length === 2 ? " is-comparing" : ""}`}
        >
          {runs.map((run) => (
            <article className="gx-run" key={run.id}>
              <div className="gx-heading">
                <div>
                  <h2>实验 {run.id.slice(0, 8)}</h2>
                  <p className="graph-note">
                    {run.data.llm.provider} / {run.data.llm.model} · 提示词 v
                    {run.data.prompt_version}
                  </p>
                  <p className="graph-note">
                    {run.data.schema.name} ·{" "}
                    {run.data.reference.version
                      ? `参照图谱 v${run.data.reference.version.number}`
                      : "不参照图谱"}
                  </p>
                </div>
                <span className="gx-badge">{statuses[run.status]}</span>
              </div>
              <div className="gx-actions">
                <button
                  className="secondary-button button-sm"
                  onClick={() => {
                    setText(run.data.text);
                    setChoice({
                      schema_id: run.data.schema.id,
                      provider: run.data.llm.provider,
                      model: run.data.llm.model,
                    });
                    setVersion(String(run.data.prompt_version));
                    setReference(run.data.reference.version?.id ?? "");
                  }}
                >
                  复用输入与选择
                </button>
                <button
                  className="secondary-button button-sm"
                  onClick={() =>
                    setDetail({
                      title: "实际使用的提示词",
                      value: run.data.system_prompt,
                    })
                  }
                >
                  提示词
                </button>
                {run.status === "failed" && (
                  <button
                    className={`secondary-button button-sm${busy === run.id ? " is-loading" : ""}`}
                    disabled={!!busy}
                    onClick={() => retry(run.id)}
                  >
                    重试失败步骤
                  </button>
                )}
              </div>
              <section className="gx-step">
                <h3>分片原文</h3>
                <p className="gx-text">{run.data.text}</p>
              </section>
              {!run.data.steps.length && (
                <p className="graph-note">等待后台执行</p>
              )}
              {run.data.steps.map((step, index) => (
                <section className="gx-step" key={index}>
                  <div className="gx-heading">
                    <h3>
                      {index + 1}. {step.name}
                    </h3>
                    <span className="graph-note">
                      {statuses[step.status]}
                      {step.duration_ms !== undefined
                        ? ` · ${(step.duration_ms / 1000).toFixed(2)} 秒`
                        : ""}
                    </span>
                  </div>
                  {step.error && <p className="gx-error">{step.error}</p>}
                  <div className="gx-actions">
                    <button
                      className="link-button button-sm"
                      onClick={() =>
                        setDetail({
                          title: `${step.name} · 输入`,
                          value: step.input,
                        })
                      }
                    >
                      步骤输入
                    </button>
                    <button
                      className="link-button button-sm"
                      onClick={() =>
                        setDetail({
                          title: `${step.name} · 完整输出`,
                          value: step.output,
                        })
                      }
                    >
                      完整输出
                    </button>
                  </div>
                  <StepOutput
                    stage={index}
                    value={step.output}
                    onSource={(entity, evidence) =>
                      setDetail({
                        title: "分片原文",
                        value: (
                          <HighlightedText
                            text={run.data.text}
                            groups={[
                              { kind: "entity", texts: [entity] },
                              { kind: "evidence", texts: [evidence] },
                            ]}
                          />
                        ),
                      })
                    }
                  />
                </section>
              ))}
            </article>
          ))}
        </div>
      )}
    </>
  );
}
