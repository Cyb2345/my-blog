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
    <footer className="site-shell flex flex-wrap items-center justify-between gap-5 border-t border-border py-8 text-sm text-muted-foreground">
      <p>
        © {new Date().getFullYear()} {name || "技术札记"}{" "}
        <span className="ml-3 hidden sm:inline">
          {subtitle || "Ops, DevOps, Python"}
        </span>
      </p>
      <div className="flex items-center gap-5">
        <Link href="/timeline">时间线</Link>
        <Link href="/docs">知识库</Link>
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
