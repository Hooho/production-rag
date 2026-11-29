import type {
  DataField,
  DataPreview,
  DataValue,
} from "../../../../types/api/businessData";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import Table from "../../../../components/Table/Table";
import { Tag } from "../../../../components/Tag/Tag";
import { FieldInput } from "../FieldInput/FieldInput";

export function GeneratePreview({
  preview,
  fields,
  validCount,
  onEdit,
  onRemove,
}: {
  preview: DataPreview;
  fields: DataField[];
  validCount: number;
  onEdit: (index: number, name: string, value: DataValue) => void;
  onRemove: (index: number) => void;
}) {
  return (
    <>
      <div className="data-preview-meta">
        {preview.generator === "llm" ? (
          <Tag size="sm" tone="info">
            大模型生成
          </Tag>
        ) : (
          <Tag size="sm" outline plain>
            本地模板
          </Tag>
        )}
        {preview.note && <span className="data-hint">{preview.note}</span>}
        <span className="data-hint">
          共 {preview.rows.length} 行，{validCount} 行可写入
        </span>
      </div>
      <Table
        containerProps={{ className: "data-table-wrap data-preview" }}
        className="data-table"
      >
        <thead>
          <tr>
            <th>#</th>
            {fields.map((field) => (
              <th key={field.name}>{field.label}</th>
            ))}
            <th />
          </tr>
        </thead>
        <tbody>
          {preview.rows.map((row, index) => {
            const invalid = Object.keys(row.errors).length > 0;
            return (
              <tr key={index} className={invalid ? "data-invalid" : ""}>
                <td>{index + 1}</td>
                {fields.map((field) => (
                  <td key={field.name}>
                    {field.type === "ref" ? (
                      <span
                        className="data-ref-label"
                        title={String(row.values[field.name] ?? "")}
                      >
                        {row.values[field.name]
                          ? `${row.labels[field.name] ?? ""}（${row.values[field.name]}）`
                          : "—"}
                      </span>
                    ) : (
                      <FieldInput
                        field={field}
                        value={row.values[field.name] ?? null}
                        label=""
                        onChange={(value) => onEdit(index, field.name, value)}
                      />
                    )}
                    {row.errors[field.name] && (
                      <small className="data-field-error">
                        {row.errors[field.name]}
                      </small>
                    )}
                  </td>
                ))}
                <td>
                  <ConfirmPopover
                    danger
                    message="移除这一行？导入时就不会写入这一行。"
                    confirmText="移除"
                    onConfirm={() => onRemove(index)}
                  >
                    <button type="button" className="delete-button">
                      移除
                    </button>
                  </ConfirmPopover>
                  {row.errors._row && (
                    <small className="data-field-error">
                      {row.errors._row}
                    </small>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </>
  );
}
