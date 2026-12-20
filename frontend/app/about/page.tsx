import { ArrowRight, MessageCircle } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { JournalPage } from "@/components/blog/JournalPage";
import { LinkButton } from "@/components/ui/button";
import { safeApiFetch } from "@/lib/api";
import { serverApiFetch } from "@/lib/serverApi";
import type { Category, SiteConfig } from "@/types/blog";

export default async function AboutPage() {
  const [site, runtime, categories] = await Promise.all([
    serverApiFetch<SiteConfig>("/site/config", {}),
    serverApiFetch<{ open_message?: boolean }>("/site/runtime-options", {}),
    safeApiFetch<Category[]>("/categories", []),
  ]);
  const description =
    site.site_description?.trim() || site.hero_description?.trim();
  const topics = categories
    .filter((category) => (category.post_count ?? 0) > 0)
    .slice(0, 5);

  return (
    <JournalPage title="关于本站">
      <div className="grid items-center gap-8 lg:grid-cols-2">
        <Image
          src="/images/desk.webp"
          alt="夜色中的开发工作台"
          width={1200}
          height={600}
          unoptimized
          className="aspect-[2/1] w-full rounded-lg object-cover lg:aspect-[3/2]"
        />
        <div className="min-w-0 space-y-6 [overflow-wrap:anywhere]">
          {site.site_name?.trim() && (
            <h2 className="journal-heading">{site.site_name}</h2>
          )}
          {description && (
            <p className="max-w-prose whitespace-pre-line leading-8">
              {description}
            </p>
          )}
          {topics.length > 0 && (
            <nav className="topic-links" aria-label="文章分类">
              {topics.map((topic) => (
                <Link key={topic.id} href={"/categories/" + topic.slug}>
                  {topic.name}
                  <sup>{topic.post_count} 篇</sup>
                </Link>
              ))}
            </nav>
          )}
          <div className="flex flex-wrap gap-3">
            <LinkButton href="/posts">
              浏览文章 <ArrowRight aria-hidden="true" />
            </LinkButton>
            {runtime.open_message !== false && (
              <LinkButton href="/message" variant="outline">
                <MessageCircle aria-hidden="true" /> 给我留言
              </LinkButton>
            )}
          </div>
        </div>
      </div>
    </JournalPage>
  );
}
