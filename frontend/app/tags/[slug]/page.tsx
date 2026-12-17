import Link from "next/link";
import { notFound } from "next/navigation";

import { PostGallery } from "@/components/blog/PostGallery";
import { JournalPage } from "@/components/blog/JournalPage";
import { publicDetailFetch } from "@/lib/api";
import { offlinePosts, fallbackTags } from "@/lib/fallback";
import type { Paginated, Post, Tag } from "@/types/blog";

type TagPosts = {
  tag: Tag;
  posts: Paginated<Post>;
};

export default async function TagPostsPage({
  params,
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
  params: Promise<{ slug: string }>;
}) {
  const page = Number((await searchParams).page) || 1;
  const { slug } = await params;
  const fallbackTag = fallbackTags.find((tag) => tag.slug === slug);
  const fallbackData: TagPosts | null = fallbackTag
    ? { tag: fallbackTag, posts: offlinePosts({ tag: slug }) }
    : null;
  const data = await publicDetailFetch<TagPosts>(
    `/tags/${encodeURIComponent(slug)}/posts?page=${page}&page_size=12`,
    fallbackData,
  );
  if (!data?.tag) notFound();

  return (
    <JournalPage
      kicker={<Link href="/tags">← 全部标签</Link>}
      title={data.tag.name}
      description={data.tag.description}
    >
      <PostGallery posts={data.posts} />
    </JournalPage>
  );
}
