import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { JournalPage } from "@/components/blog/JournalPage";
import { JournalPagination } from "@/components/blog/PostGallery";
import { LinkButton } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { firstDoc } from "@/lib/docs";
import { formatDate } from "@/lib/utils";
import { loadLibrary } from "./library";

export default async function DocsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { groups, posts } = await loadLibrary((await searchParams).page);
  const first = firstDoc(groups);

  return (
    <JournalPage
      title="知识库"
      actions={
        first && (
          <LinkButton href={"/docs/" + first.slug}>
            <BookOpen aria-hidden="true" />
            开始阅读
          </LinkButton>
        )
      }
    >
      {groups.map((group) => (
        <section className="journal-chapter" key={group.id}>
          <h2>
            {group.name}
            <span className="ml-2 inline-block text-sm font-normal tracking-normal text-muted-foreground">
              {group.items.length} 篇
            </span>
          </h2>
          <ul>
            {group.items.map((item) => (
              <li key={item.id}>
                <Link
                  href={"/docs/" + item.slug}
                  className="journal-row"
                  prefetch={false}
                >
                  <strong>{item.title}</strong>
                  <time
                    dateTime={item.updated_at}
                    className="ml-auto hidden shrink-0 tabular-nums sm:block"
                  >
                    更新于 {formatDate(item.updated_at)}
                  </time>
                  <ArrowRight className="max-sm:ml-auto" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {!first && (
        <Empty
          title={
            !posts
              ? "知识库加载失败，请稍后重试"
              : posts.total
                ? "本页没有文档"
                : "暂无公开文档"
          }
          action={
            posts?.total ? (
              <LinkButton href="/docs">返回第一页</LinkButton>
            ) : (
              <LinkButton href="/posts" variant="outline">
                浏览文章
              </LinkButton>
            )
          }
        />
      )}
      {first && posts && (
        <JournalPagination page={posts.page} pages={posts.pages} />
      )}
    </JournalPage>
  );
}
