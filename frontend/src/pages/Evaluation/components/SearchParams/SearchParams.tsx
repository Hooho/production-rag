import { Tag } from "../../../../components/Tag/Tag";

// 展开后：先说每个计分项在哪个分块（两边各自的编号，Agent 还标第几次调用），下面左右两栏只列分块编号。
// 固定流程的检索参数（一行显示）：检索方式、候选池、返回段数、相关度阈值；专项只知道检索方式。
export function SearchParams({ values }: { values: string[] }) {
  return (
    <div className="ag-call-params" role="group" aria-label="检索参数">
      <strong>检索参数</strong>
      <div className="ag-call-param-values">
        {values.map((value, index) => (
          <Tag key={index} outline plain size="sm">
            {value}
          </Tag>
        ))}
      </div>
    </div>
  );
}
