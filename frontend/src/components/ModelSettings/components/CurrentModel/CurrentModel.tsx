import type { LLMSettings } from "../../../../types/api/modelSettings";
import { findProvider } from "../../providers";

export function CurrentModel({ current }: { current: LLMSettings | null }) {
  return (
    <>
      {current && (
        <section className="settings-current">
          <div>
            <span>当前模型</span>
            <strong>
              {findProvider(current.provider).name} · {current.model}
            </strong>
          </div>
          <div>
            <span>服务地址</span>
            <code>{current.base_url}</code>
          </div>
          <div>
            <span>API Key</span>
            <code>{current.api_key_masked || "未设置"}</code>
          </div>
          <div>
            <span>配置来源</span>
            <strong>
              {current.source === "settings" ? "页面上保存的配置" : ".env 文件"}
            </strong>
          </div>
        </section>
      )}
      {current?.model_mode === "demo" && (
        <div className="settings-warning">
          当前为演示模式（MODEL_MODE=demo），问答不会调用大模型。配置可以先保存和测试；要真正启用，请把
          .env 中的 MODEL_MODE 改为 openai 并重启服务。
        </div>
      )}
    </>
  );
}
