import { authorizedFetch } from "./auth";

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

// 业务数据接口校验失败时除了总的原因，还按字段返回原因（errors），表单要把它们标在对应输入框上；
// 通用的 request 只保留 detail，所以这里单独处理。
export class DataRequestError extends Error {
  errors: Record<string, string>;
  constructor(message: string, errors: Record<string, string>) {
    super(message);
    this.errors = errors;
  }
}

async function dataRequest<T>(
  path: string,
  method = "GET",
  payload?: unknown,
): Promise<T> {
  const options: RequestInit = { method };
  if (payload !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(payload);
  }
  const response = await authorizedFetch(path, options);
  if (!response.ok) {
    const body = await response
      .json()
      .catch(() => ({ detail: response.statusText }));
    const detail =
      typeof body.detail === "string"
        ? body.detail
        : `请求失败：${response.status}`;
    throw new DataRequestError(detail, body.errors ?? {});
  }
  return response.json() as Promise<T>;
}

export function listDataTypes() {
  return dataRequest<{ types: DataType[] }>("/data/types");
}

export function listDataRecords(
  dataType: string,
  params: {
    q?: string;
    source?: string;
    sort?: string;
    direction?: "asc" | "desc";
    page?: number;
    pageSize?: number;
  },
) {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.source) query.set("source", params.source);
  if (params.sort) query.set("sort", params.sort);
  if (params.direction) query.set("direction", params.direction);
  query.set("page", String(params.page ?? 1));
  query.set("page_size", String(params.pageSize ?? 20));
  return dataRequest<DataPage>(`/data/${dataType}/records?${query.toString()}`);
}

export function listDataOptions(dataType: string, q = "") {
  return dataRequest<{ options: { id: string; label: string }[] }>(
    `/data/${dataType}/options?q=${encodeURIComponent(q)}`,
  );
}

export function createDataRecord(
  dataType: string,
  values: Record<string, DataValue>,
) {
  return dataRequest<{ id: string }>(`/data/${dataType}/records`, "POST", {
    values,
  });
}

export function updateDataRecord(
  dataType: string,
  id: string,
  values: Record<string, DataValue>,
) {
  return dataRequest<{ id: string }>(
    `/data/${dataType}/records/${encodeURIComponent(id)}`,
    "PATCH",
    { values },
  );
}

export function deleteDataRecord(dataType: string, id: string) {
  return dataRequest<{ id: string }>(
    `/data/${dataType}/records/${encodeURIComponent(id)}`,
    "DELETE",
  );
}

// AI 生成只返回预览，不写库；确认后调用 commitDataBatch 写入。
export function generateDataPreview(
  dataType: string,
  count: number,
  prompt: string,
) {
  return dataRequest<DataPreview>(`/data/${dataType}/generate`, "POST", {
    count,
    prompt,
  });
}

export function commitDataBatch(
  dataType: string,
  rows: Record<string, DataValue>[],
) {
  return dataRequest<{
    batch_id: string;
    created: string[];
    failed: {
      index: number;
      message: string;
      errors: Record<string, string>;
    }[];
  }>(`/data/${dataType}/batches`, "POST", { rows });
}

export function deleteDataBatch(dataType: string, batchId: string) {
  return dataRequest<{ deleted: number }>(
    `/data/${dataType}/batches/${encodeURIComponent(batchId)}`,
    "DELETE",
  );
}

export function getDataPermissions() {
  return dataRequest<{
    types: { key: string; label: string }[];
    permissions: DataPermissionRow[];
  }>("/admin/data-permissions");
}

export function saveDataPermission(payload: {
  group_id: string;
  data_type: string;
  read: boolean;
  create: boolean;
  update: boolean;
  delete: boolean;
}) {
  return dataRequest<DataPermissionRow>(
    "/admin/data-permissions",
    "PUT",
    payload,
  );
}
