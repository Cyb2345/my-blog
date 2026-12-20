import { ArchiveFeed, ArchiveRows } from "@/components/blog/ArchiveFeed";
import {
  ArchiveIndex,
  ArchivePage,
  archivePageNumber,
} from "@/components/blog/ArchivePage";
import { safeApiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Paginated, Post } from "@/types/blog";

function published(post: Post) {
  return post.published_at ?? post.created_at;
}

export default async function TimelinePage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = archivePageNumber((await searchParams).page);
  const posts = await safeApiFetch<Paginated<Post> | null>(
    `/posts?page_size=100&page=${page}`,
    null,
  );
  // The public endpoint puts pinned posts first. Restore date order on this page.
  const items = (posts?.items ?? [])
    .slice()
    .sort((a, b) => Date.parse(published(b)) - Date.parse(published(a)));
  const groups = Object.groupBy(items, (post) =>
    formatDate(published(post)).slice(0, 4),
  );
  const years = Object.keys(groups).sort().reverse();

  return (
    <ArchivePage
      section="timeline"
      index={
        <ArchiveIndex
          title={posts && posts.pages > 1 ? "本页年份" : "按年份浏览"}
          items={years.map((year) => ({
            label: `${year} 年`,
            href: `#year-${year}`,
            count: groups[year]?.length,
          }))}
        />
      }
    >
      <ArchiveFeed posts={posts} heading={<h2>按发布时间</h2>}>
        {years.map((year) => (
          <section key={year} id={`year-${year}`} className="archive-year">
            <h2>{year}</h2>
            <ArchiveRows items={groups[year] ?? []} />
          </section>
        ))}
      </ArchiveFeed>
    </ArchivePage>
  );
}
