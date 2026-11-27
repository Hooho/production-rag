import {
  LoadingSkeleton,
  SkeletonBlock,
} from "../../../../components/LoadingSkeleton/LoadingSkeleton";
import { ChatMessageSkeletonCards } from "../ChatMessageSkeletonCards/ChatMessageSkeletonCards";

export function ChatLoading() {
  return (
    <LoadingSkeleton
      className="chat-layout chat-loading"
      label="正在加载聊天记录"
    >
      <aside className="chat-history-rail chat-loading-rail">
        <div className="history-rail-heading">
          <SkeletonBlock className="skeleton-line-short" />
          <SkeletonBlock className="skeleton-pill" />
        </div>
        <SkeletonBlock className="chat-loading-history-item" />
        <SkeletonBlock className="chat-loading-history-item" />
        <SkeletonBlock className="chat-loading-history-item" />
      </aside>
      <div className="chat-column">
        <div className="messages chat-loading-messages">
          <ChatMessageSkeletonCards />
        </div>
        <div className="composer chat-loading-composer">
          <SkeletonBlock className="skeleton-line-long" />
          <SkeletonBlock className="skeleton-pill" />
        </div>
      </div>
    </LoadingSkeleton>
  );
}
