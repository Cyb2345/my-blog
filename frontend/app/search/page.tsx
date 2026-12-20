import Link from "next/link";

import { ArchiveFeed } from "@/components/blog/ArchiveFeed";
import {
  ArchiveIndex,
  ArchivePage,
  archivePageNumber,
} from "@/components/blog/ArchivePage";
import { loadTopics } from "@/components/blog/ArchiveTopics";
import { SearchForm } from "@/components/search/SearchForm";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import type { Paginated, Post } from "@/types/blog";

const searchTypes = [
  { label: "全部", value: "all" },
  { label: "文章", value: "posts" },
  { label: "知识库", value: "docs" },
  { label: "分类", value: "categories" },
  { label: "标签", value: "tags" },
] as const;

type SearchType = (typeof searchTypes)[number]["value"];

function searchHref(keyword: string, type: SearchType) {
  const params = new URLSearchParams();
  if (keyword) params.set("q", keyword);
  if (type !== "all") params.set("type", type);
  return params.size ? `/search?${params}` : "/search";
}

async function matchingTopics(section: "categories" | "tags", keyword: string) {
  const topics = await loadTopics(section);
  const query = keyword.toLowerCase();
  return topics?.filter((topic) =>
    [topic.name, topic.slug, topic.description].some((value) =>
      value?.toLowerCase().includes(query),
    ),
  );
}

async function SearchResults({
  keyword,
  type,
  page,
}: {
  keyword: string;
  type: SearchType;
  page: number;
}) {
  // Articles and library entries are two views of the same records.
  const params = new URLSearchParams({ keyword, page: String(page) });
  const [posts, categories, tags] = await Promise.all([
    type === "all" || type === "posts" || type === "docs"
      ? safeApiFetch<Paginated<Post> | null>(`/posts/search?${params}`, null)
      : undefined,
    type === "all" || type === "categories"
      ? matchingTopics("categories", keyword)
      : [],
    type === "all" || type === "tags" ? matchingTopics("tags", keyword) : [],
  ]);
  const failed = posts === null || !categories || !tags;
  if (!posts?.total && !categories?.length && !tags?.length) {
    return failed ? (
      <EmptyState title="搜索失败，请稍后重试" />
    ) : (
      <EmptyState title="没有找到相关内容" description="可以尝试更换关键词" />
    );
  }

  return (
    <>
      {failed && <p role="status">部分搜索结果加载失败，请稍后重试。</p>}
      {[
        { label: "分类", items: categories },
        { label: "标签", items: tags },
      ].map(({ label, items }) => {
        if (!items?.length) return null;
        return (
          <section className="archive-matches" key={label}>
            <h2>{label}</h2>
            <div>
              {items.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  title={item.description ?? undefined}
                  prefetch={false}
                >
                  {item.name} <small>{item.count}</small>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
      {posts && posts.total > 0 && (
        <ArchiveFeed
          posts={posts}
          heading={<h2>{type === "docs" ? "知识库文档" : "相关文章"}</h2>}
          docs={type === "docs"}
        />
      )}
    </>
  );
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; type?: string; page?: string }>;
}) {
  const query = await searchParams;
  const keyword = typeof query.q === "string" ? query.q.trim() : "";
  const activeType =
    searchTypes.find((item) => item.value === query.type)?.value ?? "all";

  return (
    <ArchivePage
      section="search"
      index={
        <ArchiveIndex
          title="搜索范围"
          items={searchTypes.map(({ label, value }) => ({
            label,
            href: searchHref(keyword, value),
            current: activeType === value,
          }))}
        />
      }
    >
      <div className="archive-search">
        <SearchForm activeType={activeType} initialKeyword={keyword} />
      </div>
      {keyword ? (
        <SearchResults
          keyword={keyword}
          type={activeType}
          page={archivePageNumber(query.page)}
        />
      ) : (
        <EmptyState title="输入关键词开始搜索" />
      )}
    </ArchivePage>
  );
}
