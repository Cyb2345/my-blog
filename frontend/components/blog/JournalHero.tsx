"use client";

import Image from "next/image";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
} from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui/icon-button";
import { LinkButton } from "@/components/ui/button";
import { getAssetUrl } from "@/lib/utils";
import type { SiteConfig } from "@/types/blog";

import { heroCopy, starterCover, journalScenes as scenes } from "@/lib/journal";

export function JournalHero({
  config,
  background,
}: {
  config: SiteConfig;
  background?: string;
}) {
  const [index, setIndex] = useState(0);
  const src = background || config.hero_image;
  const custom = !!src && src !== starterCover;
  const { hero_title: title, hero_description: description } = heroCopy(config);
  const fit = config.hero_image_display;
  return (
    <section className="journal-hero" data-shaded={custom || index !== 0}>
      {(custom ? [getAssetUrl(src)] : scenes).map((image, i) => (
        <Image
          key={image}
          src={image}
          unoptimized
          fill
          priority={i === 0}
          fetchPriority={i === 0 ? "high" : "low"}
          alt=""
          className="journal-scene"
          data-current={index === i}
          style={{
            objectFit:
              fit === "auto" ? "none" : fit === "contain" ? "contain" : "cover",
          }}
        />
      ))}
      <div className="site-shell">
        <div className="journal-intro">
          <p className="journal-kicker">
            <span>DEV JOURNAL</span>
            {config.hero_badge ?? "个人技术博客"}
          </p>
          <h1 data-long={title.length > 9}>
            {title}
            {!/[。！!？?.]$/.test(title) && <span aria-hidden="true">.</span>}
          </h1>
          <p className="journal-lead">{description}</p>
          <div className="flex flex-wrap gap-3">
            <LinkButton
              href={config.hero_primary_href || "/posts"}
              variant="inverse"
              size="lg"
              className="rounded-full"
            >
              {config.hero_primary_text || "开始阅读"}
              <ArrowUpRight />
            </LinkButton>
            <LinkButton
              href={config.hero_secondary_href || "/docs"}
              variant="glass"
              size="lg"
              className="rounded-full"
            >
              <BookOpen />
              {config.hero_secondary_text || "进入知识库"}
            </LinkButton>
          </div>
        </div>
        <div className="journal-controls">
          {config.home_show_scroll_indicator !== "false" && (
            <a href="#home-content" aria-label="向下滚动到最新文章">
              <ArrowDown size={16} /> SCROLL
            </a>
          )}
          {!custom && (
            <div className="ml-auto flex items-center gap-2">
              <span className="scene-index" aria-live="polite">
                0{index + 1} <i /> 0{scenes.length}
              </span>
              <IconButton
                label="上一幅插画"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setIndex((index + scenes.length - 1) % scenes.length)
                }
              >
                <ArrowLeft />
              </IconButton>
              <IconButton
                label="下一幅插画"
                variant="ghost"
                size="sm"
                onClick={() => setIndex((index + 1) % scenes.length)}
              >
                <ArrowRight />
              </IconButton>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
