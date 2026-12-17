import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { JournalHero } from "@/components/blog/JournalHero";
import { TopicLinks } from "@/components/blog/JournalPage";
import { PostGallery } from "@/components/blog/PostGallery";
import { LinkButton } from "@/components/ui/button";
import { serverApiFetch } from "@/lib/serverApi";
import { safeApiFetch } from "@/lib/api";
import { fallbackCategories, fallbackPage, fallbackTags } from "@/lib/fallback";
import type { Category, Paginated, Post, SiteConfig, Tag } from "@/types/blog";

export default async function HomePage() {
  const [posts, categories, tags, config, background] = await Promise.all([
    safeApiFetch<Paginated<Post>>("/posts?page_size=6", fallbackPage),
    safeApiFetch<Category[]>("/categories", fallbackCategories),
    safeApiFetch<Tag[]>("/tags", fallbackTags),
    serverApiFetch<SiteConfig>("/site/config", {}),
    safeApiFetch<{ image_url?: string }>("/site/home-background", {}),
  ]);
  const heroConfig = Object.fromEntries(
    Object.entries(config).filter(
      ([key]) =>
        key.startsWith("hero_") ||
        key === "site_name" ||
        key === "home_show_scroll_indicator",
    ),
  );
  return (
    <>
      <JournalHero config={heroConfig} background={background.image_url} />
      <div className="site-shell journal-home" id="home-content">
        <PostGallery posts={posts} recent />
        <div className="mt-10 flex justify-center">
          <LinkButton
            variant="outline"
            href="/posts"
            className="rounded-full px-6"
          >
            全部文章 <ArrowRight />
          </LinkButton>
        </div>
        <section className="journal-explore">
          <div>
            <p className="journal-kicker">Field notes</p>
            <h2 className="journal-heading">
              <Link href="/docs">
                知识库 <ArrowUpRight className="inline" />
              </Link>
            </h2>
            <p className="my-5 max-w-md leading-7 text-muted-foreground">
              {config.home_notice_text ||
                "从命令行到生产环境，把每一次排障、部署与开发的经验整理成可以反复查阅的笔记。"}
            </p>
            <TopicLinks tags={tags.slice(0, 8)} />
          </div>
          <div>
            {categories.slice(0, 5).map(({ id, slug, name, post_count }) => (
              <Link
                key={id}
                href={"/categories/" + slug}
                className="journal-row"
              >
                <strong>{name}</strong>
                <span className="ml-auto">{post_count ?? 0} 篇</span>
                <ArrowUpRight />
              </Link>
            ))}
            <Link href="/categories" className="journal-row">
              浏览全部分类 <ArrowRight className="ml-auto" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
