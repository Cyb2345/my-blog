import Link from "next/link";
import { notFound } from "next/navigation";

import { PostGallery } from "@/components/blog/PostGallery";
import { JournalPage } from "@/components/blog/JournalPage";
import { publicDetailFetch } from "@/lib/api";
import { fallbackCategories, offlinePosts } from "@/lib/fallback";
import type { Category, Paginated, Post } from "@/types/blog";

type CategoryPosts = {
  category: Category;
  posts: Paginated<Post>;
};

export default async function CategoryPostsPage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
  params: Promise<{ slug: string }>;
}) {
  const page = Number((await searchParams).page) || 1;
  const { slug } = await params;
  const fallbackCategory = fallbackCategories.find(
    (category) => category.slug === slug,
  );
  const fallbackData: CategoryPosts | null = fallbackCategory
    ? { category: fallbackCategory, posts: offlinePosts({ category: slug }) }
    : null;
  const data = await publicDetailFetch<CategoryPosts>(
    `/categories/${encodeURIComponent(slug)}/posts?page=${page}&page_size=12`,
    fallbackData,
  );
  if (!data?.category) notFound();

  return (
    <JournalPage
      kicker={<Link href="/categories">← 全部分类</Link>}
      title={data.category.name}
      description={data.category.description}
    >
      <PostGallery posts={data.posts} />
    </JournalPage>
  );
}
