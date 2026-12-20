import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { RouteTransition } from "@/components/layout/RouteTransition";
import { ScrollManager } from "@/components/layout/ScrollManager";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { resolveBrandIcon } from "@/lib/journal";
import { serverApiFetch } from "@/lib/serverApi";

import "./globals.css";
import "@/styles/journal.css";
import "@/styles/home.css";
import "@/styles/archive.css";
import "@/styles/reading.css";
import "@/styles/workspace.css";

import type { NavigationItem, SiteConfig } from "@/types/blog";

type RuntimeOptions = {
  open_message?: boolean;
  default_theme?: "light" | "dark" | "system";
};

export async function generateMetadata(): Promise<Metadata> {
  const config = await serverApiFetch<SiteConfig>("/site/config", {});
  const title = config.site_name || "技术札记";
  const description =
    config.site_description ||
    "个人技术博客，记录运维、DevOps、Linux、Docker 与 Python 学习。";
  const favicon = resolveBrandIcon(config.favicon_url);
  return {
    title,
    description,
    icons: { icon: favicon, shortcut: favicon },
  };
}

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const [runtime, site, navigation] = await Promise.all([
    serverApiFetch<RuntimeOptions>("/site/runtime-options", {}),
    serverApiFetch<SiteConfig>("/site/config", {}),
    serverApiFetch<NavigationItem[]>("/site/navigation", []),
  ]);
  return (
    <html lang="zh-CN" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <ThemeProvider defaultTheme={runtime.default_theme ?? "system"}>
          <ScrollManager />
          <div className="flex min-h-screen flex-col">
            <Header
              siteName={site.site_name}
              logo={site.frontend_nav_logo_url || site.site_logo_url}
              navigation={navigation}
              openMessage={runtime.open_message !== false}
            />
            <main className="flex-1">
              <RouteTransition>{children}</RouteTransition>
            </main>
            <Footer name={site.site_name} subtitle={site.site_subtitle} />
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
