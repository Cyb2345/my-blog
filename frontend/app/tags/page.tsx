import { JournalPage, TopicLinks } from "@/components/blog/JournalPage";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { fallbackTags } from "@/lib/fallback";
import type { Tag } from "@/types/blog";

export default async function TagsPage() {
  const tags = await safeApiFetch<Tag[]>("/tags", fallbackTags);
  return (
    <JournalPage kicker="Topics" title="文章标签">
      {tags.length ? (
        <div className="text-xl">
          <TopicLinks tags={tags} />
        </div>
      ) : (
        <EmptyState title="暂无标签" />
      )}
    </JournalPage>
  );
}
