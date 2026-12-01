import type { ReactNode } from "react";

export function DocumentGraphPaged({
  page,
  total,
  size,
  onPage,
  children,
}: {
  page: number;
  total: number;
  size: number;
  onPage: (page: number) => void;
  children: ReactNode;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <>
      {children}
      {total === 0 && <div className="graph-empty">没有符合条件的记录</div>}
      <div className="graph-pager">
        共 {total} 条 · 第 {page} / {pages} 页
        <button
          className="secondary-button button-sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          ‹
        </button>
        <button
          className="secondary-button button-sm"
          disabled={page >= pages}
          onClick={() => onPage(page + 1)}
        >
          ›
        </button>
      </div>
    </>
  );
}
