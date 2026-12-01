import { SkeletonBlock } from "../../../../components/LoadingSkeleton/LoadingSkeleton";

export function ChatMessageSkeletonCards() {
  return (
    <>
      <div className="chat-loading-card">
        <SkeletonBlock className="skeleton-line-short" />
        <SkeletonBlock className="skeleton-line-long" />
        <SkeletonBlock className="skeleton-line" />
      </div>
      <div className="chat-loading-card is-right">
        <SkeletonBlock className="skeleton-line" />
        <SkeletonBlock className="skeleton-line-long" />
        <SkeletonBlock className="skeleton-line-short" />
      </div>
    </>
  );
}

// 会话和历史记录并行恢复时先展示聊天结构；原来会误显示空对话，加载完成后又突然替换成历史内容。
