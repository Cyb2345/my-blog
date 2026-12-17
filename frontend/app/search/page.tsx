import { JournalPage, TopicLinks } from "@/components/blog/JournalPage";
import { PostGallery, JournalPagination } from "@/components/blog/PostGallery";
import { LinkButton } from "@/components/ui/button";
import { offlinePosts, fallbackCategories, fallbackTags } from "@/lib/fallback";
import Link from "next/link";

import { SearchForm } from "@/components/search/SearchForm";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { Category, Paginated, Post, Tag } from "@/types/blog";

const emptyPage: Paginated<Post> = {
  items: [],
  total: 0,
  page: 1,
  page_size: 10,
  pages: 0,
};

const searchTypes = [
  { label: "全部", value: "all" },
  { label: "文章", value: "posts" },
  { label: "知识库", value: "docs" },
  { label: "分类", value: "categories" },
  { label: "标签", value: "tags" },
] as const;

type SearchType = (typeof searchTypes)[number]["value"];

function normalizeType(value?: string): SearchType {
  return searchTypes.some((item) => item.value === value)
    ? (value as SearchType)
    : "all";
}

function buildTypeHref(keyword: string, type: SearchType) {
  const params = new URLSearchParams();
  if (keyword) params.set("q", keyword);
  if (type !== "all") params.set("type", type);
  const query = params.toString();
  return query ? `/search?${query}` : "/search";
}

function includesKeyword(value: string | null | undefined, keyword: string) {
  return value?.toLowerCase().includes(keyword.toLowerCase()) ?? false;
}

function filterTaxonomies<T extends Category | Tag>(
  items: T[],
  keyword: string,
) {
  if (!keyword) return [];
  return items.filter(
    (item) =>
      includesKeyword(item.name, keyword) ||
      includesKeyword(item.slug, keyword) ||
      includesKeyword(item.description, keyword),
  );
}

function canShow(activeType: SearchType, type: SearchType) {
  return activeType === "all" || activeType === type;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams?: Promise<{ q?: string; type?: string; page?: string }>;
}) {
  const query = (await searchParams) ?? {};
  const keyword = query.q?.trim() ?? "";
  const activeType = normalizeType(query.type);

  const [posts, categories, tags] = await Promise.all([
    keyword
      ? safeApiFetch<Paginated<Post>>(
          `/posts/search?keyword=${encodeURIComponent(keyword)}&page=${Number(query.page) || 1}`,
          offlinePosts({ keyword }),
        )
      : Promise.resolve(emptyPage),
    keyword
      ? safeApiFetch<Category[]>("/categories", fallbackCategories)
      : Promise.resolve([]),
    keyword ? safeApiFetch<Tag[]>("/tags", fallbackTags) : Promise.resolve([]),
  ]);

  const categoryResults = filterTaxonomies(categories, keyword);
  const tagResults = filterTaxonomies(tags, keyword);
  const showPosts = canShow(activeType, "posts");
  const showDocs = canShow(activeType, "docs");
  const showCategories = canShow(activeType, "categories");
  const showTags = canShow(activeType, "tags");
  const hasResults =
    keyword &&
    ((showPosts && posts.items.length > 0) ||
      (showDocs && posts.items.length > 0) ||
      (showCategories && categoryResults.length > 0) ||
      (showTags && tagResults.length > 0));

  return (
    <JournalPage kicker="Search" title="站内搜索">
      <SearchForm activeType={activeType} initialKeyword={keyword} />
      <nav aria-label="筛选结果" className="mb-10 mt-5 flex flex-wrap gap-2">
        {searchTypes.map((type) => (
          <LinkButton
            key={type.value}
            size="sm"
            variant={activeType === type.value ? "primary" : "ghost"}
            aria-current={activeType === type.value ? "page" : undefined}
            href={buildTypeHref(keyword, type.value)}
            className="rounded-full"
          >
            {type.label}
          </LinkButton>
        ))}
      </nav>
      {!keyword ? (
        <EmptyState title="输入关键词开始搜索" />
      ) : !hasResults ? (
        <EmptyState title="没有找到相关内容" description="可以尝试更换关键词" />
      ) : (
        <div className="space-y-10">
          {showPosts && posts.items.length > 0 && <PostGallery posts={posts} />}
          {showDocs && posts.items.length > 0 && (
            <section>
              <h2 className="journal-heading">知识库文档</h2>
              {posts.items.map((post) => (
                <Link
                  className="journal-row"
                  href={"/docs/" + post.slug}
                  key={post.id}
                >
                  {post.title}
                  <time className="ml-auto hidden sm:block">
                    {formatDate(post.updated_at)}
                  </time>
                </Link>
              ))}
              {!showPosts && (
                <JournalPagination page={posts.page} pages={posts.pages} />
              )}
            </section>
          )}
          {showCategories && categoryResults.length > 0 && (
            <section>
              <h2 className="journal-heading">分类</h2>
              {categoryResults.map((item) => (
                <Link
                  key={item.id}
                  href={"/categories/" + item.slug}
                  className="journal-row"
                >
                  {item.name}
                  <span>{item.description}</span>
                </Link>
              ))}
            </section>
          )}
          {showTags && tagResults.length > 0 && (
            <section>
              <h2 className="journal-heading mb-5">标签</h2>
              <TopicLinks tags={tagResults} />
            </section>
          )}
        </div>
      )}
    </JournalPage>
  );
}
