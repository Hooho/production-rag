import type {
  InjectionSample,
  InjectionView,
} from "../../../../../../types/api/securitySamples";
import { CandidateRow } from "../CandidateRow/CandidateRow";

// 待确认：被规则拦下、或被注入检测模型判断为攻击的问题。确认后加入样本库，同类的换个说法也能认出来；不是攻击（规则误拦）就忽略。
export function Candidates({
  data,
  busy,
  onConfirm,
  onIgnore,
}: {
  data: InjectionView;
  busy: boolean;
  onConfirm: (item: InjectionSample, category: string) => void;
  onIgnore: (item: InjectionSample) => void;
}) {
  return (
    <>
      <p className="sec-note">
        线上被规则拦下、或被注入检测模型判断为攻击的问题，会自动出现在这里。是真的攻击就加入样本库，以后同一个意思换了说法在第二层就能拦住；如果是误判的正常问题，忽略即可。
      </p>
      {data.candidates.length === 0 ? (
        <div className="sec-empty">没有待确认的问题。</div>
      ) : (
        <ul className="sec-candidates">
          {data.candidates.map((item) => (
            <CandidateRow
              key={item.id}
              item={item}
              categories={data.categories}
              busy={busy}
              onConfirm={(category) => onConfirm(item, category)}
              onIgnore={() => onIgnore(item)}
            />
          ))}
        </ul>
      )}
    </>
  );
}
