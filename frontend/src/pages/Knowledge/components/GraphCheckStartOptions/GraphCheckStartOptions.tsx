import type { CheckStepName } from "../../../../types/api/graphChecks";
import type { LLMProfile } from "../../../../types/api/modelSettings";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { CHECK_INFO } from "../../utils/graphCheckOverview";

export function GraphCheckStartOptions({
  step,
  scope,
  setScope,
  sample,
  setSample,
  profiles,
  provider,
  setProvider,
  canEdit,
  busy,
  starting,
  hasItems,
  onStart,
  onSkip,
}: {
  step: CheckStepName;
  scope: "few" | "all";
  setScope: (scope: "few" | "all") => void;
  sample: number;
  setSample: (sample: number) => void;
  profiles: LLMProfile[];
  provider: string;
  setProvider: (provider: string) => void;
  canEdit: boolean;
  busy: boolean;
  starting: boolean;
  hasItems: boolean;
  onStart: () => void;
  onSkip: () => Promise<unknown>;
}) {
  const info = CHECK_INFO[step];
  return (
    <div className="gr-method">
      <p>{info.hint}</p>
      <p className="gc-example">例如：{info.example}</p>
      {step === "glean" && (
        <p className="gc-options">
          补抽范围：
          <label>
            <input
              type="radio"
              checked={scope === "few"}
              onChange={() => setScope("few")}
            />
            抽出很少的分片（0～1 个实体）
          </label>
          <label>
            <input
              type="radio"
              checked={scope === "all"}
              onChange={() => setScope("all")}
            />
            全部分片（调用次数接近重新抽取一次）
          </label>
        </p>
      )}
      {step === "relation" && (
        <p className="gc-options">
          另外从核对通过的关系里抽查：
          <select
            value={sample}
            onChange={(event) => setSample(Number(event.target.value))}
          >
            {[0, 5, 10, 20, 50, 100].map((value) => (
              <option key={value} value={value}>
                {value === 0 ? "不抽查" : `${value}%`}
              </option>
            ))}
          </select>
        </p>
      )}
      {profiles.length > 0 && (
        <p className="gc-options">
          AI 判断用的模型：
          <select
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
          >
            <option value="">和建图时一样</option>
            {profiles.map((item) => (
              <option key={item.provider} value={item.provider}>
                {item.provider} · {item.model}
                {item.is_active ? "（当前启用）" : ""}
              </option>
            ))}
          </select>
        </p>
      )}
      {canEdit && (
        <div className="gr-actions">
          <ConfirmPopover
            message="跳过这一步？不检查、不写入，直接到下一步。之后也可以回来开始检查。"
            confirmText="跳过"
            onConfirm={onSkip}
          >
            <button type="button" className="secondary-button" disabled={busy}>
              跳过这一步
            </button>
          </ConfirmPopover>
          <button
            type="button"
            className={`primary-button${starting ? " is-loading" : ""}`}
            disabled={busy}
            onClick={onStart}
          >
            {hasItems ? "重新检查" : "开始检查"}
          </button>
        </div>
      )}
    </div>
  );
}
