import { ArrowRight } from "lucide-react";
import { JournalHero } from "@/components/blog/JournalHero";
import { PostGallery } from "@/components/blog/PostGallery";
import { LinkButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { serverApiFetch } from "@/lib/serverApi";
import type { Paginated, Post, SiteConfig } from "@/types/blog";

const recentLimit = 6;
const starterNotice =
  "欢迎来到技术札记。这里把排障现场、部署经验、自动化脚本和后端学习沉淀成可复用的个人知识库。";

export default async function HomePage() {
  const [posts, config, background] = await Promise.all([
    safeApiFetch<Paginated<Post> | null>(
      `/posts?page_size=${recentLimit}`,
      null,
    ),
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
  const notice = config.home_notice_text?.trim();

  return (
    <>
      <JournalHero config={heroConfig} background={background.image_url} />
      <div className="site-shell journal-home" id="home-content">
        {posts ? (
          <PostGallery posts={posts} recent />
        ) : (
          <EmptyState title="文章加载失败" description="请稍后刷新页面重试。" />
        )}
        {posts && posts.total > recentLimit && (
          <div className="home-archive">
            <LinkButton href="/posts" variant="outline">
              全部文章 <ArrowRight aria-hidden="true" />
            </LinkButton>
          </div>
        )}
        {notice && notice !== starterNotice && (
          <aside className="home-notice" aria-label="站点公告">
            {notice}
          </aside>
        )}
      </div>
    </>
  );
}
