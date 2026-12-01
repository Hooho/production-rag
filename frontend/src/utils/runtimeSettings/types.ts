// now：之后的问答即时生效；new_docs：只影响之后上传的文档；judgement：会改变评测分数或巡检结论，改前改后不能直接比较。
export type Impact = "now" | "new_docs" | "judgement";
export type Meta = {
  label: string;
  unit?: string;
  step?: number;
  percent?: boolean;
  what: string;
  why?: string;
  effect?: string;
  when?: string;
  impact: Impact;
};
