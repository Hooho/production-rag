import { DetailDialog } from "../../../../../../components/DetailDialog/DetailDialog";
import { HighlightedText } from "../../../../../../components/HighlightedText/HighlightedText";

export type ExtractionSource = {
  title: string;
  text: string;
  original: boolean;
  evidence?: string;
  // 关系原文里要高亮的起点、终点名字
  names?: string[];
};

export function ExtractionSourceDetail({
  sourceDetail,
  onClose,
}: {
  sourceDetail: ExtractionSource;
  onClose: () => void;
}) {
  return (
    <DetailDialog open title={sourceDetail.title} onClose={onClose}>
      {sourceDetail.original ? (
        <>
          <HighlightedText
            text={sourceDetail.text}
            groups={[
              { kind: "entity", texts: sourceDetail.names ?? [] },
              { kind: "evidence", texts: [sourceDetail.evidence] },
            ]}
          />
        </>
      ) : (
        <pre className="graph-prompt">{sourceDetail.text}</pre>
      )}
    </DetailDialog>
  );
}
