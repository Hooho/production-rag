import { useState } from "react";
import type { ContextRelation } from "../../../../types/api/retrievalTypes";
import type { EvalMaterial } from "../../../../types/api/evalRetrievalResults";
import { EvalRelationList } from "../EvalRelationList/EvalRelationList";
import {
  MaterialListDialog,
  type MaterialEntry,
} from "../EvalMaterialList/EvalMaterialList";

export function MaterialLine({
  material,
  relations,
  relationReason,
  entries,
}: {
  material: EvalMaterial | null;
  // 这次检索放进回答上下文的图谱关系：数量写在这里，点开看每一条。
  relations?: ContextRelation[];
  relationReason?: string | null;
  // 交给模型的每一段资料：点开看逐段明细。
  entries?: MaterialEntry[];
}) {
  const [relationsOpen, setRelationsOpen] = useState(false);
  const [materialOpen, setMaterialOpen] = useState(false);
  if (!material) return null;
  const given = (relations ?? []).filter((row) => row.status === "context");
  return (
    <div className="ag-material">
      <div className="ag-material-head">
        <span className="ag-tool">交给模型的资料</span>
        <span>
          {material.chars.toLocaleString()} 字 · 约{" "}
          {material.tokens.toLocaleString()} token
        </span>
      </div>
      <ul className="ag-material-list">
        <li>
          <button
            type="button"
            className="link-button"
            title="看逐段明细"
            onClick={() => setMaterialOpen(true)}
          >
            {material.count} 段资料
          </button>
        </li>
        {given.length > 0 && (
          <li>
            <button
              type="button"
              className="link-button"
              title="看放进回答上下文的图谱关系"
              onClick={() => setRelationsOpen(true)}
            >
              {given.length} 条关系
            </button>
          </li>
        )}
      </ul>
      {materialOpen && (
        <MaterialListDialog
          material={material}
          entries={entries ?? []}
          onClose={() => setMaterialOpen(false)}
        />
      )}
      {relationsOpen && (
        <EvalRelationList
          relations={relations ?? []}
          reason={relationReason}
          onClose={() => setRelationsOpen(false)}
        />
      )}
    </div>
  );
}
