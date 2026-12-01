import { useEffect, useState } from "react";
import { listDataTypes } from "../../dao/businessData";
import type { DataType } from "../../types/api/businessData";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../components/LoadingSkeleton/LoadingSkeleton";
import Table from "../../components/Table/Table";
import type { ShowToast } from "../../types/toast";
import { DataTable } from "./components/DataTable/DataTable";
import "./DataManagement.css";
import "./components/DataTable/DataTable.css";
import "./DataPanels.css";
import "./components/GeneratePanel/GeneratePanel.css";

// 业务数据页：每种业务数据一个 Tab，只显示当前用户有查看权限的类型。
// 表格列、表单、按钮都按后端返回的字段配置和权限生成，新增一种数据不用改这个页面。
export default function DataManagement({ onToast }: { onToast: ShowToast }) {
  const [types, setTypes] = useState<DataType[] | null>(null);
  const [active, setActive] = useState("");

  useEffect(() => {
    listDataTypes()
      .then((result) => {
        setTypes(result.types);
        if (result.types.length > 0) setActive(result.types[0].key);
      })
      .catch((reason: Error) => {
        setTypes([]);
        onToast("error", reason.message);
      });
  }, []);

  const current = types?.find((item) => item.key === active) ?? null;
  return (
    <div className="data-page">
      <header className="topbar">
        <div>
          <h1>业务数据</h1>
          <p className="data-subtitle">
            录入和维护业务数据；有权限的数据也可以直接在知识问答里用自然语言查询。
          </p>
        </div>
      </header>
      {types === null && <DataTypesSkeleton />}
      {types !== null && types.length === 0 && (
        <div className="data-empty">
          你还没有任何业务数据的查看权限，请联系管理员在「设置 →
          数据权限」中为你所在的部门开通。
        </div>
      )}
      {types !== null && types.length > 0 && (
        <div className="document-detail-tabs data-tabs" role="tablist">
          {types.map((item) => (
            <button
              key={item.key}
              role="tab"
              aria-selected={item.key === active}
              className={item.key === active ? "active" : ""}
              onClick={() => setActive(item.key)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {current && (
        <DataTable key={current.key} type={current} onToast={onToast} />
      )}
    </div>
  );
}

// 数据类型首次读取时预留标题、页签和表格轮廓；原来的“加载中…”会让页面从一行文字突然跳成完整表格。
function DataTypesSkeleton() {
  return (
    <LoadingSkeleton className="data-types-skeleton" label="正在加载数据类型">
      <SkeletonBlock className="skeleton-line" />
      <div className="data-tabs-skeleton">
        <SkeletonBlock />
        <SkeletonBlock />
        <SkeletonBlock />
      </div>
      <DataTableSkeleton columns={5} />
    </LoadingSkeleton>
  );
}

// 表格查询和筛选期间保持列宽与行高的占位结构，避免用一行“加载中…”替换整张表。
function DataTableSkeleton({ columns }: { columns: number }) {
  return (
    <Table
      loading
      columnCount={columns}
      className="data-table data-skeleton-table"
    />
  );
}
