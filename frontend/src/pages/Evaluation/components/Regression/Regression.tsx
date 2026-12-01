import "./Regression.css";
import type { ShowToast } from "../../../../types/toast";
import { RegressionSetList } from "./components/RegressionSetList/RegressionSetList";
import { RegressionSetDetail } from "./components/RegressionSetDetail/RegressionSetDetail";

type Props = {
  setId: string | null;
  onNavigate: (path: string) => void;
  onToast: ShowToast;
};

export default function Regression({ setId, onNavigate, onToast }: Props) {
  return setId ? (
    <RegressionSetDetail
      setId={setId}
      onBack={() => onNavigate("/eval/regression")}
      onToast={onToast}
    />
  ) : (
    <RegressionSetList
      onOpen={(id) => onNavigate(`/eval/regression/${encodeURIComponent(id)}`)}
      onToast={onToast}
    />
  );
}
