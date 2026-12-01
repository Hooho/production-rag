import { useMemo } from "react";
import { arrangeGraph, typeColor } from "./graphCanvas";
import type { GraphViewProps } from "./graphViewProps";
import { useGraphCanvas } from "./useGraphCanvas";
import "../../styles/graph/index.css";

export { typeColor } from "./graphCanvas";

export function GraphView(props: GraphViewProps) {
  const {
    nodes,
    selected,
    selectedEdge,
    navigation,
    emptyText = "没有可显示的实体",
  } = props;
  const { container, selectionHalo, cy, zoom, hasNodes } =
    useGraphCanvas(props);
  const types = useMemo(
    () => [...new Set(nodes.map((node) => node.type))],
    [nodes],
  );

  if (!hasNodes) return <div className="graph-empty">{emptyText}</div>;

  return (
    <div className="graph-view">
      <div className="graph-toolbar">
        <div className="graph-legend">
          {types.map((type) => {
            const color = typeColor(type);
            return (
              <span key={type}>
                <i
                  style={{ background: color.fill, borderColor: color.stroke }}
                />
                {type}
              </span>
            );
          })}
        </div>
        <div className="graph-zoom">
          <button type="button" onClick={() => zoom(1.25)}>
            ＋
          </button>
          <button type="button" onClick={() => zoom(1 / 1.25)}>
            －
          </button>
          <button type="button" onClick={() => cy.current?.fit(undefined, 30)}>
            适应
          </button>
          <button
            type="button"
            title="重新均匀排布当前节点并适配画布"
            onClick={() => {
              if (cy.current) arrangeGraph(cy.current, true);
            }}
          >
            重新布局
          </button>
        </div>
      </div>
      <div className="graph-interaction-hint">
        <span>
          <strong>单击实体</strong>：突出已显示的邻居、查看详情
        </span>
        <span>
          <strong>双击实体</strong>：每次再显示最多 15 个邻居（可重复双击）
        </span>
      </div>
      <div className="graph-canvas-wrap">
        {navigation}
        <div ref={container} className="graph-canvas" />
        {selected &&
          !selectedEdge &&
          nodes.some((node) => node.id === selected) && (
            <div
              key={selected}
              ref={selectionHalo}
              className="graph-selection-halo"
              aria-hidden="true"
            >
              <i />
              <i />
            </div>
          )}
      </div>
      <small className="graph-hint">
        滚轮缩放、拖动空白处平移、拖动节点调整位置；点击实体看详情，点击关系线看出处。名字后面的
        +数字 表示还有几个相连的实体没显示；每次双击再显示最多 15
        个邻居，可重复双击继续展开。
      </small>
    </div>
  );
}
