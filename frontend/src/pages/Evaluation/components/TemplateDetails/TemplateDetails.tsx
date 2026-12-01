import type { EvalConfigTemplate } from "../../../../types/api/evalTemplates";
import { paramsSummary } from "../../utils/evaluationParams";
import "../EvalParamsPanel/EvalParams.css";
import layout from "../EvalConfigTemplates/EvalConfigTemplates.module.css";
import styles from "./TemplateDetails.module.css";

export function TemplateDetails({ item }: { item: EvalConfigTemplate }) {
  return (
    <tr id={`template-detail-${item.id}`}>
      <td colSpan={7} className={layout["eval-template-detail-cell"]}>
        <div className={styles["eval-template-details"]}>
          <section>
            <h3>题目与语料</h3>
            <dl>
              <dt>题目来源</dt>
              <dd>
                {item.suite_names?.length
                  ? item.suite_names.join("、")
                  : {
                      dev: "开发集",
                      holdout: "留出集",
                      all: "全部已审核题目",
                    }[item.config.split ?? "dev"]}
              </dd>
              <dt>评测语料</dt>
              <dd>{item.corpus_names?.join("、") || "未选择语料"}</dd>
            </dl>
          </section>
          <section>
            <h3>模型与提示词</h3>
            <dl>
              <dt>大模型</dt>
              <dd>
                {item.config.params.llm
                  ? `${item.config.params.llm.provider} · ${item.config.params.llm.model ?? "默认模型"}`
                  : "跟随系统"}
              </dd>
              <dt>评审模型</dt>
              <dd>
                {item.config.params.judge
                  ? `${item.config.params.judge.provider} · ${item.config.params.judge.model ?? "默认模型"}`
                  : "跟随回答模型"}
              </dd>
            </dl>
            {paramsSummary({
              prompts: item.config.params.prompts,
            }).map((text) => (
              <p key={text}>{text}</p>
            ))}
            {!Object.keys(item.config.params.prompts ?? {}).length && (
              <p>提示词版本跟随系统</p>
            )}
          </section>
          <section>
            <h3>运行参数</h3>
            {paramsSummary({
              settings: item.config.params.settings,
            }).length ? (
              paramsSummary({
                settings: item.config.params.settings,
              }).map((text) => <p key={text}>{text}</p>)
            ) : (
              <p>全部跟随系统</p>
            )}
            <small>未单独设置的参数跟随系统，实际值在评测启动时固定。</small>
          </section>
        </div>
      </td>
    </tr>
  );
}
