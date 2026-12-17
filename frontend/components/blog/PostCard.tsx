import { ArrowUpRight, Eye } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDate, getPostCover } from "@/lib/utils";
import type { Post } from "@/types/blog";

export function PostCard({ post }: { post: Post }) {
  const href = "/posts/" + post.slug;
  const date = post.published_at ?? post.created_at;
  return (
    <article className="post-tile">
      <div className="post-cover">
        <Link
          href={href}
          aria-label={post.title}
          tabIndex={-1}
          className="absolute inset-0"
        >
          <Image
            src={getPostCover(post)}
            alt=""
            fill
            unoptimized
            sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 32vw"
          />
        </Link>
        {post.category && (
          <Link
            href={"/categories/" + post.category.slug}
            className="post-topic"
          >
            {post.category.name}
          </Link>
        )}
      </div>
      <div className="min-w-0">
        <div className="post-meta">
          <time dateTime={date}>{formatDate(date)}</time>
          <span>
            <Eye size={15} aria-hidden="true" />
            {post.view_count} 次阅读
          </span>
        </div>
        <h2>
          <Link href={href}>
            {post.title}
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </h2>
        <p className="line-clamp-2 text-sm leading-6 text-muted-foreground">
          {post.summary}
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          {post.tags?.map((tag) => (
            <Link key={tag.id} href={"/tags/" + tag.slug}>
              # {tag.name}
            </Link>
          ))}
        </div>
      </div>
    </article>
  );
}
