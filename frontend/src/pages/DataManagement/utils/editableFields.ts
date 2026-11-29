import type { DataType } from "../../../types/api/businessData";

// 可以填写的字段：派生字段（如订单金额）由系统计算，不出现在表单里。
export function editableFields(type: DataType) {
  return type.fields.filter((field) => !field.derived);
}
