import type { Overview as OverviewData } from "../../../../types/api/overview";
import { count } from "../../utils/overviewFormat";
import { Panel } from "../Panel/Panel";
import { Breakdown } from "../Breakdown/Breakdown";
import panels from "../../OverviewPanels.module.css";

export function OverviewFeedback({ data }: { data: OverviewData }) {
  return (
    <section className={panels["ov-group"]}>
      <h2 className={panels["ov-group-title"]}>
        回答质量<small>哪些问题没答上来、用户不满意在哪。</small>
      </h2>
      <div className={panels["ov-panels"]}>
        <Panel
          title="拒答原因"
          note="知识问答里回答「资料不足」或被引用检查拦截的原因，按处理顺序。没检索到资料、充分性判断资料不足是知识缺口，该补文档；相关度都低于阈值，看阈值是否太严；后三类是回答被引用检查拦截，看模型和回答提示词。"
        >
          <Breakdown
            items={data.refusals.reasons.map((item) => ({
              key: item.reason,
              label: item.label,
              count: item.count,
            }))}
            emptyText="这段时间没有拒答"
          />
          {data.refusals.partial > 0 && (
            <p className={panels["ov-codes"]}>
              另有 {count(data.refusals.partial)}{" "}
              次没有拒答，但充分性判断认为资料只能回答一部分，也是知识缺口。
            </p>
          )}
        </Panel>
        <Panel title="点踩原因" note="用户点踩时选的原因。">
          <Breakdown
            items={data.feedback_reasons.map((item) => ({
              key: item.reason,
              label: item.label,
              count: item.count,
            }))}
            emptyText="这段时间没有点踩"
          />
        </Panel>
      </div>
    </section>
  );
}
