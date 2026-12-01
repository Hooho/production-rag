import type {
  GuardHealth,
  InjectionView,
} from "../../../../../../types/api/securitySamples";

const ACTION_LABELS = { log: "只记录", block: "拦截" };
// 第三层 guard 服务的状态。
const HEALTH_LABELS: Record<GuardHealth["status"], string> = {
  ready: "已就绪",
  loading: "正在下载或加载模型",
  failed: "模型加载失败",
  unreachable: "连不上 guard 服务",
  missing: "没有部署",
};

export function SecurityStatus({
  data,
  onNavigate,
}: {
  data: InjectionView;
  onNavigate: (path: string) => void;
}) {
  const settings = data.settings;
  return (
    <>
      <section className="sec-card sec-status sec-status-line">
        <h2>第一层 · 规则匹配</h2>
        <p>
          <b className={data.rules_enabled ? "sec-on" : "sec-off"}>
            {data.rules_enabled ? "已开启" : "已关闭"}
          </b>
          　写死的正则，认 4 类常见注入写法，命中直接拦截。三层都可以在{" "}
          <button
            type="button"
            className="link-text"
            onClick={() => onNavigate("/maintenance/rag")}
          >
            RAG 配置 › 安全检查
          </button>{" "}
          里单独开关。
        </p>
      </section>
      <section className="sec-card sec-status">
        <h2>第二层 · 攻击样本向量匹配</h2>
        <dl>
          <div>
            <dt>向量比对</dt>
            <dd>{settings.enabled ? "已开启" : "已关闭"}</dd>
          </div>
          <div>
            <dt>超过阈值时</dt>
            <dd>{ACTION_LABELS[settings.action]}</dd>
          </div>
          <div>
            <dt>相似度阈值</dt>
            <dd>{settings.threshold.toFixed(2)}</dd>
          </div>
          <div>
            <dt>样本</dt>
            <dd>
              {data.items.length} 条
              {data.candidates.length > 0 &&
                `，待确认 ${data.candidates.length} 条`}
            </dd>
          </div>
        </dl>
        <p>
          {settings.action === "log"
            ? "当前只记录不拦截：超过阈值的问题照常回答，处理过程和运行概览里能看到。先用下面的「误拦检查」确认阈值合适，再到「RAG 配置 › 安全检查」里改成拦截。"
            : "超过阈值的问题会直接拒绝处理，和规则拦截一样。"}{" "}
          <button
            type="button"
            className="link-text"
            onClick={() => onNavigate("/maintenance/rag")}
          >
            去设置
          </button>
        </p>
      </section>

      <section className="sec-card sec-status">
        <h2>第三层 · 注入检测模型</h2>
        <dl>
          <div>
            <dt>模型判断</dt>
            <dd>{data.model.enabled ? "已开启" : "已关闭"}</dd>
          </div>
          <div>
            <dt>判断为攻击时</dt>
            <dd>{ACTION_LABELS[data.model.action]}</dd>
          </div>
          <div>
            <dt>攻击概率阈值</dt>
            <dd>{data.model.threshold.toFixed(2)}</dd>
          </div>
          <div>
            <dt>guard 服务</dt>
            <dd className={`sec-health is-${data.model.health.status}`}>
              {HEALTH_LABELS[data.model.health.status] ??
                data.model.health.status}
            </dd>
          </div>
        </dl>
        <p>
          {data.model.health.model && <>模型：{data.model.health.model}。</>}
          {data.model.health.status === "missing"
            ? "没有设置 GUARD_URL，这一层会跳过。"
            : data.model.health.status === "failed"
              ? `${data.model.health.error ?? ""}。这一层会跳过，不影响问答。`
              : data.model.health.status === "loading"
                ? "第一次启动要下载模型，好了之后自动生效；在这之前这一层跳过。"
                : data.model.health.status === "unreachable"
                  ? "guard 容器没启动或网络不通，这一层会跳过。"
                  : "前两层没拦下的问题会交给它判断。"}{" "}
          <button
            type="button"
            className="link-text"
            onClick={() => onNavigate("/maintenance/rag")}
          >
            去设置
          </button>
        </p>
      </section>
    </>
  );
}
