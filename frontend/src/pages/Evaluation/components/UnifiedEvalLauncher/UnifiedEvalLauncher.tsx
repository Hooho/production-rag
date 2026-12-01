import type { EvalConfigTemplate } from "../../../../types/api/evalTemplates";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { useUnifiedEvalLauncher } from "./useUnifiedEvalLauncher";
import { EvalTemplatePicker } from "./components/EvalTemplatePicker/EvalTemplatePicker";
import { EvalConfigurationEditor } from "./components/EvalConfigurationEditor/EvalConfigurationEditor";
import { EvalConfigurationQueue } from "./components/EvalConfigurationQueue/EvalConfigurationQueue";
import "../../styles/UnifiedEval.css";

export default function UnifiedEvalLauncher({
  onStarted,
  disabled,
  initialTemplate,
}: {
  onStarted: (id: string) => void;
  disabled: boolean;
  initialTemplate?: EvalConfigTemplate | null;
}) {
  const launcher = useUnifiedEvalLauncher({ onStarted, initialTemplate });
  const { data, loadError, loading, setReload, configs, dirty, launch, busy } =
    launcher;
  if (!data && loadError)
    return (
      <section className="unified-eval-launch">
        <p>评测配置暂时无法读取。</p>
        <button
          type="button"
          className={`secondary-button${loading ? " is-loading" : ""}`}
          disabled={loading}
          onClick={() => setReload((value) => value + 1)}
        >
          重试
        </button>
      </section>
    );
  if (!data)
    return (
      <LoadingSkeleton label="正在加载评测配置">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </LoadingSkeleton>
    );
  const model = { ...launcher, data };
  return (
    <section className="unified-eval-launch">
      <header>
        <strong>发起评测</strong>
        <span>最多 4 组 · 同一批题目和语料 · 开始时固定实际参数</span>
      </header>
      <EvalTemplatePicker model={model} />

      <div className="unified-eval-columns">
        <EvalConfigurationEditor model={model} />
        <EvalConfigurationQueue model={model} />
      </div>
      <footer>
        <span>已保存 {configs.length} 组；题目、语料由第一组统一选择。</span>
        <ConfirmPopover
          when={dirty}
          message="当前表单修改尚未加入本次运行，本次只运行右侧已加入的配置。是否继续？"
          confirmText="运行已加入配置"
          onConfirm={launch}
        >
          <button
            type="button"
            className={`primary-button${busy ? " is-loading" : ""}`}
            disabled={busy || disabled || !configs.length}
          >
            运行所选配置
          </button>
        </ConfirmPopover>
      </footer>
    </section>
  );
}
