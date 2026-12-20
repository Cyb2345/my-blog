import { ChevronDown, Clock3, Files, Folder, Hash, Search } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { JournalPage } from "@/components/blog/JournalPage";

const sections = [
  { id: "posts", label: "全部文章", icon: Files },
  { id: "categories", label: "分类", icon: Folder },
  { id: "tags", label: "标签", icon: Hash },
  { id: "timeline", label: "时间线", icon: Clock3 },
  { id: "search", label: "搜索", icon: Search },
] as const;

type Section = (typeof sections)[number]["id"];

export function archivePageNumber(value?: string) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}

export function ArchivePage({
  section,
  index,
  children,
}: {
  section: Section;
  index?: ReactNode;
  children: ReactNode;
}) {
  return (
    <JournalPage
      title={section === "search" ? "站内搜索" : "文章归档"}
      actions={
        <nav className="archive-nav" aria-label="文章浏览">
          {sections.map(({ id, label, icon: Icon }) => (
            <Link
              key={id}
              href={`/${id}`}
              aria-current={section === id ? "page" : undefined}
            >
              <Icon size={16} aria-hidden="true" />
              <span className={id === "search" ? "sr-only" : undefined}>
                {label}
              </span>
            </Link>
          ))}
        </nav>
      }
    >
      <div className="archive-layout">
        {index}
        <div className="archive-content">{children}</div>
      </div>
    </JournalPage>
  );
}

type IndexItem = {
  href: string;
  label: string;
  count?: number;
  current?: boolean;
};

export function ArchiveIndex({
  title,
  items,
}: {
  title: string;
  items: IndexItem[];
}) {
  if (!items.length) return null;
  return (
    <details open className="archive-index">
      <summary>
        {title}
        <ChevronDown size={16} aria-hidden="true" />
      </summary>
      <nav aria-label={title}>
        {items.map(({ href, label, count, current }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            aria-current={current ? "page" : undefined}
          >
            <span>{label}</span>
            {count !== undefined && <small>{count}</small>}
          </Link>
        ))}
      </nav>
    </details>
  );
}
