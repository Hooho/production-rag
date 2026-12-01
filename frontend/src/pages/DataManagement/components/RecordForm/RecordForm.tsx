import { useState } from "react";
import {
  createDataRecord,
  DataRequestError,
  updateDataRecord,
} from "../../../../dao/businessData";
import type {
  DataRow,
  DataType,
  DataValue,
} from "../../../../types/api/businessData";
import { editableFields } from "../../utils/editableFields";
import { FieldInput } from "../FieldInput/FieldInput";

type Values = Record<string, DataValue>;

// 新增时的初始值：有默认值的字段先填好。编辑时用原记录的值。
function initialValues(type: DataType, row: DataRow | null) {
  const values: Values = {};
  for (const field of editableFields(type)) {
    if (row) {
      values[field.name] = row[field.name] ?? null;
    } else {
      values[field.name] = field.default ?? null;
    }
  }
  return values;
}

// 手动录入 / 编辑表单。编辑时只提交改过的字段；后端返回的字段错误显示在对应输入框下面。
export function RecordForm({
  type,
  row,
  onClose,
  onSaved,
}: {
  type: DataType;
  row: DataRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const [values, setValues] = useState<Values>(() => initialValues(type, row));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const original = initialValues(type, row);

  function change(name: string, value: DataValue) {
    setValues({ ...values, [name]: value });
    const rest = { ...errors };
    delete rest[name];
    setErrors(rest);
  }

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      if (row) {
        const changed: Values = {};
        for (const field of editableFields(type)) {
          if (values[field.name] !== original[field.name])
            changed[field.name] = values[field.name];
        }
        await updateDataRecord(type.key, row.id, changed);
        onSaved(`已保存 ${row.id}`);
      } else {
        const result = await createDataRecord(type.key, values);
        onSaved(`已新增${type.label} ${result.id}`);
      }
    } catch (reason) {
      if (reason instanceof DataRequestError) setErrors(reason.errors);
      setMessage((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="data-modal-backdrop" onClick={onClose}>
      <div
        className="data-modal"
        role="dialog"
        aria-label={row ? `编辑${type.label}` : `新增${type.label}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2>
            {row ? `编辑${type.label} ${row.id}` : `手动录入${type.label}`}
          </h2>
          <button
            type="button"
            className="data-close"
            onClick={onClose}
            aria-label="关闭"
          >
            ×
          </button>
        </header>
        <div className="data-form">
          {editableFields(type).map((field) => (
            <label
              key={field.name}
              className={field.type === "text" ? "data-form-wide" : ""}
            >
              <span>
                {field.label}
                {field.required && <em>*</em>}
              </span>
              <FieldInput
                field={field}
                value={values[field.name]}
                label={row ? String(row[`${field.name}_label`] ?? "") : ""}
                onChange={(value) => change(field.name, value)}
              />
              {errors[field.name] && (
                <small className="data-field-error">{errors[field.name]}</small>
              )}
            </label>
          ))}
          {type.fields
            .filter((field) => field.derived)
            .map((field) => (
              <p key={field.name} className="data-hint">
                {field.label}由系统根据其他字段自动计算，无需填写。
              </p>
            ))}
        </div>
        {message && <div className="data-form-error">{message}</div>}
        <footer>
          <button
            type="button"
            className="secondary-button button-sm"
            onClick={onClose}
          >
            取消
          </button>
          <button
            type="button"
            className="primary-button button-sm"
            disabled={busy}
            onClick={() => void submit()}
          >
            {busy ? "保存中…" : "保存"}
          </button>
        </footer>
      </div>
    </div>
  );
}
