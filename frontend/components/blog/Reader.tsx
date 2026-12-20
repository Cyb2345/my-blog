import { ArrowLeft, ArrowRight, Eye } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarkdownToc } from "@/components/blog/MarkdownToc";
import { MarkdownView } from "@/components/blog/MarkdownView";
import { DocsNav } from "@/components/docs/DocsNav";
import { LinkButton } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { publicDetailFetch } from "@/lib/api";
import type { DocTreeGroup, DocTreeItem } from "@/lib/docs";
import { starterCover } from "@/lib/journal";
import { extractToc } from "@/lib/markdown";
import { formatDate, getAssetUrl } from "@/lib/utils";
import type { PostDetail } from "@/types/blog";

export function ReaderNotice({
  docs,
  missing = false,
}: {
  docs: boolean;
  missing?: boolean;
}) {
  const subject = docs ? "文档" : "文章";
  return (
    <div className="site-shell journal-page">
      <Empty
        title={
          missing
            ? subject + "不存在或已下线"
            : subject + "加载失败，请稍后重试"
        }
        action={
          <LinkButton href={docs ? "/docs" : "/posts"}>
            <ArrowLeft aria-hidden="true" />
            {docs ? "返回知识库" : "浏览全部文章"}
          </LinkButton>
        }
      />
    </div>
  );
}

function ReaderPager({
  docs,
  previous,
  next,
}: {
  docs: boolean;
  previous?: DocTreeItem | null;
  next?: DocTreeItem | null;
}) {
  if (!previous && !next) return null;
  const base = docs ? "/docs/" : "/posts/";
  return (
    <nav
      className="mt-8 grid gap-5 border-t border-border pt-6 sm:grid-cols-2"
      aria-label={docs ? "相邻文档" : "相邻文章"}
    >
      {previous && (
        <Link href={base + previous.slug} className="min-w-0">
          <span className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
            <ArrowLeft size={16} aria-hidden="true" /> 上一篇
          </span>
          <strong>{previous.title}</strong>
        </Link>
      )}
      {next && (
        <Link
          href={base + next.slug}
          className="min-w-0 text-right sm:col-start-2"
        >
          <span className="mb-1 flex items-center justify-end gap-2 text-sm text-muted-foreground">
            下一篇 <ArrowRight size={16} aria-hidden="true" />
          </span>
          <strong>{next.title}</strong>
        </Link>
      )}
    </nav>
  );
}

export async function Reader({
  slug,
  library,
}: {
  slug: string;
  library?: Promise<{ groups: DocTreeGroup[]; query: string }>;
}) {
  const [detail, index] = await Promise.all([
    publicDetailFetch<PostDetail | undefined>(
      "/posts/" + encodeURIComponent(slug),
      undefined,
    ).catch(() => undefined),
    library,
  ]);
  const docs = Boolean(index);
  if (detail === null) notFound();
  if (!detail?.post) return <ReaderNotice docs={docs} />;

  const { post } = detail;
  const content = post.content.replace(
    /^\s*#[ \t]+([^\n]+)/,
    (match, heading: string) =>
      heading.trim() === post.title.trim() ? "" : match,
  );
  const toc = extractToc(content);
  const summary = post.summary?.trim();
  const hasContent = Boolean(content.trim());
  const showSummary =
    summary &&
    summary !== post.title.trim() &&
    !content.trimStart().startsWith(summary);
  const cover = post.cover_image?.trim();
  const published = post.published_at ?? post.created_at;
  const publishedDate = formatDate(published);
  const updated = formatDate(post.updated_at);
  const entries = index?.groups.flatMap((group) => group.items) ?? [];
  const current = entries.findIndex((entry) => entry.id === post.id);
  const directory = index && current >= 0 ? index.groups : null;

  return (
    <div
      className="site-shell journal-reader"
      data-library={Boolean(directory)}
    >
      {directory && (
        <DocsNav groups={directory} activeSlug={entries[current].slug} />
      )}
      <article className="min-w-0">
        <Link
          className="inline-flex items-center gap-2 text-sm text-muted-foreground"
          href={index ? "/docs" + index.query : "/posts"}
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {docs ? "知识库" : "全部文章"}
        </Link>
        <h1>{post.title}</h1>
        <div className="post-meta">
          {post.author?.nickname?.trim() && <span>{post.author.nickname}</span>}
          {post.category && (
            <Link
              href={"/categories/" + post.category.slug}
              className="text-primary"
            >
              {post.category.name}
            </Link>
          )}
          {!docs && <time dateTime={published}>发布于 {publishedDate}</time>}
          {(docs || updated !== publishedDate) && (
            <time dateTime={post.updated_at}>更新于 {updated}</time>
          )}
          {!docs && (
            <span>
              <Eye size={15} aria-hidden="true" />
              {post.view_count} 次阅读
            </span>
          )}
        </div>
        {showSummary && (
          <p className="my-5 leading-8 text-muted-foreground">{summary}</p>
        )}
        {!docs && cover && cover !== starterCover && (
          <div className="reader-cover">
            <Image
              src={getAssetUrl(cover)}
              fill
              priority
              unoptimized
              alt=""
              className="object-cover"
            />
          </div>
        )}
        {hasContent ? (
          <div className="reader-body">
            <MarkdownToc items={toc} mode="mobile" />
            <MarkdownView content={content} />
          </div>
        ) : (
          !showSummary && <Empty title="暂无正文" className="mt-6 min-h-0" />
        )}
        {post.tags?.length > 0 && (
          <nav className="topic-links mt-8" aria-label="相关标签">
            {post.tags.map((tag) => (
              <Link key={tag.id} href={"/tags/" + tag.slug}>
                <span>#</span>
                {tag.name}
              </Link>
            ))}
          </nav>
        )}
        {(!docs || directory) && (
          <ReaderPager
            docs={docs}
            previous={docs ? entries[current - 1] : detail.previous}
            next={docs ? entries[current + 1] : detail.next}
          />
        )}
      </article>
      <MarkdownToc items={toc} />
    </div>
  );
}
