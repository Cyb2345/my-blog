import type { SiteConfig } from "@/types/blog";

// Translate the initial seed values at the presentation boundary. Never update
// persisted settings just because the front page uses a new design.
const starterTitle = "把运维现场、DevOps 实践和 Python 学习写成自己的知识库";
const starterDescription =
  "这里记录 Linux、Docker、网络、数据库、云服务器和自动化运维中的真实问题，也记录一点慢慢学会后端开发的过程。";

export function heroCopy(config: SiteConfig) {
  return {
    hero_title:
      config.hero_title && config.hero_title !== starterTitle
        ? config.hero_title
        : config.site_name || "技术札记",
    hero_description:
      config.hero_description && config.hero_description !== starterDescription
        ? config.hero_description
        : "记录运维现场、DevOps 实践与 Python 开发的点滴。",
  };
}

export const starterCover = "/images/blog-hero.png";
export const brandIcon = "/images/terminal-cat.svg";

// The original square logo was also saved as the site's favicon.
const legacyLogo =
  "https://img.ccby.us/images/general/2026/06/logo1_6b69ab355d.webp";
export function resolveBrandIcon(url?: string) {
  return !url || url === legacyLogo ? brandIcon : url;
}

export const journalScenes = [
  "/images/hero.webp",
  "/images/sea.webp",
  "/images/desk.webp",
  "/images/lake.webp",
] as const;
