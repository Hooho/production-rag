import { Clamp } from "../../../../components/Clamp/Clamp";
import { Fragment } from "react";
import { stepResultText, stepResultValue } from "../../utils/documentTrace";
import { formatResultLabel } from "../../../../utils/formatResultLabel";

export function DocumentStepResult({
  result,
}: {
  result: Record<string, unknown>;
}) {
  return (
    <Clamp text={stepResultText(result)}>
      <span>
        {Object.entries(result).map(([key, value], index) => (
          <Fragment key={key}>
            {index > 0 && " · "}
            <strong>{formatResultLabel(key)}</strong>：
            {stepResultValue(key, value)}
          </Fragment>
        ))}
      </span>
    </Clamp>
  );
}
