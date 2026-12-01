import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";

// 回答流首个文字片段到达前使用内容骨架；原来只有阶段圆点，回答区域会显得空白且不稳定。
export function ChatAnswerSkeleton() {
  return (
    <LoadingSkeleton className="chat-answer-skeleton" label="正在生成回答">
      <SkeletonBlock className="skeleton-line-long" />
      <SkeletonBlock className="skeleton-line" />
      <SkeletonBlock className="skeleton-line-short" />
    </LoadingSkeleton>
  );
}
