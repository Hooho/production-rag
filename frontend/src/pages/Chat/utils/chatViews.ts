import type { ComponentType } from "react";
import { type AgentRound, type Source, type TraceStep } from "../../../api";

export type ChatViews = {
  TraceTimeline: ComponentType<{
    steps: TraceStep[];
    live?: boolean;
    answer?: string;
    sources?: Source[];
    traceId?: string;
    requestId?: string;
    rounds?: AgentRound[];
  }>;
};
