import { TypeTag } from "../../../TypeTag/TypeTag";
import { type TypeStat } from "../../summarizeTypeStats";

export function TypeStatsRow({
  item,
  hues,
  both,
  hasScore,
  hasEvidence,
  hasDirect,
  hasMaterial,
  isTotal = false,
}: {
  item: TypeStat;
  hues: Map<string, number>;
  both: boolean;
  hasScore: boolean;
  hasEvidence: boolean;
  hasDirect: boolean;
  hasMaterial: boolean;
  isTotal?: boolean;
}) {
  // 全部通过：绿色加 ✓；一道都没过：红色；其余正常显示。
  const cell = (passed: number | undefined, count: number) => {
    if (passed === undefined) return "—";
    const state =
      count > 0 && passed >= count ? "is-all" : passed === 0 ? "is-none" : "";
    return (
      <span className={`type-stat ${state}`}>
        {state === "is-all" && <b aria-label="全部通过">✓</b>}
        {passed} / {count}
      </span>
    );
  };
  const evidence = (hits: number | undefined, total: number | undefined) => {
    if (hits === undefined || !total) return "—";
    return (
      <span
        className={`type-stat ${hits >= total ? "is-all" : hits === 0 ? "is-none" : ""}`}
      >
        {Math.round((hits / total) * 100)}%
        <small>
          {hits} / {total}
        </small>
      </span>
    );
  };
  const points = (value: number | undefined) =>
    value === undefined ? (
      "—"
    ) : (
      <span
        className={`type-stat ${value >= 100 ? "is-all" : value <= 0 ? "is-none" : ""}`}
      >
        {Math.round(value * 10) / 10}
      </span>
    );
  const material = (count: number | undefined, tokens: number | undefined) =>
    count === undefined ? (
      "—"
    ) : (
      <span className="type-stat">
        {Math.round(count * 10) / 10} 段
        <small>
          {tokens === undefined
            ? ""
            : `约 ${Math.round(tokens).toLocaleString()} token`}
        </small>
      </span>
    );
  const direct = (
    hits: number | undefined,
    extension: number | undefined,
    total: number | undefined,
  ) => (
    <div className="type-direct-stat">
      {evidence(hits, total)}
      <small>
        {extension === undefined
          ? "未记录扩展命中"
          : `扩展命中 ${extension} 条证据`}
      </small>
    </div>
  );
  return (
    <tr key={item.type} className={isTotal ? "is-total" : ""}>
      <td>{isTotal ? "合计" : <TypeTag type={item.type} hues={hues} />}</td>
      <td className="num">{item.count}</td>
      {both ? (
        <>
          {hasScore && (
            <td className="num is-fixed">{points(item.fixed_score)}</td>
          )}
          <td className="num is-fixed">
            {cell(item.fixed_passed, item.count)}
          </td>
          {hasEvidence && (
            <td className="num is-fixed">
              {evidence(item.fixed_hits, item.evidence_total)}
            </td>
          )}
          {hasDirect && (
            <td className="num is-fixed">
              {direct(
                item.fixed_direct,
                item.fixed_extension,
                item.evidence_total,
              )}
            </td>
          )}
          {hasMaterial && (
            <td className="num is-fixed">
              {material(item.fixed_material_count, item.fixed_material_tokens)}
            </td>
          )}
          {hasScore && (
            <td className="num is-agent">{points(item.agent_score)}</td>
          )}
          <td className="num is-agent">
            {cell(item.agent_passed, item.count)}
          </td>
          {hasEvidence && (
            <td className="num is-agent">
              {evidence(item.agent_hits, item.evidence_total)}
            </td>
          )}
          {hasDirect && (
            <td className="num is-agent">
              {direct(
                item.agent_direct,
                item.agent_extension,
                item.evidence_total,
              )}
            </td>
          )}
          {hasMaterial && (
            <td className="num is-agent">
              {material(item.agent_material_count, item.agent_material_tokens)}
            </td>
          )}
        </>
      ) : (
        <>
          {hasScore && (
            <td className="num">
              {points(item.fixed_score ?? item.agent_score)}
            </td>
          )}
          <td className="num">{cell(item.passed, item.count)}</td>
          {hasEvidence && (
            <td className="num">
              {evidence(
                item.fixed_hits ?? item.agent_hits,
                item.evidence_total,
              )}
            </td>
          )}
          {hasDirect && (
            <td className="num">
              {direct(
                item.fixed_direct ?? item.agent_direct,
                item.fixed_extension ?? item.agent_extension,
                item.evidence_total,
              )}
            </td>
          )}
        </>
      )}
    </tr>
  );
}
