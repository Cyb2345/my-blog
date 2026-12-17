import { ArrowUpRight, Globe } from "lucide-react";
import Image from "next/image";
import { JournalPage } from "@/components/blog/JournalPage";
import { EmptyState } from "@/components/ui/empty-state";
import { safeApiFetch } from "@/lib/api";
import { fallbackLinks } from "@/lib/fallback";
import { starterCover } from "@/lib/journal";
import { getAssetUrl } from "@/lib/utils";
import type { FriendLink } from "@/types/blog";

export default async function LinksPage() {
  const links = await safeApiFetch<FriendLink[]>("/links", fallbackLinks);
  return (
    <JournalPage kicker="Blogroll" title="友情链接">
      {links.length ? (
        <div className="grid gap-x-10 lg:grid-cols-2">
          {links.map((link) => (
            <a
              className="journal-row"
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {link.avatar && link.avatar !== starterCover ? (
                <Image
                  src={getAssetUrl(link.avatar)}
                  alt=""
                  unoptimized
                  width={48}
                  height={48}
                  className="size-12 rounded-full object-cover"
                />
              ) : (
                <Globe />
              )}
              <div className="min-w-0">
                <strong>{link.name}</strong>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {link.description || link.url}
                </p>
              </div>
              <ArrowUpRight className="ml-auto" />
            </a>
          ))}
        </div>
      ) : (
        <EmptyState title="暂无友链" />
      )}
    </JournalPage>
  );
}
