import { huePicker } from "../../../utils/hues";

export const TOOL_LABELS: Record<string, string> = {
  search_knowledge: "知识库检索",
  read_context: "读前后文",
  lookup_order: "订单查询",
  query_data: "业务数据",
};
// 工具颜色：按出现顺序分配色相（预设色相见 hues.ts，和专项题目的类型标签共用）。已有的 4 个工具先占前 4 个，之后新出现的工具依次往后排。
export const toolHue = huePicker([
  "search_knowledge",
  "read_context",
  "lookup_order",
  "query_data",
]);

export const STOP_LABELS: Record<string, string> = {
  answered: "模型认为资料够了，自己结束",
  budget: "工具调用次数用完，程序要求直接回答",
  timeout: "处理时间到上限，程序要求直接回答",
  model_error: "模型调用失败",
  demo: "演示模式，没有调用模型",
};
export const STATUS_LABELS: Record<string, string> = {
  ok: "已执行",
  error: "执行出错",
  duplicate: "重复调用，未执行",
  skipped: "超出预算，未执行",
};
export const REASON_LABELS: Record<string, string> = {
  no_citation: "回答里没有资料编号",
  unknown_source: "引用了不存在的编号",
  invented_marker: "有不是资料编号的方括号标记",
};
