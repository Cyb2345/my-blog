import { ArrowLeft, ArrowRight, Eye } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownToc } from "@/components/blog/MarkdownToc";
import { MarkdownView } from "@/components/blog/MarkdownView";
import { DocsNav } from "@/components/docs/DocsNav";
import { publicDetailFetch, safeApiFetch } from "@/lib/api";
import { buildDocTree } from "@/lib/docs";
import { fallbackPage, fallbackPosts } from "@/lib/fallback";
import { extractToc } from "@/lib/markdown";
import { formatDate, getPostCover } from "@/lib/utils";
import type { Paginated, Post, PostDetail } from "@/types/blog";

export async function Reader({
  slug,
  docs = false,
}: {
  slug: string;
  docs?: boolean;
}) {
  const sample = fallbackPosts.find((item) => item.slug === slug);
  const [detail, library] = await Promise.all([
    publicDetailFetch<PostDetail>(
      "/posts/" + encodeURIComponent(slug),
      sample
        ? {
            post: { ...sample, content: sample.content ?? "" },
            previous: null,
            next: null,
          }
        : null,
    ),
    docs
      ? safeApiFetch<Paginated<Post>>("/posts?page_size=100", fallbackPage)
      : null,
  ]);
  if (!detail?.post) notFound();
  const { post, previous, next } = detail;
  const content = post.content.replace(
    /^\s*#[ \t]+([^\n]+)/,
    (match, heading: string) =>
      heading.trim() === post.title.trim() ? "" : match,
  );
  const toc = extractToc(content);
  return (
    <div className="site-shell journal-reader" data-library={docs}>
      {library && (
        <DocsNav groups={buildDocTree(library.items)} activeSlug={slug} />
      )}
      <article className="min-w-0">
        <Link
          className="inline-flex items-center gap-2 text-sm text-muted-foreground"
          href={docs ? "/docs" : "/posts"}
        >
          <ArrowLeft size={16} />
          {docs ? "知识库" : "全部文章"}
        </Link>
        <h1>{post.title}</h1>
        <div className="post-meta flex-wrap">
          {post.category && (
            <Link
              href={"/categories/" + post.category.slug}
              className="text-primary"
            >
              {post.category.name}
            </Link>
          )}
          {!docs && (
            <time>{formatDate(post.published_at ?? post.created_at)}</time>
          )}
          <time>更新于 {formatDate(post.updated_at)}</time>
          {!docs && (
            <span>
              <Eye size={15} />
              {post.view_count}
            </span>
          )}
        </div>
        {post.summary && (
          <p className="my-6 text-lg leading-8 text-muted-foreground">
            {post.summary}
          </p>
        )}
        {!docs && (
          <div className="reader-cover">
            <Image
              src={getPostCover(post)}
              fill
              priority
              unoptimized
              alt=""
              className="object-cover"
            />
          </div>
        )}
        <MarkdownToc items={toc} mode="mobile" />
        <div className="mt-6">
          <MarkdownView content={content} />
        </div>
        <div className="mt-8 flex flex-wrap gap-4 text-sm text-muted-foreground">
          {post.tags?.map((tag) => (
            <Link key={tag.id} href={"/tags/" + tag.slug}>
              # {tag.name}
            </Link>
          ))}
        </div>
        {!docs && (previous || next) && (
          <nav
            className="mt-8 flex flex-wrap justify-between gap-4 border-t border-border pt-6"
            aria-label="更多文章"
          >
            {previous && (
              <Link href={"/posts/" + previous.slug}>
                <ArrowLeft className="inline" size={16} /> 上一篇：
                {previous.title}
              </Link>
            )}
            {next && (
              <Link className="ml-auto" href={"/posts/" + next.slug}>
                下一篇：{next.title} <ArrowRight className="inline" size={16} />
              </Link>
            )}
          </nav>
        )}
      </article>
      <MarkdownToc items={toc} />
    </div>
  );
}
