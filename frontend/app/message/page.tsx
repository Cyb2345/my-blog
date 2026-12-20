import { JournalPage } from "@/components/blog/JournalPage";
import { MessageForm } from "@/components/blog/MessageForm";
import { Empty } from "@/components/ui/empty";
import { safeApiFetch } from "@/lib/api";
import { serverApiFetch } from "@/lib/serverApi";
import { formatDate } from "@/lib/utils";
import type { CommentItem } from "@/types/blog";

export default async function MessagePage() {
  const [comments, runtime] = await Promise.all([
    safeApiFetch<CommentItem[] | null>("/comments", null),
    serverApiFetch<{ open_message?: boolean }>("/site/runtime-options", {}),
  ]);
  const enabled = runtime.open_message !== false;

  return (
    <JournalPage
      title="留言板"
      description={
        enabled
          ? "欢迎提问、分享建议，或是打个招呼。留言经审核后显示。"
          : "目前暂停接收新留言。"
      }
    >
      <div
        className={
          enabled ? "grid items-start gap-8 lg:grid-cols-2" : "max-w-prose"
        }
      >
        {enabled && <MessageForm />}
        {comments?.length ? (
          <section className="min-w-0">
            <h2 className="text-xl font-semibold">
              公开留言
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {comments.length} 条
              </span>
            </h2>
            <div className="divide-y divide-border">
              {comments.map((comment) => (
                <article
                  key={comment.id}
                  className="py-5 [overflow-wrap:anywhere]"
                >
                  <header className="flex items-baseline justify-between gap-3">
                    <h3 className="font-semibold">{comment.nickname}</h3>
                    <time
                      dateTime={comment.created_at}
                      className="shrink-0 text-sm tabular-nums text-muted-foreground"
                    >
                      {formatDate(comment.created_at)}
                    </time>
                  </header>
                  <p className="mt-2 whitespace-pre-wrap leading-7">
                    {comment.content}
                  </p>
                </article>
              ))}
            </div>
          </section>
        ) : (
          <Empty
            title={comments ? "还没有公开留言" : "留言加载失败，请稍后重试"}
            className="min-h-0"
          />
        )}
      </div>
    </JournalPage>
  );
}
