import { JournalPage } from "@/components/blog/JournalPage";
import { EmptyState } from "@/components/ui/empty-state";

import { MessageForm } from "@/components/blog/MessageForm";
import { serverApiFetch } from "@/lib/serverApi";
import { safeApiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { CommentItem } from "@/types/blog";

export default async function MessagePage() {
  const [comments, runtime] = await Promise.all([
    safeApiFetch<CommentItem[]>("/comments", []),
    serverApiFetch<{ open_message?: boolean }>("/site/runtime-options", {
      open_message: true,
    }),
  ]);
  const enabled = runtime.open_message !== false;

  return (
    <JournalPage
      kicker="Guestbook"
      title="留言板"
      description="欢迎分享你的建议、问题，或是来打个招呼。邮箱不会公开。"
    >
      <div className="grid items-start gap-10 lg:grid-cols-2">
        {enabled ? <MessageForm /> : <EmptyState title="留言功能暂未开放" />}
        <div>
          <h2 className="text-xl font-semibold">最近留言</h2>
          {comments.length ? (
            comments.map((comment) => (
              <article
                key={comment.id}
                className="border-b border-border py-6 [overflow-wrap:anywhere]"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong>{comment.nickname}</strong>
                  <time className="shrink-0 text-sm text-muted-foreground">
                    {formatDate(comment.created_at)}
                  </time>
                </div>
                <p className="mt-3 whitespace-pre-wrap leading-7">
                  {comment.content}
                </p>
              </article>
            ))
          ) : (
            <p className="mt-4 text-muted-foreground">暂时还没有公开留言。</p>
          )}
        </div>
      </div>
    </JournalPage>
  );
}
