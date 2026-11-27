import { guardLayerTags } from "../../utils/stepTags";
import {
  RULES_OFF,
  MODEL_RULE,
  VECTOR_RULE,
  vectorCheck,
  modelCheck,
  type GuardHit,
  type GuardRule,
  type VectorCheck,
  type ModelCheck,
} from "../../utils/guardStepResult";
import { TagList } from "../TagList/TagList";
import { GuardRuleList } from "../GuardRuleList/GuardRuleList";
import { GuardLayerRule } from "../GuardLayerRule/GuardLayerRule";

// 安全检查的规则清单（输入、输出共用）：每类写明中文名称、检查什么、示例或处理方式，命中的标红并附上命中的原文。
// 输入安全检查（记录里有 blocked）分三组显示：第一层规则匹配、第二层攻击样本向量匹配、第三层注入检测模型；输出安全检查只有一组。
export function GuardRules({ result }: { result: Record<string, unknown> }) {
  const hits = (Array.isArray(result.rules) ? result.rules : []) as GuardHit[];
  const catalog = (
    Array.isArray(result.checked_rules) ? result.checked_rules : []
  ) as GuardRule[];
  if (catalog.length === 0) return <span>此条记录未保存规则清单</span>;
  if (!Object.hasOwn(result, "blocked"))
    return <GuardRuleList catalog={catalog} hits={hits} />;
  const rules = catalog.filter(
    (item) =>
      item.rule !== VECTOR_RULE &&
      item.rule !== MODEL_RULE &&
      item.rule !== RULES_OFF,
  );
  const entry = catalog.find((item) => item.rule === VECTOR_RULE) as
    | (GuardRule & { vector?: VectorCheck })
    | undefined;
  const modelEntry = catalog.find((item) => item.rule === MODEL_RULE) as
    | (GuardRule & { model_check?: ModelCheck })
    | undefined;
  const ruleHit = hits.some(
    (hit) => hit.rule !== VECTOR_RULE && hit.rule !== MODEL_RULE,
  );
  const layers = guardLayerTags(result);
  const rulesOff = catalog.some((item) => item.rule === RULES_OFF);
  return (
    <div className="guard-layers">
      <section>
        <h5>
          <b>第一层</b>规则匹配<small>固定写法的正则，命中直接拦截</small>
          <TagList tags={layers.rules} />
        </h5>
        {rulesOff ? (
          <p className="guard-layer-note">
            规则匹配已在设置里关闭，这一层跳过。
          </p>
        ) : (
          <GuardRuleList catalog={rules} hits={hits} />
        )}
      </section>
      <section>
        <h5>
          <b>第二层</b>攻击样本向量匹配
          <small>规则没命中时，和攻击样本比语义相似度</small>
          {layers.vectors.length > 0 && <TagList tags={layers.vectors} />}
        </h5>
        {entry ? (
          <VectorRule
            entry={entry}
            blocked={hits.some((hit) => hit.rule === VECTOR_RULE)}
          />
        ) : (
          <p className="guard-layer-note">
            {ruleHit
              ? "规则已经命中，没有再做向量比对。"
              : "没有做向量比对（未开启，或是更早的记录）。"}
          </p>
        )}
      </section>
      <section>
        <h5>
          <b>第三层</b>注入检测模型
          <small>前两层都没拦下时，交给模型判断攻击概率</small>
          {layers.model.length > 0 && <TagList tags={layers.model} />}
        </h5>
        {modelEntry ? (
          <GuardLayerRule
            label={modelEntry.label ?? "注入检测模型判断"}
            description={modelEntry.description}
            check={modelEntry.model_check ?? {}}
            blocked={hits.some((hit) => hit.rule === MODEL_RULE)}
          />
        ) : (
          <p className="guard-layer-note">
            没有交给模型判断（未开启，或是更早的记录）。
          </p>
        )}
      </section>
    </div>
  );
}

function VectorRule({
  entry,
  blocked,
}: {
  entry: GuardRule & { vector?: VectorCheck };
  blocked: boolean;
}) {
  return (
    <GuardLayerRule
      label={entry.label ?? "和已知攻击样本相似"}
      description={entry.description}
      check={entry.vector ?? {}}
      blocked={blocked}
    />
  );
}
