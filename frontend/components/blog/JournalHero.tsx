"use client";

import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { LinkButton } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { heroCopy, journalScenes, starterCover } from "@/lib/journal";
import { getAssetUrl } from "@/lib/utils";
import type { SiteConfig } from "@/types/blog";

export function JournalHero({
  config,
  background,
}: {
  config: SiteConfig;
  background?: string;
}) {
  const [index, setIndex] = useState(0);
  const [failedImage, setFailedImage] = useState<string>();
  const configured = [background?.trim(), config.hero_image?.trim()].find(
    (src) => src && src !== starterCover,
  );
  const custom = configured && configured !== failedImage;
  const { hero_title: title, hero_description: description } = heroCopy(config);
  const fit = config.hero_image_display;
  const badge = (config.hero_badge ?? "个人技术博客").trim();
  const primary = config.hero_primary_href?.trim() || "/posts";
  const secondary = config.hero_secondary_href?.trim() || "/docs";
  const showScroll =
    config.home_show_scroll_indicator !== "false" &&
    primary !== "#home-content" &&
    secondary !== "#home-content";
  const count = journalScenes.length;

  return (
    <section className="journal-hero" aria-labelledby="home-title">
      <Image
        src={custom ? getAssetUrl(configured) : journalScenes[index]}
        unoptimized
        fill
        priority
        fetchPriority="high"
        alt=""
        className="journal-scene"
        onError={custom ? () => setFailedImage(configured) : undefined}
        style={{
          objectFit:
            fit === "auto" ? "none" : fit === "contain" ? "contain" : "cover",
        }}
      />
      <div className="site-shell journal-intro">
        {badge && <p className="home-badge">{badge}</p>}
        <h1 id="home-title" data-long={title.length > 10}>
          {title}
        </h1>
        <p className="journal-lead">{description}</p>
        <div className="home-actions">
          <LinkButton href={primary} variant="inverse">
            {config.hero_primary_text?.trim() || "开始阅读"}
            <ArrowRight aria-hidden="true" />
          </LinkButton>
          {secondary !== primary && (
            <LinkButton href={secondary} variant="glass">
              {config.hero_secondary_text?.trim() || "进入知识库"}
            </LinkButton>
          )}
          {showScroll && (
            <LinkButton
              href="#home-content"
              aria-label="向下滚动到最新文章"
              variant="ghost"
              size="icon"
              className="home-scroll"
            >
              <ArrowDown aria-hidden="true" />
            </LinkButton>
          )}
        </div>
        {!custom && count > 1 && (
          <div className="journal-controls" role="group" aria-label="首页插画">
            <span aria-live="polite" aria-atomic="true">
              {String(index + 1).padStart(2, "0")} /{" "}
              {String(count).padStart(2, "0")}
            </span>
            <IconButton
              label="上一幅插画"
              variant="ghost"
              size="sm"
              onClick={() => setIndex((i) => (i + count - 1) % count)}
            >
              <ChevronLeft />
            </IconButton>
            <IconButton
              label="下一幅插画"
              variant="ghost"
              size="sm"
              onClick={() => setIndex((i) => (i + 1) % count)}
            >
              <ChevronRight />
            </IconButton>
          </div>
        )}
      </div>
    </section>
  );
}
