import { useEffect, useState } from "react";
import { listDataOptions } from "../../../../dao/businessData";
import type { DataField, DataValue } from "../../../../types/api/businessData";

// 按字段类型渲染输入控件：枚举用下拉框，日期用日期选择，引用字段用可搜索的下拉框（不能手填编号）。
export function FieldInput({
  field,
  value,
  label,
  onChange,
}: {
  field: DataField;
  value: DataValue;
  label: string;
  onChange: (value: DataValue) => void;
}) {
  const text = value === null || value === undefined ? "" : String(value);
  if (field.type === "enum") {
    return (
      <select
        value={text}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">{field.required ? "请选择" : "（空）"}</option>
        {field.options?.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }
  if (field.type === "ref" && field.ref)
    return (
      <RefSelect
        refType={field.ref}
        value={text}
        label={label}
        required={Boolean(field.required)}
        onChange={onChange}
      />
    );
  if (field.type === "text")
    return (
      <textarea
        rows={3}
        value={text}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  if (field.type === "date")
    return (
      <input
        type="date"
        value={text}
        onChange={(event) => onChange(event.target.value || null)}
      />
    );
  if (field.type === "int" || field.type === "float") {
    return (
      <input
        type="number"
        step={field.type === "int" ? 1 : 0.01}
        min={field.min}
        max={field.max}
        value={text}
        onChange={(event) =>
          onChange(
            event.target.value === "" ? null : Number(event.target.value),
          )
        }
      />
    );
  }
  return (
    <input
      value={text}
      maxLength={field.max_length}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}

// 引用字段的下拉框：输入关键字从后端搜索（按编号或名称），只能从已有数据里选。
function RefSelect({
  refType,
  value,
  label,
  required,
  onChange,
}: {
  refType: string;
  value: string;
  label: string;
  required: boolean;
  onChange: (value: DataValue) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const [options, setOptions] = useState<{ id: string; label: string }[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      listDataOptions(refType, keyword)
        .then((result) => setOptions(result.options))
        .catch(() => setOptions([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [keyword, refType]);

  // 当前值不在搜索结果里时也要显示，否则编辑时下拉框会变成"请选择"。
  const shown = [...options];
  if (value && !shown.some((option) => option.id === value))
    shown.unshift({ id: value, label: label || value });
  return (
    <div className="data-ref">
      <input
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
        placeholder="搜索编号或名称"
      />
      <select
        value={value}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">{required ? "请选择" : "（空）"}</option>
        {shown.map((option) => (
          <option key={option.id} value={option.id}>
            {option.id} · {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
