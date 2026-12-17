import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { JournalPage } from "@/components/blog/JournalPage";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { fallbackCategories } from "@/lib/fallback";
import type { Category } from "@/types/blog";

export default async function CategoriesPage() {
  const categories = await safeApiFetch<Category[]>(
    "/categories",
    fallbackCategories,
  );
  return (
    <JournalPage kicker="Collections" title="文章分类">
      {categories.length ? (
        categories.map((item, i) => (
          <Link
            key={item.id}
            href={"/categories/" + item.slug}
            className="journal-row"
          >
            <span className="font-mono">{String(i + 1).padStart(2, "0")}</span>
            <strong className="text-xl sm:text-2xl">{item.name}</strong>
            <span className="hidden md:block">{item.description}</span>
            <span className="ml-auto whitespace-nowrap">
              {item.post_count ?? 0} 篇
            </span>
            <ArrowUpRight />
          </Link>
        ))
      ) : (
        <EmptyState title="暂无分类" />
      )}
    </JournalPage>
  );
}
