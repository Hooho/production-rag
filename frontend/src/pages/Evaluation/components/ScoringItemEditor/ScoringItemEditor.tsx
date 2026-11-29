import { useEffect, useState } from "react";
import { listEvalTargetChunks } from "../../../../dao/evalEvidence";
import type {
  EvalScoringGroup,
  EvalScoringTarget,
} from "../../../../types/api/evalEvidence";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import { ConfirmPopover } from "../../../../components/ConfirmPopover/ConfirmPopover";
import { EvidenceTargetTags } from "../EvidenceTargetTags/EvidenceTargetTags";

import "../Special/Special.css";
import { RelationEvidenceList } from "../RelationEvidenceCards/RelationEvidenceCards";
import { errorText, useToast } from "../../../../components/Toast/Toast";
import { ScoringRelationPicker } from "./components/ScoringRelationPicker/ScoringRelationPicker";
import { ScoringChunkPicker } from "./components/ScoringChunkPicker/ScoringChunkPicker";

import { targetKey } from "./scoringTargetKey";

export function ScoringItemEditor({
  groups,
  onChange,
}: {
  groups: EvalScoringGroup[];
  onChange: (value: EvalScoringGroup[]) => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"chunks" | "relations">("chunks");
  const [relationTab, setRelationTab] = useState<"select" | "selected">(
    "select",
  );
  const [relationDocument, setRelationDocument] = useState("");
  const [relationChunk, setRelationChunk] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [catalog, setCatalog] = useState<EvalScoringTarget[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [page, setPage] = useState(1);
  const needsCatalog =
    active !== null || groups.some((group) => group.relations?.length);
  useEffect(() => {
    if (!needsCatalog) return;
    let cancelled = false;
    setError("");
    listEvalTargetChunks()
      .then((data) => {
        if (!cancelled) setCatalog(data.items);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError("读取失败，请关闭后重试");
          toast("error", errorText(reason));
        }
      });
    return () => {
      cancelled = true;
    };
  }, [needsCatalog, toast]);
  function update(index: number, changes: Partial<EvalScoringGroup>) {
    if (changes.targets) {
      changes = {
        ...changes,
        targets: changes.targets.map(
          ({ relations: _relations, ...target }) => target,
        ),
      };
    }
    onChange(
      groups.map((group, i) =>
        i === index ? { ...group, ...changes } : group,
      ),
    );
  }
  const group = active === null ? undefined : groups[active];
  const searchTerms = search.trim() ? [search.trim()] : [];
  return (
    <div className="sp-scoring-wrap">
      <div className="sp-scoring-editor">
        {groups.map((item, index) => (
          <div className="sp-scoring-item" key={index}>
            <div className="sp-scoring-heading">
              <label>
                计分项 {index + 1}
                <input
                  aria-label={`计分项 ${index + 1}名称`}
                  value={item.label}
                  maxLength={100}
                  placeholder="例如：诺基亚"
                  onChange={(event) =>
                    update(index, { label: event.target.value })
                  }
                />
              </label>
              <ConfirmPopover
                message={`移除计分项 ${index + 1}？这一项和它选的分片一起没了。`}
                confirmText="移除"
                danger
                onConfirm={() => onChange(groups.filter((_, i) => i !== index))}
              >
                <button type="button" className="link-button button-sm">
                  移除计分项
                </button>
              </ConfirmPopover>
            </div>
            {item.targets.length > 0 && (
              <div className="sp-scoring-targets">
                {item.targets.map((target) => (
                  <div className="sp-scoring-target" key={targetKey(target)}>
                    <EvidenceTargetTags
                      targets={[target]}
                      number={index + 1}
                      highlight={searchTerms}
                    />
                    <ConfirmPopover
                      message={`移除第 ${target.position + 1} 片？这一项就不再按它算命中。`}
                      confirmText="移除"
                      danger
                      onConfirm={() => {
                        if (item.relations?.length) {
                          toast(
                            "error",
                            "请先在关系证据分支取消已选关系，再移除分片",
                          );
                          return;
                        }
                        update(index, {
                          targets: item.targets.filter(
                            (row) => targetKey(row) !== targetKey(target),
                          ),
                        });
                      }}
                    >
                      <button
                        type="button"
                        className="link-button button-sm"
                        aria-label={`移除第 ${target.position + 1} 片`}
                      >
                        ×
                      </button>
                    </ConfirmPopover>
                  </div>
                ))}
              </div>
            )}
            <button
              type="button"
              className="link-button button-sm"
              onClick={() => {
                setMode("chunks");
                setActive(index);
                setSearch("");
                setTitle("");
                setPage(1);
              }}
            >
              选择分片（已选 {item.targets.length} 片）
            </button>
            <button
              type="button"
              className="link-button button-sm"
              disabled={!item.targets.length}
              onClick={() => {
                setRelationDocument("");
                setRelationTab("select");
                setRelationChunk(targetKey(item.targets[0]));
                setMode("relations");
                setActive(index);
              }}
            >
              配置关系证据（已选 {item.relations?.length ?? 0} 条）
            </button>
            <RelationEvidenceList
              relations={item.relations ?? []}
              catalog={catalog ?? []}
            />
          </div>
        ))}
        <div className="sp-scoring-add">
          <button
            type="button"
            className="secondary-button"
            onClick={() => onChange([...groups, { label: "", targets: [] }])}
          >
            ＋ 添加计分项
          </button>
        </div>
      </div>
      <small className="rg-muted">
        每项至少选择一个分片；命中其中任意一个即得该项分数。
      </small>
      <DetailDialog
        open={group !== undefined}
        title={`${mode === "relations" ? "选择关系证据" : "选择目标分片"} · ${group?.label || "未命名计分项"}`}
        onClose={() => setActive(null)}
      >
        {mode === "relations" ? (
          <ScoringRelationPicker
            group={group}
            active={active}
            catalog={catalog}
            error={error}
            relationTab={relationTab}
            setRelationTab={setRelationTab}
            relationDocument={relationDocument}
            setRelationDocument={setRelationDocument}
            relationChunk={relationChunk}
            setRelationChunk={setRelationChunk}
            update={update}
            onClose={() => setActive(null)}
          />
        ) : (
          <ScoringChunkPicker
            group={group}
            active={active}
            catalog={catalog}
            error={error}
            search={search}
            setSearch={setSearch}
            title={title}
            setTitle={setTitle}
            page={page}
            setPage={setPage}
            update={update}
            onClose={() => setActive(null)}
          />
        )}
      </DetailDialog>
    </div>
  );
}
