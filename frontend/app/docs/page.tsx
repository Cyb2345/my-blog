import { ArrowUpRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { JournalPage } from "@/components/blog/JournalPage";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { buildDocTree, firstDoc } from "@/lib/docs";
import { fallbackPage } from "@/lib/fallback";
import { formatDate } from "@/lib/utils";
import type { Paginated, Post } from "@/types/blog";

export default async function DocsPage() {
  const posts = await safeApiFetch<Paginated<Post>>(
    "/posts?page_size=100",
    fallbackPage,
  );
  const groups = buildDocTree(posts.items);
  const first = firstDoc(groups);
  return (
    <JournalPage
      kicker="Library"
      title="知识库"
      actions={
        first && (
          <LinkButton href={"/docs/" + first.slug} className="rounded-full">
            <BookOpen />
            开始阅读
          </LinkButton>
        )
      }
    >
      {groups.length ? (
        groups.map((group) => (
          <section className="journal-chapter" key={group.id}>
            <h2>{group.name}</h2>
            <div>
              {group.items.map((item) => (
                <Link
                  key={item.id}
                  href={"/docs/" + item.slug}
                  className="journal-row"
                >
                  <strong>{item.title}</strong>
                  <time className="ml-auto hidden sm:block">
                    {formatDate(item.updated_at)}
                  </time>
                  <ArrowUpRight />
                </Link>
              ))}
            </div>
          </section>
        ))
      ) : (
        <EmptyState title="暂无文档" />
      )}
    </JournalPage>
  );
}
