// 字段和数据类型配置来自后端 app/business/definitions.py，页面上的表格列、表单和校验提示都按它生成。
export type DataAction = "read" | "create" | "update" | "delete";

export type DataField = {
  name: string;
  label: string;
  type: "string" | "text" | "int" | "float" | "enum" | "date" | "ref";
  required?: boolean;
  options?: string[];
  tones?: Record<string, string>;
  ref?: string;
  derived?: boolean;
  sensitive?: boolean;
  default?: string | number;
  min?: number;
  max?: number;
  max_length?: number;
};

export type DataType = {
  key: string;
  label: string;
  description: string;
  id_prefix: string;
  display: string;
  examples: string[];
  fields: DataField[];
  permissions: DataAction[];
};

export type DataValue = string | number | null;

export type DataRow = Record<string, DataValue> & {
  id: string;
  source: "manual" | "ai";
  batch_id: string | null;
  created_by: string;
  created: string;
};

export type DataPage = {
  items: DataRow[];
  total: number;
  page: number;
  page_size: number;
};

export type DataPreviewRow = {
  values: Record<string, DataValue>;
  labels: Record<string, string>;
  errors: Record<string, string>;
};

export type DataPreview = {
  rows: DataPreviewRow[];
  generator: "llm" | "template";
  note: string;
  label: string;
};

export type DataPermissionRow = {
  group_id: string;
  data_type: string;
  can_read: boolean;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
};
