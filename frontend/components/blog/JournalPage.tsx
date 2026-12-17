import type { ReactNode } from "react";
import Link from "next/link";
import type { Tag } from "@/types/blog";

export function JournalPage({
  kicker,
  title,
  description,
  actions,
  children,
}: {
  kicker: ReactNode;
  title: string;
  description?: string | null;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="site-shell journal-page">
      <header className="journal-title">
        <div className="min-w-0">
          <div className="journal-kicker">{kicker}</div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}

export function TopicLinks({ tags }: { tags: Tag[] }) {
  return (
    <div className="topic-links">
      {tags.map((tag) => (
        <Link href={"/tags/" + tag.slug} key={tag.id}>
          <span>#</span>
          {tag.name}
          <sup>{tag.post_count ?? 0}</sup>
        </Link>
      ))}
    </div>
  );
}
