import { notFound } from "next/navigation";

import { ArchiveFeed } from "@/components/blog/ArchiveFeed";
import {
  ArchiveIndex,
  ArchivePage,
  archivePageNumber,
} from "@/components/blog/ArchivePage";
import { LinkButton } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { publicDetailFetch, safeApiFetch } from "@/lib/api";
import type { Category, Paginated, Post, Tag } from "@/types/blog";

type TopicSection = "categories" | "tags";

export async function loadTopics(section: TopicSection) {
  const topics = await safeApiFetch<(Category | Tag)[] | null>(
    `/${section}`,
    null,
  );
  return topics
    ?.map((item) => ({
      ...item,
      count: item.post_count ?? item.article_count ?? 0,
      href: `/${section}/${encodeURIComponent(item.slug)}`,
    }))
    .filter((item) => item.count > 0);
}

type TopicResult = ({ category: Category } | { tag: Tag }) & {
  posts: Paginated<Post>;
};

export async function ArchiveTopics({
  section,
  slug,
  page,
}: {
  section: TopicSection;
  slug?: string;
  page?: string;
}) {
  const label = section === "categories" ? "分类" : "标签";
  const topicsRequest = loadTopics(section);
  // Direct links can fetch the stream in parallel with the index. On landing,
  // start with the most populated topic, keeping the original index order.
  const selected =
    slug ??
    (await topicsRequest)?.slice().sort((a, b) => b.count - a.count)[0]?.slug;
  const [topics, result] = await Promise.all([
    topicsRequest,
    selected
      ? publicDetailFetch<TopicResult | undefined>(
          `/${section}/${encodeURIComponent(selected)}/posts?page=${archivePageNumber(page)}&page_size=12`,
          undefined,
        )
      : undefined,
  ]);
  if (slug && result === null) notFound();
  const topic = result && ("category" in result ? result.category : result.tag);

  return (
    <ArchivePage
      section={section}
      index={
        <ArchiveIndex
          title={`${label}索引`}
          items={(topics ?? []).map((item) => ({
            label: section === "tags" ? `# ${item.name}` : item.name,
            href: item.href,
            count: item.count,
            current: item.slug === selected,
          }))}
        />
      }
    >
      {topic && result ? (
        <ArchiveFeed
          posts={result.posts}
          heading={<h2>{topic.name}</h2>}
          description={topic.description}
        />
      ) : (
        <Empty
          title={
            topics && !topics.length
              ? `暂无可浏览的${label}`
              : `${label}加载失败，请稍后重试`
          }
          action={<LinkButton href="/posts">浏览全部文章</LinkButton>}
        />
      )}
    </ArchivePage>
  );
}
