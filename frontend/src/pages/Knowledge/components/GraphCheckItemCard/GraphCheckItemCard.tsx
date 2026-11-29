import { useState } from "react";
import type {
  CheckJudgment,
  CheckStepName,
} from "../../../../types/api/graphChecks";
import { Tag } from "../../../../components/Tag/Tag";
import { CHECK_INFO } from "../../utils/graphCheckOverview";
import {
  text,
  type Decision,
  type Item,
  type ShowOriginal,
} from "./checkItemDisplay";
import {
  CheckItemSource,
  itemTitle,
} from "./components/CheckItemSource/CheckItemSource";
import { CheckItemJudgment } from "./components/CheckItemJudgment/CheckItemJudgment";

export function GraphCheckItemCard({
  step,
  item,
  judgment,
  decision,
  editable,
  busy,
  onOriginal,
  onDecide,
}: {
  step: CheckStepName;
  item: Item;
  judgment?: CheckJudgment;
  decision?: Decision;
  editable: boolean;
  busy: boolean;
  onOriginal: ShowOriginal;
  onDecide: (
    decision: "accept" | "reject" | null,
    edit?: Record<string, unknown> | null,
  ) => void;
}) {
  const info = CHECK_INFO[step];
  const value = judgment?.decision ?? {};
  const [edit, setEdit] = useState<Record<string, unknown> | null>(
    decision?.edit ?? null,
  );
  return (
    <article className={`gr-card gc-card${value.suggest ? " is-merge" : ""}`}>
      <header className="gr-card-head">
        {itemTitle(step, item)}
        {judgment?.status === "failed" && (
          <Tag size="sm" tone="danger" title={judgment.error}>
            判断失败
          </Tag>
        )}
        {judgment?.status === "completed" && (
          <Tag size="sm" tone={value.suggest ? "info" : "neutral"}>
            {value.suggest
              ? `AI 建议：${info.accept}`
              : `AI 建议：${info.reject}`}
          </Tag>
        )}
      </header>
      <CheckItemSource
        step={step}
        item={item}
        onOriginal={onOriginal}
        value={value}
      />
      {judgment?.status === "completed" && (
        <div className="gc-judgment">
          <CheckItemJudgment
            step={step}
            item={item}
            value={value}
            edit={edit}
            setEdit={setEdit}
            editable={editable}
          />
          {value.reason && (
            <p className="gr-reason">理由：{text(value.reason)}</p>
          )}
        </div>
      )}
      {(editable || decision) && (
        <div className="gc-decide">
          {decision ? (
            <>
              <Tag
                size="sm"
                tone={decision.decision === "accept" ? "info" : "neutral"}
              >
                {decision.decision === "accept"
                  ? `已决定：${info.accept}`
                  : `已决定：${info.reject}`}
              </Tag>
              {editable && (
                <button
                  type="button"
                  className="link-button"
                  disabled={busy}
                  onClick={() => onDecide(null)}
                >
                  撤销
                </button>
              )}
            </>
          ) : (
            editable && (
              <>
                <button
                  type="button"
                  className="secondary-button button-sm"
                  disabled={busy}
                  onClick={() => onDecide("reject")}
                >
                  {info.reject}
                </button>
                <button
                  type="button"
                  className="primary-button button-sm"
                  disabled={
                    busy ||
                    (step === "type" && !edit?.type && !value.type) ||
                    (step === "split" && !edit?.groups && !value.split) ||
                    (step === "glean" && judgment?.status !== "completed")
                  }
                  onClick={() => onDecide("accept", edit)}
                >
                  {info.accept}
                </button>
              </>
            )
          )}
        </div>
      )}
    </article>
  );
}
