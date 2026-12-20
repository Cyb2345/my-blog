import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

import { PostCard } from "@/components/blog/PostCard";
import { JournalPagination } from "@/components/blog/PostGallery";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDate, getPostCover } from "@/lib/utils";
import type { Paginated, Post } from "@/types/blog";

export function ArchiveRows({
  items,
  docs = false,
}: {
  items: Post[];
  docs?: boolean;
}) {
  return (
    <div className="post-gallery" data-list="true">
      {items.map((post) =>
        docs ? (
          <Link
            className="post-tile"
            key={post.id}
            href={`/docs/${encodeURIComponent(post.slug)}`}
            prefetch={false}
          >
            <div className="post-copy">
              <time className="post-byline" dateTime={post.updated_at}>
                更新于 {formatDate(post.updated_at)}
              </time>
              <h3 className="post-title">{post.title}</h3>
              {post.summary && <p className="post-summary">{post.summary}</p>}
            </div>
            <div className="post-cover">
              <Image src={getPostCover(post)} alt="" fill unoptimized />
            </div>
          </Link>
        ) : (
          <PostCard key={post.id} post={post} />
        ),
      )}
    </div>
  );
}

export function ArchiveFeed({
  posts,
  heading,
  description,
  docs,
  children,
}: {
  posts: Paginated<Post> | null;
  heading: ReactNode;
  description?: string | null;
  docs?: boolean;
  children?: ReactNode;
}) {
  return (
    <>
      <div className="archive-toolbar">
        {heading}
        {posts && <span>共 {posts.total} 篇</span>}
      </div>
      {description && <p className="archive-description">{description}</p>}
      {!posts ? (
        <EmptyState title="文章加载失败，请稍后重试" />
      ) : posts.items.length ? (
        children ?? <ArchiveRows items={posts.items} docs={docs} />
      ) : (
        <EmptyState
          title={posts.total ? "本页暂无文章" : "没有找到相关文章"}
          description="试试其他关键词或浏览其他主题。"
        />
      )}
      {posts && <JournalPagination page={posts.page} pages={posts.pages} />}
    </>
  );
}
