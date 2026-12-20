"use client";

import { LayoutGrid, List } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PostCard } from "@/components/blog/PostCard";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Pagination } from "@/components/ui/pagination";
import type { Paginated, Post } from "@/types/blog";

export function JournalPagination({
  page,
  pages,
}: {
  page: number;
  pages: number;
}) {
  const router = useRouter();
  if (pages <= 1) return null;
  return (
    <Pagination
      page={page}
      totalPages={pages}
      className="mt-10"
      onPageChange={(next) => {
        const query = new URLSearchParams(window.location.search);
        query.set("page", String(next));
        router.push(window.location.pathname + "?" + query);
      }}
    />
  );
}

export function PostGallery({
  posts,
  recent = false,
}: {
  posts: Paginated<Post>;
  recent?: boolean;
}) {
  const [list, setList] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const topics = new Map<number, string>();
  if (recent) {
    for (const { category } of posts.items) {
      if (category?.name.trim() && category.slug.trim()) {
        topics.set(category.id, category.name.trim());
      }
    }
  }
  const selected =
    topics.size > 1 && active !== null && topics.has(active) ? active : null;
  const filtered =
    selected === null
      ? posts.items
      : posts.items.filter((post) => post.category?.id === selected);
  const spread = recent && !list && filtered.length >= 3;

  return (
    <section aria-label={recent ? "最新文章" : "文章"}>
      <div className="gallery-bar">
        {recent && <h2>最新文章</h2>}
        <span className="gallery-count" aria-live="polite">
          {recent ? filtered.length : posts.total} 篇
        </span>
        {topics.size > 1 && (
          <div
            className="gallery-filters"
            role="group"
            aria-label="筛选最新文章"
          >
            <Button
              variant="ghost"
              size="sm"
              aria-pressed={selected === null}
              onClick={() => setActive(null)}
            >
              全部
            </Button>
            {Array.from(topics, ([id, label]) => (
              <Button
                key={id}
                variant="ghost"
                size="sm"
                aria-pressed={selected === id}
                onClick={() => setActive(id)}
              >
                {label}
              </Button>
            ))}
          </div>
        )}
        {filtered.length > 0 && (
          <div
            className="gallery-switch"
            role="group"
            aria-label="文章显示方式"
          >
            <IconButton
              size="sm"
              label="网格视图"
              variant="ghost"
              aria-pressed={!list}
              onClick={() => setList(false)}
            >
              <LayoutGrid />
            </IconButton>
            <IconButton
              size="sm"
              label="列表视图"
              variant="ghost"
              aria-pressed={list}
              onClick={() => setList(true)}
            >
              <List />
            </IconButton>
          </div>
        )}
      </div>
      {filtered.length ? (
        <div
          className={spread ? "post-gallery post-spread" : "post-gallery"}
          data-list={list}
        >
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} recent={recent} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="暂无文章"
          description={recent ? undefined : "可以换个关键词或浏览其他分类。"}
        />
      )}
      {!recent && <JournalPagination page={posts.page} pages={posts.pages} />}
    </section>
  );
}
