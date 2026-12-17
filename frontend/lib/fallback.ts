import type { Category, FriendLink, Paginated, Post, Tag } from "@/types/blog";

export const fallbackCategories: Category[] = [
  {
    id: 1,
    name: "Linux",
    slug: "linux",
    description: "系统运维与命令行实践",
    sort_order: 1,
    post_count: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    name: "DevOps",
    slug: "devops",
    description: "自动化、CI/CD 与工程效率",
    sort_order: 2,
    post_count: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    name: "Docker",
    slug: "docker",
    description: "容器镜像、部署与运行",
    sort_order: 3,
    post_count: 1,
    created_at: "2026-04-10T10:00:00+08:00",
    updated_at: "2026-04-10T10:00:00+08:00",
  },
];

export const fallbackTags: Tag[] = [
  {
    id: 1,
    name: "Python",
    slug: "python",
    description: "Python 后端学习",
    post_count: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 2,
    name: "Docker",
    slug: "docker",
    description: "容器部署",
    post_count: 2,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
  {
    id: 3,
    name: "PostgreSQL",
    slug: "postgresql",
    description: "数据库",
    post_count: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export const fallbackPosts: Post[] = [
  {
    id: 1,
    title: "用 FastAPI 搭一个能长期维护的博客后端",
    slug: "first-fastapi-blog",
    summary: "从路由、模型、迁移到 JWT 登录，梳理个人博客后端的第一版结构。",
    content:
      "# 用 FastAPI 搭一个能长期维护的博客后端\n\n后端先把模型、路由和 schema 分清楚。",
    cover_image: "/images/blog-hero.png",
    status: "published",
    view_count: 128,
    is_recommended: true,
    is_top: false,
    category: fallbackCategories[1],
    tags: [fallbackTags[0], fallbackTags[2]],
    created_at: "2026-06-18T10:00:00+08:00",
    updated_at: "2026-06-18T10:00:00+08:00",
    published_at: "2026-06-18T10:00:00+08:00",
  },
  {
    id: 2,
    title: "Linux 服务器排查笔记：从负载到日志",
    slug: "linux-observability-notes",
    summary: "整理一些日常排查服务器性能、服务状态和日志问题的命令。",
    content:
      "# Linux 服务器排查笔记\n\n常用入口：`uptime`、`top`、`journalctl`。",
    cover_image: "/images/blog-hero.png",
    status: "published",
    view_count: 89,
    is_recommended: false,
    is_top: false,
    category: fallbackCategories[0],
    tags: [fallbackTags[1]],
    created_at: "2026-05-23T10:00:00+08:00",
    updated_at: "2026-05-23T10:00:00+08:00",
    published_at: "2026-05-23T10:00:00+08:00",
  },
  {
    id: 3,
    title: "Docker 多阶段构建：让镜像更轻一点",
    slug: "docker-build-stages",
    summary:
      "把构建依赖和运行环境分开，给前端项目写一个简单的多阶段 Dockerfile。",
    content:
      "## 分开构建和运行\n\n编译静态站点需要 Node.js，但提供编译后的文件只需要 Web 服务器。Dockerfile 中每条 FROM 指令都会开启一个新阶段。\n\n```dockerfile\nFROM node:22-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build\n\nFROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html\n```\n\n## 检查产物\n\n确认项目输出目录是 dist，并在 .dockerignore 中排除 node_modules 和 .env。最后一个阶段只复制静态文件，不需要把编译工具带进运行镜像。",
    status: "published",
    view_count: 56,
    is_recommended: false,
    is_top: false,
    category: fallbackCategories[2],
    tags: [fallbackTags[1]],
    created_at: "2026-04-10T10:00:00+08:00",
    updated_at: "2026-04-10T10:00:00+08:00",
    published_at: "2026-04-10T10:00:00+08:00",
  },
];

export const fallbackPage: Paginated<Post> = {
  items: fallbackPosts,
  total: fallbackPosts.length,
  page: 1,
  page_size: 10,
  pages: 1,
};

export const fallbackLinks: FriendLink[] = [
  {
    id: 1,
    name: "FastAPI",
    url: "https://fastapi.tiangolo.com/",
    description: "现代 Python API 框架文档",
    avatar: "/images/blog-hero.png",
    status: "active",
    sort_order: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  },
];

export function offlinePosts({
  keyword,
  category,
  tag,
}: {
  keyword?: string;
  category?: string;
  tag?: string;
}) {
  const items = fallbackPosts.filter(
    (post) =>
      (!category || post.category?.slug === category) &&
      (!tag || post.tags.some((t) => t.slug === tag)) &&
      (!keyword ||
        [post.title, post.summary, post.content]
          .join(" ")
          .toLowerCase()
          .includes(keyword.trim().toLowerCase())),
  );
  return { ...fallbackPage, items, total: items.length };
}
