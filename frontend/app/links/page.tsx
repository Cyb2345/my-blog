import { ArrowUpRight, Globe } from "lucide-react";
import Image from "next/image";
import { JournalPage } from "@/components/blog/JournalPage";
import { LinkButton } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";
import { safeApiFetch } from "@/lib/api";
import { starterCover } from "@/lib/journal";
import { getAssetUrl } from "@/lib/utils";
import type { FriendLink } from "@/types/blog";

export default async function LinksPage() {
  const links = await safeApiFetch<FriendLink[] | null>("/links", null);
  return (
    <JournalPage title="友情链接">
      {links?.length ? (
        <ul className="grid gap-x-8 md:grid-cols-2">
          {links.map((link) => (
            <li key={link.id} className="min-w-0">
              <a
                className="journal-row h-full"
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {link.avatar?.trim() && link.avatar !== starterCover ? (
                  <Image
                    src={getAssetUrl(link.avatar)}
                    alt=""
                    unoptimized
                    width={48}
                    height={48}
                    className="size-12 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-muted">
                    <Globe aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <strong>{link.name}</strong>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {link.description?.trim() ||
                      (URL.canParse(link.url)
                        ? new URL(link.url).host
                        : link.url)}
                  </p>
                </div>
                <ArrowUpRight className="ml-auto" aria-hidden="true" />
                <span className="sr-only">在新窗口打开</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <Empty
          title={links ? "暂无友情链接" : "友链加载失败，请稍后重试"}
          action={
            <LinkButton href="/posts" variant="outline">
              浏览文章
            </LinkButton>
          }
        />
      )}
    </JournalPage>
  );
}
