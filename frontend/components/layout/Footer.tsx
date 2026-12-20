"use client";

import { ArrowUp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconButton } from "@/components/ui/icon-button";

export function Footer({
  name,
  subtitle,
}: {
  name?: string;
  subtitle?: string;
}) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return (
    <footer className="site-shell flex flex-wrap items-center justify-between gap-3 border-t border-border py-5 text-sm text-muted-foreground">
      <p>
        © {new Date().getFullYear()} {name || "技术札记"}{" "}
        {subtitle && <span className="ml-3 hidden sm:inline">{subtitle}</span>}
      </p>
      <div className="flex items-center gap-5">
        <Link href="/posts">文章归档</Link>
        <Link href="/about">关于</Link>
        <IconButton
          label="回到顶部"
          className="rounded-full"
          onClick={() => window.scrollTo({ top: 0 })}
        >
          <ArrowUp />
        </IconButton>
      </div>
    </footer>
  );
}
