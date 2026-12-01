import type { InspectionIssue } from "../../../../types/api/inspection";
import { explain } from "../../utils/issueExplanation";

export function Explanation({ issue }: { issue: InspectionIssue }) {
  const { what, todo } = explain(issue);
  return (
    <div className="inspection-explain">
      <div className="inspection-explain-block">
        <div className="inspection-explain-title">这是什么问题</div>
        <p>{what}</p>
      </div>
      <div className="inspection-explain-block">
        <div className="inspection-explain-title">建议怎么处理</div>
        <ul>
          {todo.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
