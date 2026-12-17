import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { JournalPage } from "@/components/blog/JournalPage";
import { LinkButton } from "@/components/ui/button";
import { serverApiFetch } from "@/lib/serverApi";
import type { SiteConfig } from "@/types/blog";

export default async function AboutPage() {
  const [site, runtime] = await Promise.all([
    serverApiFetch<SiteConfig>("/site/config", {}),
    serverApiFetch<{ open_message?: boolean }>("/site/runtime-options", {}),
  ]);
  return (
    <JournalPage kicker="About" title={"关于" + (site.site_name || "技术札记")}>
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <Image
          src="/images/desk.webp"
          alt="夜色中的开发工作台"
          width={1200}
          height={600}
          unoptimized
          className="aspect-[3/2] w-full rounded-lg object-cover"
        />
        <div className="space-y-6 leading-8">
          <h2 className="journal-heading">把每一次排查，写成下一次的路标。</h2>
          <p>
            这里是我的运维与开发笔记。服务器为什么突然变慢，容器为什么启动失败，自动化流程还能省去哪一步？我把当时看到的现象、尝试过的办法和最后的答案一起记下来。
          </p>
          <p className="text-muted-foreground">
            从 Linux、Docker 和 Kubernetes 到网络、数据库与云服务，也记录用
            Python 搭建这个博客的过程。
          </p>
          {runtime.open_message !== false && (
            <LinkButton
              href="/message"
              variant="outline"
              className="rounded-full"
            >
              给我留言 <ArrowUpRight />
            </LinkButton>
          )}
        </div>
      </div>
    </JournalPage>
  );
}
