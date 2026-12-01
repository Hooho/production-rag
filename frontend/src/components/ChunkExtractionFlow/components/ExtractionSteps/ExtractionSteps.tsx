import type { ReactNode } from "react";

export type ExtractionStep = { title: string; status: string; body: ReactNode };

export function ExtractionSteps({ steps }: { steps: ExtractionStep[] }) {
  return (
    <ol className="extraction-steps" aria-label="分片抽取流程">
      {steps.map((step, index) => (
        <li key={step.title}>
          <span className="extraction-number" aria-hidden="true">
            {index + 1}
          </span>
          <strong className="extraction-step-title">{step.title}</strong>
          <span className="extraction-step-status">{step.status}</span>
          <div className="extraction-step-body">{step.body}</div>
        </li>
      ))}
    </ol>
  );
}
