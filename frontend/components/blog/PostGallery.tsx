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
  const topics = new Map(
    posts.items.flatMap(({ category }) =>
      category ? [[category.id, category.name] as const] : [],
    ),
  );
  const filtered =
    active !== null && topics.has(active)
      ? posts.items.filter((post) => post.category?.id === active)
      : posts.items;
  return (
    <>
      <div className="gallery-bar">
        <h2 className="journal-heading">
          {recent ? "最新文章" : "文章列表"}
          <sup aria-live="polite">
            {String(recent ? filtered.length : posts.total).padStart(2, "0")}
          </sup>
        </h2>
        <div className="gallery-controls">
          {topics.size > 1 && recent && (
            <div
              className="gallery-filters"
              role="group"
              aria-label="筛选最新文章"
            >
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={active === null}
                onClick={() => setActive(null)}
              >
                全部
              </Button>
              {Array.from(topics, ([id, label]) => (
                <Button
                  key={id}
                  variant="ghost"
                  size="sm"
                  aria-pressed={active === id}
                  onClick={() => setActive(id)}
                >
                  {label}
                </Button>
              ))}
            </div>
          )}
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
        </div>
      </div>
      {filtered.length ? (
        <div className="post-gallery" data-list={list}>
          {filtered.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="暂无文章"
          description="可以换个关键词或浏览其他分类。"
        />
      )}
      {!recent && <JournalPagination page={posts.page} pages={posts.pages} />}
    </>
  );
}
