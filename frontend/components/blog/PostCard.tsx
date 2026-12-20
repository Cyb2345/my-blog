import { Eye } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDate, getPostCover } from "@/lib/utils";
import type { Post } from "@/types/blog";

export function PostCard({
  post,
  recent = false,
}: {
  post: Post;
  recent?: boolean;
}) {
  const href = "/posts/" + post.slug;
  const date = post.published_at ?? post.created_at;
  const category = post.category;
  const tags = post.tags?.filter(
    (tag) => tag.name.trim() && tag.slug.trim() && tag.name !== category?.name,
  );
  const Heading = recent ? "h3" : "h2";

  return (
    <article className="post-tile">
      <Link
        href={href}
        className="post-cover"
        tabIndex={-1}
        aria-label={post.title}
      >
        <Image src={getPostCover(post)} alt="" fill unoptimized />
      </Link>
      <div className="post-copy">
        <div className="post-byline">
          {category?.name.trim() && category.slug.trim() && (
            <Link className="post-topic" href={"/categories/" + category.slug}>
              {category.name}
            </Link>
          )}
          <time dateTime={date}>{formatDate(date)}</time>
          <span>
            <Eye size={14} aria-hidden="true" />
            {post.view_count} <span className="sr-only">次阅读</span>
          </span>
        </div>
        <Heading className="post-title">
          <Link href={href}>{post.title}</Link>
        </Heading>
        {post.summary?.trim() && <p className="post-summary">{post.summary}</p>}
        {tags?.length > 0 && (
          <div className="post-tags">
            {tags.map((tag) => (
              <Link key={tag.id} href={"/tags/" + tag.slug}>
                #{tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}
