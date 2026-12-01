import { DetailDialog } from "../../../DetailDialog/DetailDialog";
import { HighlightedText } from "../../../HighlightedText/HighlightedText";

export type ExtractionDetailValue = {
  title: string;
  text: string;
  evidence?: string;
};

export function ExtractionDetail({
  detail,
  onClose,
}: {
  detail: ExtractionDetailValue;
  onClose: () => void;
}) {
  return (
    <DetailDialog
      open
      title={detail.title}
      onClose={onClose}
      className="chunk-extraction-flow extraction-step-dialog"
    >
      {detail.evidence ? (
        <HighlightedText
          text={detail.text}
          groups={[{ kind: "evidence", texts: [detail.evidence] }]}
        />
      ) : (
        <pre>{detail.text}</pre>
      )}
    </DetailDialog>
  );
}
