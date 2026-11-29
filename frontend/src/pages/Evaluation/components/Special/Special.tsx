import "../../styles/UnifiedEval.css";
import "../Regression/Regression.css";
import "./Special.css";
import type { ShowToast } from "../../../../types/toast";
import { SuiteList } from "./components/SuiteList/SuiteList";
import { SuiteDetail } from "./components/SuiteDetail/SuiteDetail";
export { SpecialSection } from "./components/SpecialSection/SpecialSection";

type Props = {
  suiteId: string | null;
  onNavigate: (path: string) => void;
  onToast: ShowToast;
};

export default function Special({ suiteId, onNavigate, onToast }: Props) {
  return suiteId ? (
    <SuiteDetail
      suiteId={suiteId}
      onBack={() => onNavigate("/eval/special")}
      onToast={onToast}
    />
  ) : (
    <SuiteList
      onOpen={(id) => onNavigate(`/eval/special/${encodeURIComponent(id)}`)}
      onToast={onToast}
    />
  );
}
