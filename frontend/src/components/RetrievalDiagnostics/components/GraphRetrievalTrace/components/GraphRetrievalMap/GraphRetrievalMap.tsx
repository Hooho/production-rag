import { useMemo, useState, type ReactNode } from "react";
import { DetailDialog } from "../../../../../DetailDialog/DetailDialog";
import type {
  GraphRetrievalRelation,
  GraphRetrievalTrace as GraphTrace,
} from "../../../../../../types/api/graphRetrievalTypes";
import { typeColor } from "../../../../../GraphView/GraphView";
import { buildRetrievalMap, ROUTE_COLORS } from "./buildRetrievalMap";
import { useRetrievalMapCanvas } from "./useRetrievalMapCanvas";

// ⑦ 关系图：② 找到的实体粗蓝边框；④ 实体路线的边蓝色，⑤ 关系路线的边绿色，两条都找到的紫色粗线；
// 去掉的边灰色虚线（最多画 8 条，其余只在表格里）。边只写关系类别（和知识图谱一样），默认不画标签；
// 鼠标停在边上才显示这条边的类别，提示框里给完整描述；点一条边在弹窗里看它的详情。
export function GraphRetrievalMap({
  graph,
  renderRelation,
}: {
  graph: GraphTrace;
  renderRelation: (relation: GraphRetrievalRelation) => ReactNode;
}) {
  // 点开的关系：详情在弹窗里看，图上只留一条边的标签。
  const [openRelation, setOpenRelation] =
    useState<GraphRetrievalRelation | null>(null);
  // 聚焦的实体：只看和它相连的关系，其他部分淡掉。
  const [focus, setFocus] = useState<string | null>(null);
  // 关系类型筛选：空 = 全部。
  const [category, setCategory] = useState("");
  const { elements, relations, entities, categories, edgeCount } = useMemo(
    () => buildRetrievalMap(graph),
    [graph],
  );
  const container = useRetrievalMapCanvas({
    elements,
    relations,
    focus,
    category,
    setFocus,
    setOpenRelation,
  });

  if (elements.length === 0) return <p className="grt-empty">没有可画的关系</p>;
  return (
    <div className="grt-map">
      <div className="grt-map-entities">
        <span className="grt-map-entities-label">找到的实体</span>
        <div className="grt-chips">
          <button
            type="button"
            className={`grt-chip${focus ? "" : " is-active"}`}
            onClick={() => setFocus(null)}
          >
            全部 <em>{entities.length}</em>
          </button>
          {entities.map((entity) => (
            <button
              key={entity.id}
              type="button"
              className={`grt-chip grt-entity-chip${focus === entity.id ? " is-active" : ""}`}
              title={`② 找到的实体 · ${entity.degree} 条关系`}
              onClick={() =>
                setFocus((current) =>
                  current === entity.id ? null : entity.id,
                )
              }
            >
              <i
                className="grt-entity-dot"
                style={{ background: typeColor(entity.type ?? "其他").stroke }}
              />
              {entity.name}
              <em>{entity.degree}</em>
            </button>
          ))}
        </div>
        <label className="grt-map-filter">
          <span>关系类型</span>
          <select
            className="input-sm"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="">全部（{edgeCount}）</option>
            {categories.map((item) => (
              <option key={item.name} value={item.name}>
                {item.name}（{item.count}）
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="grt-map-legend">
        <span>
          <i className="grt-node-found" />
          找到的实体
        </span>
        <span>
          <i style={{ background: ROUTE_COLORS.entity }} />
          实体路线（④）
        </span>
        <span>
          <i style={{ background: ROUTE_COLORS.relation }} />
          关系路线（⑤）
        </span>
        <span>
          <i style={{ background: ROUTE_COLORS.both }} />
          两条路线都找到
        </span>
        <span>
          <i className="grt-edge-dropped" />
          去掉的
        </span>
      </div>
      <div className="grt-map-canvas" ref={container} />
      <p className="grt-hint">
        点上面的实体只看和它相连的关系，再点一次或点空白处恢复；右边的下拉框按关系类型筛选；鼠标停在边上显示关系类别，点一条边在弹窗里看详情；滚轮缩放，可以拖动
      </p>
      {openRelation && (
        <DetailDialog
          open
          title={`关系 · ${openRelation.source} → ${openRelation.target}`}
          onClose={() => setOpenRelation(null)}
        >
          {[...relations.values()]
            .filter(
              (member) =>
                member.source_entity_id === openRelation.source_entity_id &&
                member.target_entity_id === openRelation.target_entity_id &&
                member.category === openRelation.category,
            )
            .map((member) => (
              <div className="grt grt-map-detail" key={member.relation_id}>
                {renderRelation(member)}
              </div>
            ))}
        </DetailDialog>
      )}
    </div>
  );
}
