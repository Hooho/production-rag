import type {
  GraphCanvasState,
  GraphSelection,
  GraphExploration,
  GraphHistoryEntry,
} from "../types/graphHistory";
import { useLayoutEffect, useRef, useState } from "react";

export function useGraphHistory(
  context: string,
  selection: GraphSelection,
  exploration: GraphExploration,
  restore: (selection: GraphSelection, exploration: GraphExploration) => void,
) {
  const entries = useRef<GraphHistoryEntry[]>([]);
  const cursor = useRef(-1);
  const previousContext = useRef(context);
  const [revision, setRevision] = useState(0);
  const [canvasRestore, setCanvasRestore] = useState<{
    token: number;
    state: GraphCanvasState;
  } | null>(null);
  const signature = JSON.stringify(selection);
  useLayoutEffect(() => {
    if (previousContext.current !== context) {
      previousContext.current = context;
      entries.current = [];
      cursor.current = -1;
      setCanvasRestore(null);
    }
    const current = entries.current[cursor.current];
    if (!current || JSON.stringify(current.selection) !== signature) {
      setCanvasRestore(null);
      entries.current = entries.current.slice(0, cursor.current + 1);
      entries.current.push({ selection, exploration });
      cursor.current = entries.current.length - 1;
      setRevision((value) => value + 1);
    } else {
      // Expanding and moving the canvas update this visit instead of adding history.
      current.exploration = exploration;
    }
  }, [context, signature, JSON.stringify(exploration)]);
  function go(offset: number) {
    const next = cursor.current + offset;
    const entry = entries.current[next];
    if (!entry) return;
    cursor.current = next;
    entries.current = entries.current.slice(0, next + 1);
    restore(entry.selection, entry.exploration);
    setCanvasRestore(
      entry.canvas ? { token: Date.now(), state: entry.canvas } : null,
    );
    setRevision((value) => value + 1);
  }
  function saveCanvas(state: GraphCanvasState) {
    const current = entries.current[cursor.current];
    if (current) current.canvas = state;
  }
  return {
    back: entries.current[cursor.current - 1],
    go,
    saveCanvas,
    canvasRestore,
    revision,
  };
}
