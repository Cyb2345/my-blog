import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { JournalPage } from "@/components/blog/JournalPage";
import { JournalPagination } from "@/components/blog/PostGallery";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { fallbackPage } from "@/lib/fallback";
import { formatDate } from "@/lib/utils";
import type { Paginated, Post } from "@/types/blog";

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = Number((await searchParams).page) || 1;
  const posts = await safeApiFetch<Paginated<Post>>(
    "/posts?page_size=100&page=" + page,
    fallbackPage,
  );
  const groups = Object.groupBy(posts.items, (post) =>
    formatDate(post.published_at ?? post.created_at).slice(0, 4),
  );
  return (
    <JournalPage kicker="Timeline" title="时间线">
      {!posts.items.length && <EmptyState title="暂无文章" />}
      {Object.keys(groups)
        .sort()
        .reverse()
        .map((year) => (
          <section key={year} className="journal-chapter">
            <h2>{year}</h2>
            <div>
              {groups[year]?.map((post) => (
                <Link
                  href={"/posts/" + post.slug}
                  className="journal-row"
                  key={post.id}
                >
                  <time className="shrink-0">
                    {formatDate(post.published_at ?? post.created_at).slice(5)}
                  </time>
                  <div>
                    <strong>{post.title}</strong>
                    <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                      {post.summary}
                    </p>
                  </div>
                  <span className="ml-auto hidden sm:block">
                    {post.category?.name}
                  </span>
                  <ArrowUpRight />
                </Link>
              ))}
            </div>
          </section>
        ))}
      <JournalPagination page={posts.page} pages={posts.pages} />
    </JournalPage>
  );
}
