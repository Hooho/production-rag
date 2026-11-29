import type {
  EvalScoringGroup,
  EvalScoringTarget,
} from "../../../../../../types/api/evalEvidence";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../../../components/LoadingSkeleton/LoadingSkeleton";
import { targetKey } from "../../scoringTargetKey";
import { ConfirmPopover } from "../../../../../../components/ConfirmPopover/ConfirmPopover";
import { EvidenceTargetTags } from "../../../EvidenceTargetTags/EvidenceTargetTags";
import { RelationEvidenceCards } from "../../../RelationEvidenceCards/RelationEvidenceCards";

export function ScoringRelationPicker({
  group,
  active,
  catalog,
  error,
  relationTab,
  setRelationTab,
  relationDocument,
  setRelationDocument,
  relationChunk,
  setRelationChunk,
  update,
  onClose,
}: {
  group?: EvalScoringGroup;
  active: number | null;
  catalog: EvalScoringTarget[] | null;
  error: string;
  relationTab: "select" | "selected";
  setRelationTab: (value: "select" | "selected") => void;
  relationDocument: string;
  setRelationDocument: (value: string) => void;
  relationChunk: string;
  setRelationChunk: (value: string) => void;
  update: (index: number, changes: Partial<EvalScoringGroup>) => void;
  onClose: () => void;
}) {
  return error ? (
    <p className="rg-muted">{error}</p>
  ) : !catalog ? (
    <LoadingSkeleton>
      <SkeletonBlock style={{ height: 100 }} />
    </LoadingSkeleton>
  ) : (
    <>
      <div className="sp-chunk-filters" role="group" aria-label="关系证据视图">
        <button
          type="button"
          className="secondary-button button-sm"
          aria-pressed={relationTab === "select"}
          onClick={() => setRelationTab("select")}
        >
          选择
        </button>
        <button
          type="button"
          className="secondary-button button-sm"
          aria-pressed={relationTab === "selected"}
          onClick={() => setRelationTab("selected")}
        >
          已选（{group?.relations?.length ?? 0} 条）
        </button>
      </div>
      {relationTab === "select" && (
        <>
          <div
            className="sp-chunk-filters"
            role="group"
            aria-label="筛选关系出处文档"
          >
            {["", ...new Set(group?.targets.map((target) => target.title))].map(
              (name) => (
                <button
                  key={name}
                  type="button"
                  className="secondary-button button-sm"
                  aria-pressed={relationDocument === name}
                  onClick={() => {
                    setRelationDocument(name);
                    const first = group?.targets.find(
                      (target) => !name || target.title === name,
                    );
                    setRelationChunk(first ? targetKey(first) : "");
                  }}
                >
                  {name || "全部文档"}
                </button>
              ),
            )}
          </div>
          <div
            className="sp-chunk-filters"
            role="group"
            aria-label="筛选关系出处分片"
          >
            {group?.targets
              .filter(
                (target) =>
                  !relationDocument || target.title === relationDocument,
              )
              .map((target) => (
                <button
                  key={targetKey(target)}
                  type="button"
                  className="secondary-button button-sm"
                  aria-pressed={relationChunk === targetKey(target)}
                  onClick={() => setRelationChunk(targetKey(target))}
                >
                  第 {target.position + 1} 片
                </button>
              ))}
          </div>
        </>
      )}
      {relationTab === "selected" && (
        <>
          {!group?.relations?.length && (
            <p className="rg-muted">尚未选择关系证据</p>
          )}
          <RelationEvidenceCards
            relations={(group?.relations ?? []).filter((relation) =>
              catalog.some(
                (target) =>
                  group?.targets.some(
                    (row) => targetKey(row) === targetKey(target),
                  ) &&
                  target.relations?.some(
                    (row) => row.relation_id === relation.relation_id,
                  ),
              ),
            )}
            selected={new Set(group?.relations?.map((row) => row.relation_id))}
            onToggle={(relation, checked) => {
              if (active === null || checked) return;
              update(active, {
                relations: group?.relations?.filter(
                  (row) => row.relation_id !== relation.relation_id,
                ),
              });
            }}
          />
        </>
      )}
      {relationTab === "select" &&
        group?.targets
          .filter((target) => targetKey(target) === relationChunk)
          .map((target) => {
            const current = catalog.find(
              (row) => targetKey(row) === targetKey(target),
            );
            const relations = current?.relations ?? [];
            return (
              <section key={targetKey(target)}>
                <strong>
                  第 {target.position + 1} 片 · {target.title}
                </strong>
                <EvidenceTargetTags
                  targets={[target]}
                  number={(active ?? 0) + 1}
                />
                {!relations.length && (
                  <p className="rg-muted">此分片没有生效的图谱关系</p>
                )}
                <RelationEvidenceCards
                  relations={relations}
                  selected={
                    new Set(group.relations?.map((row) => row.relation_id))
                  }
                  onToggle={(relation, checked) => {
                    if (active === null) return;
                    update(active, {
                      relations: checked
                        ? [...(group.relations ?? []), relation]
                        : (group.relations ?? []).filter(
                            (row) => row.relation_id !== relation.relation_id,
                          ),
                    });
                  }}
                />
              </section>
            );
          })}
      {relationTab === "selected" &&
        (group?.relations ?? [])
          .filter(
            (relation) =>
              !catalog.some(
                (target) =>
                  group?.targets.some(
                    (row) => targetKey(row) === targetKey(target),
                  ) &&
                  target.relations?.some(
                    (row) => row.relation_id === relation.relation_id,
                  ),
              ),
          )
          .map((relation) => (
            <div key={relation.relation_id}>
              <p>已选关系不在当前分片或生效图谱中，请重新选择。</p>
              <RelationEvidenceCards relations={[relation]} />
              <ConfirmPopover
                message="移除这条失效的关系证据？保存题目后生效。"
                confirmText="移除"
                danger
                onConfirm={() =>
                  active !== null &&
                  update(active, {
                    relations: group?.relations?.filter(
                      (row) => row.relation_id !== relation.relation_id,
                    ),
                  })
                }
              >
                <button type="button" className="delete-button button-sm">
                  移除失效关系
                </button>
              </ConfirmPopover>
            </div>
          ))}
      <button type="button" className="primary-button" onClick={onClose}>
        完成选择
      </button>
    </>
  );
}
