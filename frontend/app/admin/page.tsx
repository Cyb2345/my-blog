"use client";

import {
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  FilePenLine,
  Files,
  FolderOpen,
  ImageIcon,
  Link2,
  MessageCircle,
  MessagesSquare,
  PenLine,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminPage } from "@/components/admin/AdminPage";
import { StatusTag } from "@/components/admin/StatusTag";
import { Button, LinkButton } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { adminRequest } from "@/lib/auth";
import { formatDate, getPostCover } from "@/lib/utils";
import type { AdminStats, Paginated, Post } from "@/types/blog";

const metrics: [keyof AdminStats, string, LucideIcon][] = [
  ["total_posts", "文章总数", Files],
  ["published_posts", "已发布", BookOpenCheck],
  ["draft_posts", "草稿", FilePenLine],
  ["pending_comments", "待审核留言", MessageCircle],
];
const resources: [keyof AdminStats, string, LucideIcon, string][] = [
  ["categories", "文章分类", FolderOpen, "/admin/content/categories"],
  ["tags", "文章标签", Tags, "/admin/content/tags"],
  ["comments", "留言管理", MessagesSquare, "/admin/site/messages"],
  ["links", "友情链接", Link2, "/admin/site/links"],
  ["media", "媒体文件", ImageIcon, "/admin/files/list"],
  ["users", "用户管理", Users, "/admin/system/users"],
];

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  useEffect(() => {
    let active = true;
    function onFailure() {
      if (active) setFailed(true);
    }
    adminRequest<AdminStats>("/admin/stats")
      .then((data) => {
        if (active) setStats(data);
      })
      .catch(onFailure);
    adminRequest<Paginated<Post>>("/admin/posts?page=1&page_size=5")
      .then((data) => {
        if (active) setPosts(data.items);
      })
      .catch(onFailure);
    return () => {
      active = false;
    };
  }, [request]);
  return (
    <AdminPage>
      <Card className="workspace-welcome">
        <div className="journal-kicker">Studio</div>
        <h1>创作工作台</h1>
        <div className="flex flex-wrap gap-3">
          <LinkButton href="/admin/posts/new" variant="inverse">
            <PenLine />
            新建文章
          </LinkButton>
          <LinkButton href="/" variant="glass">
            查看博客
            <ArrowUpRight />
          </LinkButton>
        </div>
      </Card>
      {failed && (
        <div
          role="alert"
          className="flex items-center gap-3 text-sm text-muted-foreground"
        >
          部分数据加载失败
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setFailed(false);
              setRequest((value) => value + 1);
            }}
          >
            重试
          </Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {metrics.map(([key, label, Icon]) => (
          <Card key={key} className="workspace-panel workspace-metric">
            <div>
              <h2>{label}</h2>
              {stats || failed ? (
                <strong>{stats?.[key] ?? "—"}</strong>
              ) : (
                <Skeleton className="mt-2 h-8 w-12" />
              )}
            </div>
            <span>
              <Icon />
            </span>
          </Card>
        ))}
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.85fr)_minmax(16rem,1fr)]">
        <Card className="workspace-panel">
          <CardHeader className="flex items-center justify-between">
            <CardTitle>文章速览</CardTitle>
            <Link
              href="/admin/content/posts"
              className="inline-flex items-center gap-2 text-sm text-primary"
            >
              全部文章
              <ArrowRight size={16} />
            </Link>
          </CardHeader>
          <div className="workspace-links">
            {posts?.map((post) => (
              <Link href={"/admin/posts/" + post.id + "/edit"} key={post.id}>
                <Image
                  src={getPostCover(post)}
                  width={80}
                  height={48}
                  unoptimized
                  alt=""
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold">{post.title}</h3>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {post.category?.name || "未分类"} ·{" "}
                    {formatDate(post.created_at)}
                  </p>
                </div>
                <StatusTag status={post.status} />
              </Link>
            ))}
            {!posts && !failed && (
              <div className="py-5">
                <SkeletonText lines={5} />
              </div>
            )}
            {(posts?.length === 0 || (!posts && failed)) && (
              <p className="py-8 text-sm text-muted-foreground">
                {failed ? "未获取到文章" : "还没有文章，试试新建第一篇。"}
              </p>
            )}
          </div>
        </Card>
        <Card className="workspace-panel">
          <CardHeader>
            <CardTitle>站点资源</CardTitle>
          </CardHeader>
          <div className="workspace-links">
            {resources.map(([key, label, Icon, href]) => (
              <Link key={key} href={href}>
                <Icon />
                <span>{label}</span>
                <strong className="ml-auto">{stats?.[key] ?? "—"}</strong>
                <ArrowUpRight />
              </Link>
            ))}
          </div>
        </Card>
      </div>
    </AdminPage>
  );
}
