import type { TraceStep } from "../../../types/api/chat";
import type { StackTagItem } from "../components/StackTag/StackTag";
import { modelTags } from "./modelTags";

// 输入安全检查三层用到的组件：第一层正则；第二层向量模型 + LangGraph Store（样本库）+ 余弦相似度；第三层注入检测模型。
// 跳过的层（关闭、出错、前面已拦下）标签变淡。旧记录只有第一层，只显示正则。
export function guardLayerTags(result: Record<string, unknown>) {
  const catalog = (
    Array.isArray(result.checked_rules) ? result.checked_rules : []
  ) as Array<Record<string, unknown>>;
  const rulesOff = catalog.some((item) => item.rule === "rule_layer_off");
  const vector = catalog.find((item) => item.rule === "vector_similar")
    ?.vector as Record<string, unknown> | undefined;
  const judged = catalog.find((item) => item.rule === "model_judged")
    ?.model_check as Record<string, unknown> | undefined;
  const mute = (tag: StackTagItem, reason: string | null): StackTagItem =>
    reason ? { ...tag, muted: reason } : tag;
  const rules = [mute(ALGO("正则规则"), rulesOff ? "规则匹配已关闭" : null)];
  const vectorSkipped = !vector
    ? null
    : vector.error
      ? `跳过：${String(vector.error)}`
      : vector.score === null || vector.score === undefined
        ? "跳过：样本库为空"
        : null;
  const vectors = vector
    ? [
        mute(
          {
            kind: "model",
            variant: "embedding",
            label: String(vector.embedding_model || "向量模型"),
          },
          vectorSkipped,
        ),
        mute(LANGGRAPH("Store"), vectorSkipped),
        mute(ALGO("余弦相似度"), vectorSkipped),
      ]
    : [];
  const modelSkipped = !judged
    ? null
    : judged.skipped
      ? String(judged.skipped)
      : judged.error
        ? `跳过：${String(judged.error)}`
        : null;
  const model = judged
    ? [
        mute(
          {
            kind: "model",
            variant: "small",
            label:
              String(judged.model || "Llama-Prompt-Guard-2-86M")
                .split("/")
                .pop() ?? "注入检测模型",
          },
          modelSkipped,
        ),
      ]
    : [];
  return { rules, vectors, model };
}

function guardTags(result: Record<string, unknown>): StackTagItem[] {
  const layers = guardLayerTags(result);
  return [...layers.rules, ...layers.vectors, ...layers.model];
}

const LANGGRAPH = (name: string): StackTagItem => ({
  kind: "framework",
  variant: "langgraph",
  label: `LangGraph · ${name}`,
});
const LANGCHAIN = (name: string): StackTagItem => ({
  kind: "framework",
  variant: "langchain",
  label: `LangChain · ${name}`,
});
const STORE = (name: string): StackTagItem => ({ kind: "store", label: name });
const ALGO = (name: string): StackTagItem => ({ kind: "algo", label: name });

// 每一步用到的模型和组件，按处理顺序排列。从步骤结果推出来，旧记录也能显示。
export function stepTags(step: TraceStep): StackTagItem[] {
  const result = (step.result ?? {}) as Record<string, unknown>;
  const models = modelTags(result.model_called);
  const method = String(result.process_method ?? "");
  switch (step.id) {
    case "request":
      return method.startsWith("Agent")
        ? [ALGO("Agent 模式")]
        : [LANGGRAPH("StateGraph")];
    case "agent":
      return [
        ALGO("openai SDK"),
        ...models,
        ALGO("工具循环"),
        ALGO("引用检查"),
      ];
    case "memory_write":
      return [LANGCHAIN("SummarizationMiddleware"), STORE("PostgreSQL")];
    case "input_guard":
      return guardTags(result);
    case "memory":
      return [
        STORE("MySQL"),
        LANGGRAPH("Checkpointer"),
        ...(Array.isArray(result.long_term_memory) ? [LANGGRAPH("Store")] : []),
        ...(result.redis_short_term ? [STORE("Redis")] : []),
      ];
    case "intent": {
      const tags: StackTagItem[] = [];
      // 意图识别按「规则 → 本地小模型 → 大模型 → 规则兜底」逐环尝试，每一环都列出来；没被采纳的变淡。
      for (const item of (Array.isArray(result.trace)
        ? result.trace
        : []) as Array<Record<string, unknown>>) {
        const title = String(item.title ?? "");
        let tag: StackTagItem | null = null;
        if (item.stage === "rule") tag = ALGO("规则匹配");
        else if (item.stage === "small_model")
          tag = {
            kind: "model",
            variant: "small",
            label: title.replace(/^本地小模型\s*/, "") || "本地小模型",
          };
        else if (item.stage === "llm")
          tag = {
            kind: "model",
            variant: "llm",
            label: title.replace(/^大模型\s*/, "") || "大模型",
          };
        else if (item.stage === "fallback") tag = ALGO("规则兜底");
        if (tag)
          tags.push(
            item.accepted === false
              ? { ...tag, muted: `未采纳：${String(item.result ?? "")}` }
              : tag,
          );
      }
      return tags;
    }
    case "router":
      return [ALGO("路由规则")];
    case "query": {
      const llm = method.match(/通过 (.+?) 模型改写/);
      if (llm) return [{ kind: "model", variant: "llm", label: llm[1] }];
      return method.includes("规则") ? [ALGO("规则补全")] : [];
    }
    case "retrieval":
    case "retrieval_retry": {
      const embedding = models.filter((item) => item.variant === "embedding");
      const rerank = models.filter((item) => item.variant === "rerank");
      return [
        ...embedding,
        ALGO("BM25"),
        ALGO("RRF"),
        ...rerank,
        ALGO("阈值过滤"),
        STORE("Milvus"),
      ];
    }
    case "sufficiency":
      return models;
    case "context":
      return [LANGCHAIN("SummarizationMiddleware")];
    case "response":
      return [
        LANGCHAIN("Agent"),
        ...(models.length ? [LANGCHAIN("ChatOpenAI"), ...models] : []),
        ...(result.citation_check ? [ALGO("引用检查")] : []),
      ];
    case "order_tool":
      return [LANGCHAIN("Tool"), STORE("MySQL")];
    case "data_tool":
      return [
        LANGCHAIN("Tool"),
        ...models,
        ...(method.includes("规则") ? [ALGO("规则查询计划")] : []),
        STORE("MySQL"),
      ];
    case "greeting":
      return [ALGO("固定回答")];
    case "output_guard":
      return [ALGO("输出检查")];
    case "complete":
      return [STORE("MySQL"), STORE("PostgreSQL")];
    default:
      return models;
  }
}
