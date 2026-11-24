import type { ComponentType } from "react";
import { type ReactNode } from "react";
import {
  type AgentRound,
  type ContextRelation,
  type Source,
  type TraceStep,
} from "../../../api";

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
  ContextDetail: ComponentType<{
    title: string;
    label?: string;
    children: ReactNode;
  }>;
  AnswerSourceFilters: ComponentType<{
    sources: Source[];
    relations: ContextRelation[];
    answer: string;
  }>;
};
