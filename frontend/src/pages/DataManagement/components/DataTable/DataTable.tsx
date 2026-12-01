import { useEffect, useState } from "react";
import {
  deleteDataBatch,
  deleteDataRecord,
  listDataRecords,
} from "../../../../dao/businessData";
import type {
  DataAction,
  DataField,
  DataPage,
  DataRow,
  DataType,
} from "../../../../types/api/businessData";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import Table from "../../../../components/Table/Table";
import { Tag } from "../../../../components/Tag/Tag";
import { colorTone } from "../../../../utils/tags";
import type { ShowToast } from "../../../../types/toast";
import { GeneratePanel } from "../GeneratePanel/GeneratePanel";
import { RecordForm } from "../RecordForm/RecordForm";

// 表格里显示一个字段的值：引用字段显示名称，空值显示短横线，长文本截断。
function displayValue(row: DataRow, field: DataField) {
  const value = row[field.name];
  if (value === null || value === undefined || value === "") return "—";
  if (field.type === "ref") return String(row[`${field.name}_label`] ?? value);
  const text = String(value);
  if (field.type === "text" && text.length > 24) return text.slice(0, 24) + "…";
  // 状态类枚举以前直接输出文字，和普通字段混在一起不好扫读；有颜色配置时渲染成胶囊标签。
  const tone = field.tones?.[text];
  if (field.type === "enum" && tone)
    return (
      <Tag dot tone={colorTone(tone)}>
        {text}
      </Tag>
    );
  return text;
}

// 一种数据的列表：搜索、来源筛选、排序、分页，以及新增、编辑、删除、AI 生成入口。
export function DataTable({
  type,
  onToast,
}: {
  type: DataType;
  onToast: ShowToast;
}) {
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [sort, setSort] = useState("");
  const [direction, setDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<DataPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<DataRow | "new" | null>(null);
  const [generating, setGenerating] = useState(false);
  const can = (action: DataAction) => type.permissions.includes(action);
  const columns = type.fields.filter((field) => field.name !== "owner");

  async function reload() {
    setLoading(true);
    try {
      setData(
        await listDataRecords(type.key, {
          q: query,
          source,
          sort,
          direction,
          page,
        }),
      );
    } catch (reason) {
      onToast("error", (reason as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void reload();
  }, [query, source, sort, direction, page]);

  // 点击表头排序：同一列再次点击切换升降序。
  function toggleSort(name: string) {
    if (sort === name) {
      setDirection(direction === "asc" ? "desc" : "asc");
    } else {
      setSort(name);
      setDirection("asc");
    }
    setPage(1);
  }

  function search() {
    setPage(1);
    setQuery(keyword.trim());
  }

  async function remove(row: DataRow) {
    try {
      await deleteDataRecord(type.key, row.id);
      onToast("success", `已删除 ${row.id}`);
      await reload();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  async function removeBatch(batchId: string) {
    try {
      const result = await deleteDataBatch(type.key, batchId);
      onToast("success", `已删除这一批的 ${result.deleted} 条数据`);
      await reload();
    } catch (reason) {
      onToast("error", (reason as Error).message);
    }
  }

  return (
    <section className="data-section">
      <p className="data-hint">{type.description}</p>
      <div className="data-toolbar">
        <input
          className="data-search"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") search();
          }}
          placeholder={`搜索编号或${type.label}内容`}
        />
        <button
          type="button"
          className="secondary-button button-sm"
          onClick={search}
        >
          搜索
        </button>

        <div className="data-toolbar-actions">
          {can("create") && (
            <button
              type="button"
              className="secondary-button button-sm"
              onClick={() => setGenerating(true)}
            >
              ✦ AI 生成
            </button>
          )}
          {can("create") && (
            <button
              type="button"
              className="primary-button button-sm"
              onClick={() => setEditing("new")}
            >
              ＋ 手动录入
            </button>
          )}
        </div>
      </div>
      <Table
        className="data-table"
        size="compact"
        loading={loading}
        columnCount={columns.length + 3}
        empty={!!data && data.items.length === 0}
        pagination={{
          page,
          pageSize: data?.page_size ?? 20,
          total: data?.total ?? 0,
          onPageChange: setPage,
        }}
      >
        <thead>
          <tr>
            <th>
              <button type="button" onClick={() => toggleSort("id")}>
                编号
                {sort === "id" ? (direction === "asc" ? " ↑" : " ↓") : ""}
              </button>
            </th>
            {columns.map((field) => (
              <th key={field.name}>
                {field.type === "text" ? (
                  field.label
                ) : (
                  <button type="button" onClick={() => toggleSort(field.name)}>
                    {field.label}
                    {sort === field.name
                      ? direction === "asc"
                        ? " ↑"
                        : " ↓"
                      : ""}
                  </button>
                )}
              </th>
            ))}
            <th>来源</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {data?.items.map((row) => (
            <tr key={row.id}>
              <td className="data-id">{row.id}</td>
              {columns.map((field) => (
                <td
                  key={field.name}
                  title={
                    row[field.name] === null ? "" : String(row[field.name])
                  }
                >
                  {displayValue(row, field)}
                </td>
              ))}
              <td>
                {row.source === "ai" ? (
                  <Tag size="sm" tone="info" title={`批次 ${row.batch_id}`}>
                    AI
                  </Tag>
                ) : (
                  <Tag size="sm" outline plain>
                    手动
                  </Tag>
                )}
              </td>
              <td className="data-actions">
                {can("update") && (
                  <button
                    type="button"
                    className="secondary-button button-sm"
                    onClick={() => setEditing(row)}
                  >
                    编辑
                  </button>
                )}
                {can("delete") && (
                  <ConfirmPopover
                    danger
                    message={`删除${type.label} ${row.id}？删除后列表和问答里都不再出现（数据库保留记录，可由管理员恢复）。`}
                    confirmText="删除"
                    onConfirm={() => remove(row)}
                  >
                    <button type="button" className="delete-button">
                      删除
                    </button>
                  </ConfirmPopover>
                )}
                {can("delete") && row.source === "ai" && row.batch_id && (
                  <ConfirmPopover
                    danger
                    message="删除这一批 AI 生成的全部数据？"
                    confirmText="删除本批"
                    onConfirm={() => removeBatch(row.batch_id as string)}
                  >
                    <button
                      type="button"
                      className="delete-button"
                      title="删除同一次 AI 生成写入的全部数据"
                    >
                      删除本批
                    </button>
                  </ConfirmPopover>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      {editing && (
        <RecordForm
          type={type}
          row={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null);
            onToast("success", message);
            void reload();
          }}
        />
      )}
      {generating && (
        <GeneratePanel
          type={type}
          onClose={() => setGenerating(false)}
          onToast={onToast}
          onCommitted={() => {
            setGenerating(false);
            setSource("ai");
            setPage(1);
            void reload();
          }}
        />
      )}
    </section>
  );
}
