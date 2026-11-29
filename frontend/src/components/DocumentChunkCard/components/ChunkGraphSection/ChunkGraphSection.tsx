import { ChunkExtractionFlow } from "../../../ChunkExtractionFlow/ChunkExtractionFlow";
import type { ChunkGraph } from "../../../../types/api/graphChunkTypes";

export function ChunkGraphSection({
  graph,
  originalText,
  chunkId,
  onRetry,
}: {
  originalText: string;
  chunkId: string;
  graph: ChunkGraph;
  onRetry?: (chunkId: string) => void;
  onSelectEntity: (id: string) => void;
}) {
  return (
    <ChunkExtractionFlow
      graph={graph}
      originalText={originalText}
      onRetry={onRetry ? () => onRetry(chunkId) : undefined}
    />
  );
}
