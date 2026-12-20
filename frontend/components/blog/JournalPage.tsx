import type { ReactNode } from "react";

export function JournalPage({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string | null;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="site-shell journal-page">
      <header className="journal-title">
        <div className="min-w-0">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </header>
      {children}
    </section>
  );
}
