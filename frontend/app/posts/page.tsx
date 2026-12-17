import { Search } from "lucide-react";
import { JournalPage } from "@/components/blog/JournalPage";
import { PostGallery } from "@/components/blog/PostGallery";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { safeApiFetch } from "@/lib/api";
import { offlinePosts } from "@/lib/fallback";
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
  const query = await searchParams;
  const params = new URLSearchParams({ page_size: "12" });
  for (const key of ["keyword", "category", "tag", "page"] as const)
    if (query[key]) params.set(key, query[key]);
  const posts = await safeApiFetch<Paginated<Post>>(
    "/posts?" + params,
    offlinePosts(query),
  );
  return (
    <JournalPage
      kicker="Archive"
      title="全部文章"
      actions={
        <form action="/posts" className="flex w-full gap-2 sm:w-80">
          {query.category && (
            <input type="hidden" name="category" value={query.category} />
          )}
          {query.tag && <input type="hidden" name="tag" value={query.tag} />}
          <Input
            name="keyword"
            aria-label="搜索关键词"
            defaultValue={query.keyword}
            placeholder="搜索标题、摘要或正文"
          />
          <IconButton
            label="搜索文章"
            variant="primary"
            type="submit"
            className="shrink-0"
          >
            <Search />
          </IconButton>
        </form>
      }
    >
      <PostGallery posts={posts} />
    </JournalPage>
  );
}
