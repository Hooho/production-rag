import { useState } from "react";
import {
  commitDataBatch,
  generateDataPreview,
} from "../../../../dao/businessData";
import type {
  DataPreview,
  DataType,
  DataValue,
} from "../../../../types/api/businessData";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import Table from "../../../../components/Table/Table";
import type { ShowToast } from "../../../../types/toast";
import { editableFields } from "../../utils/editableFields";
import { GeneratePreview } from "../GeneratePreview/GeneratePreview";

// AI 生成：填条数和描述 → 生成预览 → 在预览里修改或删除行 → 确认写入。
// 预览数据不会自动入库；写入时后端会重新校验每一行，不合格的行留在预览里并标出原因。
export function GeneratePanel({
  type,
  onClose,
  onToast,
  onCommitted,
}: {
  type: DataType;
  onClose: () => void;
  onToast: ShowToast;
  onCommitted: () => void;
}) {
  const [count, setCount] = useState(10);
  const [prompt, setPrompt] = useState("");
  const [preview, setPreview] = useState<DataPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fields = editableFields(type).filter((field) => field.name !== "owner");
  const validCount = preview
    ? preview.rows.filter((row) => Object.keys(row.errors).length === 0).length
    : 0;

  async function generate() {
    setBusy(true);
    setError("");
    // 重新生成时先清空旧预览，让等待状态显示真实的预览骨架，避免用户误以为旧数据就是本次结果。
    setPreview(null);
    try {
      setPreview(await generateDataPreview(type.key, count, prompt));
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function editCell(index: number, name: string, value: DataValue) {
    if (!preview) return;
    const rows = [...preview.rows];
    const errors = { ...rows[index].errors };
    delete errors[name];
    rows[index] = {
      ...rows[index],
      values: { ...rows[index].values, [name]: value },
      errors,
    };
    setPreview({ ...preview, rows });
  }

  function removeRow(index: number) {
    if (!preview) return;
    const rows = preview.rows.filter((_, position) => position !== index);
    setPreview({ ...preview, rows });
  }

  async function commit() {
    if (!preview) return;
    const valid = preview.rows.filter(
      (row) => Object.keys(row.errors).length === 0,
    );
    setBusy(true);
    setError("");
    try {
      const result = await commitDataBatch(
        type.key,
        valid.map((row) => row.values),
      );
      if (result.failed.length === 0) {
        onToast("success", `已写入 ${result.created.length} 条${type.label}`);
        onCommitted();
        return;
      }
      // 部分失败：成功的行移出预览，失败的行带着后端返回的原因留下，修改后可以再次写入。
      const remaining: DataPreview["rows"] = [];
      for (const failure of result.failed) {
        remaining.push({
          ...valid[failure.index],
          errors: Object.keys(failure.errors).length
            ? failure.errors
            : { _row: failure.message },
        });
      }
      const invalid = preview.rows.filter(
        (row) => Object.keys(row.errors).length > 0,
      );
      setPreview({ ...preview, rows: [...remaining, ...invalid] });
      onToast(
        "success",
        `已写入 ${result.created.length} 条，${result.failed.length} 条未通过校验`,
      );
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="data-modal-backdrop" onClick={onClose}>
      <div
        className="data-modal data-modal-wide"
        role="dialog"
        aria-label={`AI 生成${type.label}`}
        onClick={(event) => event.stopPropagation()}
      >
        <header>
          <h2>AI 生成{type.label}</h2>
          <button
            type="button"
            className="data-close"
            onClick={onClose}
            aria-label="关闭"
          >
            ×
          </button>
        </header>
        <div className="data-generate-form">
          <label>
            <span>条数</span>
            <input
              type="number"
              min={1}
              max={50}
              value={count}
              onChange={(event) =>
                setCount(
                  Math.max(1, Math.min(50, Number(event.target.value) || 1)),
                )
              }
            />
          </label>
          <label>
            <span>描述（可选）</span>
            <input
              value={prompt}
              maxLength={500}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder={
                type.key === "products"
                  ? "例如：数码类商品，价格 100～3000"
                  : `例如：生成一些${type.label}，内容尽量多样`
              }
            />
          </label>
          <button
            type="button"
            className="primary-button button-sm"
            disabled={busy}
            onClick={() => void generate()}
          >
            {busy && !preview ? "生成中…" : preview ? "重新生成" : "生成预览"}
          </button>
        </div>
        <p className="data-hint">
          引用字段（如订单的客户、商品）由系统从已有数据中挑选，金额、日期、编号等由代码计算，模型只负责生成内容字段。生成的数据需要你确认后才会写入。
        </p>
        {error && <div className="data-form-error">{error}</div>}
        {busy && !preview && (
          <LoadingSkeleton
            className="data-preview-skeleton"
            label="正在生成数据预览"
          >
            <SkeletonBlock className="skeleton-line-short" />
            <Table
              loading
              columnCount={type.fields.length + 1}
              className="data-table"
            />
          </LoadingSkeleton>
        )}
        {preview && (
          <GeneratePreview
            preview={preview}
            fields={fields}
            validCount={validCount}
            onEdit={editCell}
            onRemove={removeRow}
          />
        )}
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
            disabled={busy || !preview || validCount === 0}
            onClick={() => void commit()}
          >
            确认写入 {validCount} 条
          </button>
        </footer>
      </div>
    </div>
  );
}
