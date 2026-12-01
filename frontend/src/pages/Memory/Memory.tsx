import { MemoryList } from "./components/MemoryList/MemoryList";
import { MemoryDetail } from "./components/MemoryDetail/MemoryDetail";
import { LongMemory } from "./components/LongMemory/LongMemory";
import "./Memory.css";
import "./components/Hint/Hint.css";
import "./components/Usage/Usage.css";
import "./components/MemoryDetail/MemoryDetail.css";
import "./components/MemoryTabs/MemoryTabs.css";
import "./components/LongMemory/LongMemory.css";
import "./components/LongMemoryLogs/LongMemoryLogs.css";

export default function Memory({
  sessionId,
  tab,
  onNavigate,
}: {
  sessionId: string | null;
  tab?: "long";
  onNavigate: (path: string) => void;
}) {
  if (tab === "long") return <LongMemory onNavigate={onNavigate} />;
  return sessionId ? (
    <MemoryDetail sessionId={sessionId} onBack={() => onNavigate("/memory")} />
  ) : (
    <MemoryList
      onNavigate={onNavigate}
      onOpen={(id) => onNavigate(`/memory/${encodeURIComponent(id)}`)}
    />
  );
}
