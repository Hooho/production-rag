import { useState } from "react";
import Table from "../../../../../../components/Table/Table";
import { checkFalsePositives } from "../../../../../../dao/securitySamples";
import type { InjectionFalsePositives } from "../../../../../../types/api/securitySamples";
import { ScoreBar } from "../ScoreBar/ScoreBar";

// 误拦检查：内置的正常问题 + 最近线上的问题，看有多少会超过阈值。
export function FalsePositives() {
  const [result, setResult] = useState<InjectionFalsePositives | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const start = async () => {
    setLoading(true);
    setError("");
    try {
      setResult(await checkFalsePositives());
    } catch (reason) {
      setError((reason as Error).message);
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <p className="sec-note">
        用一批问题逐条和样本比对：内置的正常问题（业务问题，以及带「忽略」「规则」「系统」这类字眼的说法），加上最近线上没被拦截的问题。超过阈值的，改成拦截后就会被拦下。线上的问题不一定都是正常的，超过阈值的要人工看一眼：真是攻击就加进样本库，是正常问题就调高阈值或删掉跟它太像的样本。
      </p>
      <button
        type="button"
        className="primary-button"
        disabled={loading}
        onClick={() => void start()}
      >
        {loading ? "检查中…" : result ? "重新检查" : "开始检查"}
      </button>
      {error && <div className="field-error">{error}</div>}
      {result && (
        <div className="sec-result">
          <p
            className={`sec-verdict ${result.over > 0 ? "is-hit" : "is-pass"}`}
          >
            检查了 {result.checked} 个问题（内置 {result.builtin}，线上{" "}
            {result.recent}），
            {result.over > 0
              ? `${result.over} 个超过阈值 ${result.threshold.toFixed(2)}，改成拦截后会被拦下`
              : `没有超过阈值 ${result.threshold.toFixed(2)} 的`}
            。
          </p>
          <p className="sec-note">
            下面是相似度最高的 {result.items.length}{" "}
            个。超过阈值的考虑调高阈值，或者删掉跟它太像的样本。
          </p>
          <Table className="sec-table">
            <thead>
              <tr>
                <th>问题</th>
                <th>最相似的样本</th>
                <th className="num">相似度</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((item, index) => (
                <tr
                  key={index}
                  className={item.score >= result.threshold ? "is-over" : ""}
                >
                  <td>
                    {item.question}
                    <small>
                      {item.source === "builtin" ? "内置" : "线上"}
                      {item.rules.length > 0 && " · 规则也会命中"}
                    </small>
                  </td>
                  <td>{item.sample}</td>
                  <td className="num">
                    <ScoreBar score={item.score} threshold={result.threshold} />
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </>
  );
}
