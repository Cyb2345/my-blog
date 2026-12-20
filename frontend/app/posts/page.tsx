import { Search } from "lucide-react";

import { ArchiveFeed } from "@/components/blog/ArchiveFeed";
import {
  ArchiveIndex,
  ArchivePage,
  archivePageNumber,
} from "@/components/blog/ArchivePage";
import { loadTopics } from "@/components/blog/ArchiveTopics";
import { LinkButton } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { safeApiFetch } from "@/lib/api";
import type { Paginated, Post } from "@/types/blog";

type Query = {
  keyword?: string;
  page?: string;
  category?: string;
  tag?: string;
};

export default async function PostsPage({
  searchParams,
}: {
  searchParams: Promise<Query>;
}) {
  const { page, keyword: rawKeyword, category, tag } = await searchParams;
  const keyword = typeof rawKeyword === "string" ? rawKeyword.trim() : "";
  const filters = new URLSearchParams();
  if (keyword) filters.set("keyword", keyword);
  if (tag) filters.set("tag", tag);

  function categoryHref(slug?: string) {
    const params = new URLSearchParams(filters);
    if (slug) params.set("category", slug);
    return params.size ? `/posts?${params}` : "/posts";
  }

  const params = new URLSearchParams(filters);
  if (category) params.set("category", category);
  params.set("page", String(archivePageNumber(page)));
  params.set("page_size", "12");
  const [posts, categories] = await Promise.all([
    safeApiFetch<Paginated<Post> | null>(`/posts?${params}`, null),
    loadTopics("categories"),
  ]);
  const tagName = posts?.items[0]?.tags?.find((item) => item.slug === tag)?.name;

  return (
    <ArchivePage
      section="posts"
      index={
        categories?.length ? (
          <ArchiveIndex
            title="按分类筛选"
            items={[
              { label: "不限分类", href: categoryHref(), current: !category },
              ...categories.map((item) => ({
                label: item.name,
                href: categoryHref(item.slug),
                count: filters.size ? undefined : item.count,
                current: item.slug === category,
              })),
            ]}
          />
        ) : null
      }
    >
      <ArchiveFeed
        posts={posts}
        heading={
          <form action="/posts" role="search" className="archive-query">
            {category && (
              <input type="hidden" name="category" value={category} />
            )}
            {tag && <input type="hidden" name="tag" value={tag} />}
            <Input
              key={keyword}
              name="keyword"
              type="search"
              aria-label="搜索关键词"
              defaultValue={keyword}
              placeholder="搜索标题、摘要或正文"
              className="min-w-0"
            />
            <IconButton label="搜索文章" variant="primary" type="submit">
              <Search />
            </IconButton>
            {(category || filters.size > 0) && (
              <LinkButton href="/posts" variant="text" size="sm">
                清除筛选
              </LinkButton>
            )}
          </form>
        }
        description={tag ? `当前标签：#${tagName ?? tag}` : undefined}
      />
    </ArchivePage>
  );
}
