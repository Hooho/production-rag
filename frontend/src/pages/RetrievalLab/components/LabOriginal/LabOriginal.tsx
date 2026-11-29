import { useEffect, useState } from "react";
import { getChunkOriginal } from "../../../../dao/documentChunks";
import type { ChunkOriginal } from "../../../../types/api/documentChunks";
import { ChunkOriginalText } from "../../../../components/ChunkOriginalText/ChunkOriginalText";
import { DetailDialog } from "../../../../components/DetailDialog/DetailDialog";
import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { errorText, useToast } from "../../../../components/Toast/Toast";

export function LabOriginal({
  id,
  question,
  onClose,
}: {
  id: string;
  question: string;
  onClose: () => void;
}) {
  const [chunk, setChunk] = useState<ChunkOriginal | null>(null);
  const toast = useToast();
  useEffect(() => {
    let active = true;
    getChunkOriginal(id)
      .then((result) => {
        if (active) setChunk(result);
      })
      .catch((reason: unknown) => {
        if (active) {
          toast("error", errorText(reason));
          onClose();
        }
      });
    return () => {
      active = false;
    };
  }, [id, toast, onClose]);
  return (
    <DetailDialog open title={chunk?.title ?? "分片原文"} onClose={onClose}>
      {chunk ? (
        <ChunkOriginalText
          text={chunk.content}
          groups={[
            {
              kind: "entity",
              texts: question
                .split(/[\s，。？！、,.?!]+/u)
                .filter((word) => word.length > 1),
            },
          ]}
          evidenceHint={false}
        />
      ) : (
        <LoadingSkeleton label="正在读取分片原文">
          <SkeletonBlock />
        </LoadingSkeleton>
      )}
    </DetailDialog>
  );
}
