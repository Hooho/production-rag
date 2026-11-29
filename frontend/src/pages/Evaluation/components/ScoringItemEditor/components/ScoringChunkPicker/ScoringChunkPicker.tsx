import type {
  EvalScoringGroup,
  EvalScoringTarget,
} from "../../../../../../types/api/evalEvidence";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import { targetKey } from "../../scoringTargetKey";
import { useEffect, useRef } from "react";
import { useToast } from "../../../../../../components/Toast/Toast";
import { foldText } from "../../../../../../utils/evidenceRanges";
import { EvidenceTargetTags } from "../../../EvidenceTargetTags/EvidenceTargetTags";

const PAGE_SIZE = 10;

export function ScoringChunkPicker({
  group,
  active,
  catalog,
  error,
  search,
  setSearch,
  title,
  setTitle,
  page,
  setPage,
  update,
  onClose,
}: {
  group?: EvalScoringGroup;
  active: number | null;
  catalog: EvalScoringTarget[] | null;
  error: string;
  search: string;
  setSearch: (value: string) => void;
  title: string;
  setTitle: (value: string) => void;
  page: number;
  setPage: (value: number) => void;
  update: (index: number, changes: Partial<EvalScoringGroup>) => void;
  onClose: () => void;
}) {
  const toast = useToast();
  const options = useRef<HTMLDivElement>(null);
  const chosen = new Set(group?.targets.map(targetKey));
  const needle = foldText(search).toLowerCase();
  // 搜索框里输入的内容：打开原文时高亮出来，省得在一大片正文里找。
  const searchTerms = search.trim() ? [search.trim()] : [];
  const filtered = (catalog ?? []).filter(
    (target) =>
      (!title || target.title === title) &&
      (!needle ||
        foldText(`${target.position + 1} ${target.quote}`)
          .toLowerCase()
          .includes(needle)),
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );
  useEffect(() => {
    if (options.current) options.current.scrollTop = 0;
  }, [currentPage]);
  return (
    <>
      <div className="sp-chunk-filters">
        <select
          aria-label="筛选书籍"
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setPage(1);
          }}
        >
          <option value="">全部书籍</option>
          {[...new Set((catalog ?? []).map((target) => target.title))].map(
            (name) => (
              <option key={name}>{name}</option>
            ),
          )}
        </select>
        <input
          aria-label="搜索分片"
          placeholder="搜索分片编号或正文"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>
      {error ? (
        <p className="rg-muted">{error}</p>
      ) : !catalog ? (
        <LoadingSkeleton>
          <SkeletonBlock style={{ height: 100 }} />
        </LoadingSkeleton>
      ) : (
        <div className="sp-chunk-options" ref={options}>
          {!filtered.length && <p className="rg-muted">没有符合条件的分片</p>}
          {visible.map((target) => (
            <div className="sp-chunk-option" key={targetKey(target)}>
              <label>
                <input
                  type="checkbox"
                  checked={chosen.has(targetKey(target))}
                  onChange={(event) => {
                    if (active === null || !group) return;
                    if (
                      !event.target.checked &&
                      group.relations?.some((relation) =>
                        catalog
                          ?.find((row) => targetKey(row) === targetKey(target))
                          ?.relations?.some(
                            (row) => row.relation_id === relation.relation_id,
                          ),
                      )
                    ) {
                      toast(
                        "error",
                        "请先在关系证据分支移除该分片的已选关系，再取消分片",
                      );
                      return;
                    }
                    update(active, {
                      targets: event.target.checked
                        ? [...group.targets, target]
                        : group.targets.filter(
                            (item) => targetKey(item) !== targetKey(target),
                          ),
                    });
                  }}
                />
                <span>
                  <strong>
                    第 {target.position + 1} 片 · {target.title}
                  </strong>
                  <small>
                    {target.quote.slice(0, 140)}
                    {target.quote.length > 140 ? "…" : ""}
                  </small>
                </span>
              </label>
              <EvidenceTargetTags
                targets={[target]}
                number={(active ?? 0) + 1}
                buttonLabel="查看详情"
                highlight={searchTerms}
              />
            </div>
          ))}
        </div>
      )}
      {catalog && !error && (
        <nav className="sp-chunk-pagination" aria-label="分片分页">
          <span className="rg-muted">
            共 {filtered.length} 片 · 每页 {PAGE_SIZE} 片
          </span>
          <div className="sp-chunk-page-controls">
            <button
              type="button"
              className="secondary-button"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              上一页
            </button>
            <select
              className="sp-chunk-page-select"
              aria-label="跳转页码"
              value={currentPage}
              onChange={(event) => setPage(Number(event.target.value))}
            >
              {Array.from({ length: pageCount }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  第 {i + 1} / {pageCount} 页
                </option>
              ))}
            </select>
            <button
              type="button"
              className="secondary-button"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              下一页
            </button>
          </div>
        </nav>
      )}
      <div className="rg-buttons sp-chunk-footer">
        <span className="rg-muted">已选 {group?.targets.length ?? 0} 片</span>
        <button type="button" className="primary-button" onClick={onClose}>
          完成选择
        </button>
      </div>
    </>
  );
}
