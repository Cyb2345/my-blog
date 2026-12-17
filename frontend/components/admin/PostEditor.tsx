"use client";

import {
  Columns2,
  Eye,
  Image as ImageIcon,
  PencilLine,
  Save,
  Upload,
  WandSparkles,
  X,
} from "lucide-react";
import Image from "next/image";
import { FormEvent, useEffect, useState } from "react";

import { AdminField } from "@/components/admin/AdminField";
import { CustomSelect } from "@/components/admin/CustomSelect";
import {
  UploadProgress,
  type UploadProgressItem,
} from "@/components/admin/UploadProgress";
import { useAdminViewTransitionNavigate } from "@/components/admin/useAdminViewTransitionNavigate";
import { MarkdownView } from "@/components/blog/MarkdownView";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminRequest, adminUpload } from "@/lib/auth";
import { normalizeYuqueMarkdown } from "@/lib/markdown";
import { cn, getPostCover } from "@/lib/utils";
import type { Category, MediaAsset, Post, Tag } from "@/types/blog";

type Props = {
  postId?: number;
};

type EditorMode = "edit" | "split" | "preview";

const editorModes: Array<{
  value: EditorMode;
  label: string;
  icon: typeof PencilLine;
}> = [
  { value: "edit", label: "编辑", icon: PencilLine },
  { value: "split", label: "分屏", icon: Columns2 },
  { value: "preview", label: "预览", icon: Eye },
];

export function PostEditor({ postId }: Props) {
  const navigate = useAdminViewTransitionNavigate();
  const [post, setPost] = useState<Post | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [contentDraft, setContentDraft] = useState("");
  const [editorMode, setEditorMode] = useState<EditorMode>("split");
  const [coverImage, setCoverImage] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [status, setStatus] = useState("draft");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingArticleImage, setUploadingArticleImage] = useState(false);
  const [coverUploadProgress, setCoverUploadProgress] =
    useState<UploadProgressItem | null>(null);
  const [articleUploadProgress, setArticleUploadProgress] =
    useState<UploadProgressItem | null>(null);

  useEffect(() => {
    Promise.all([
      adminRequest<Category[]>("/admin/categories"),
      adminRequest<Tag[]>("/admin/tags"),
      postId
        ? adminRequest<Post>(`/admin/posts/${postId}`)
        : Promise.resolve(null),
    ])
      .then(([categoryData, tagData, postData]) => {
        setCategories(categoryData);
        setTags(tagData);
        setPost(postData);
      })
      .catch((err: Error) => setError(err.message));
  }, [postId]);

  useEffect(() => {
    setContentDraft(post?.content ?? "");
    setCoverImage(post?.cover_image ?? "");
    setCategoryId(post?.category_id ? String(post.category_id) : "");
    setStatus(post?.status ?? "draft");
  }, [post]);

  async function uploadCover(file: File | null) {
    if (!file) return;
    setUploadingCover(true);
    setCoverUploadProgress({
      fileName: file.name,
      progress: 0,
      status: "uploading",
    });
    setError("");
    const formData = new FormData();
    formData.append("file", file);
    formData.append("usage_type", "post_cover");
    try {
      const asset = await adminUpload<MediaAsset>(
        "/admin/uploads/image",
        formData,
        {
          onProgress: (progress) =>
            setCoverUploadProgress({
              fileName: file.name,
              progress,
              status: "uploading",
            }),
        },
      );
      setCoverUploadProgress({
        fileName: file.name,
        progress: 100,
        status: "success",
      });
      setCoverImage(asset.url);
    } catch (err) {
      const message = err instanceof Error ? err.message : "封面上传失败";
      setError(message);
      setCoverUploadProgress({
        fileName: file.name,
        progress: 100,
        status: "error",
        error: message,
      });
    } finally {
      setUploadingCover(false);
    }
  }

  async function uploadArticleImage(file: File | null) {
    if (!file) return;
    setUploadingArticleImage(true);
    setArticleUploadProgress({
      fileName: file.name,
      progress: 0,
      status: "uploading",
    });
    setError("");
    const formData = new FormData();
    formData.append("file", file);
    formData.append("usage_type", "article_image");
    try {
      const asset = await adminUpload<MediaAsset>(
        "/admin/uploads/image",
        formData,
        {
          onProgress: (progress) =>
            setArticleUploadProgress({
              fileName: file.name,
              progress,
              status: "uploading",
            }),
        },
      );
      setArticleUploadProgress({
        fileName: file.name,
        progress: 100,
        status: "success",
      });
      const alt = asset.original_name?.replace(/\.[^.]+$/, "") || "图片";
      setContentDraft(
        (value) =>
          `${value}${value.endsWith("\n") || !value ? "" : "\n\n"}![${alt}](${asset.url})\n`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : "正文图片上传失败";
      setError(message);
      setArticleUploadProgress({
        fileName: file.name,
        progress: 100,
        status: "error",
        error: message,
      });
    } finally {
      setUploadingArticleImage(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contentDraft.trim()) {
      setError("Markdown 正文不能为空");
      return;
    }
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const selectedTags = form.getAll("tag_ids").map((value) => Number(value));
    const categoryValue = form.get("category_id")?.toString() || "";
    const payload = {
      title: form.get("title"),
      slug: form.get("slug"),
      summary: form.get("summary") || null,
      content: contentDraft,
      cover_image: coverImage.trim() || null,
      status: form.get("status"),
      category_id: categoryValue ? Number(categoryValue) : null,
      tag_ids: selectedTags,
    };
    try {
      if (postId) {
        await adminRequest<Post>(`/admin/posts/${postId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await adminRequest<Post>("/admin/posts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      navigate("/admin/posts");
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
    } finally {
      setLoading(false);
    }
  }

  const selectedTagIds = new Set(post?.tags?.map((tag) => tag.id) ?? []);
  const showEditor = editorMode === "edit" || editorMode === "split";
  const showPreview = editorMode === "preview" || editorMode === "split";

  return (
    <Card className="workspace-panel">
      <CardContent className="p-5">
        <form
          key={post?.id ?? "new"}
          onSubmit={handleSubmit}
          className="workspace-editor grid grid-cols-1 gap-5"
        >
          {error ? (
            <p className="motion-notice rounded-md bg-destructive/10 px-3 py-2 text-sm font-bold text-destructive">
              {error}
            </p>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <AdminField label="标题">
              <Input name="title" required defaultValue={post?.title ?? ""} />
            </AdminField>
            <AdminField label="Slug">
              <Input
                name="slug"
                placeholder="例如 docker-build-stages"
                required
                defaultValue={post?.slug ?? ""}
              />
            </AdminField>
          </div>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(16rem,1fr)_minmax(0,2.5fr)]">
            <div className="grid min-w-0 gap-2">
              <span className="text-sm font-bold">封面图</span>
              <div className="relative grid h-36 place-items-center overflow-hidden rounded-md border border-dashed border-border bg-muted text-muted-foreground">
                {/^(?:\/(?!\/)|https?:\/\/[^/\s]+)\S*$/i.test(
                  coverImage.trim(),
                ) ? (
                  <Image
                    src={getPostCover({
                      id: postId ?? 1,
                      cover_image: coverImage.trim(),
                    })}
                    fill
                    unoptimized
                    alt="文章封面预览"
                    className="object-cover"
                  />
                ) : (
                  <ImageIcon aria-hidden="true" />
                )}
              </div>
              <Input
                name="cover_image"
                aria-label="封面图地址"
                placeholder="可填写图片地址或上传封面"
                value={coverImage}
                onChange={(event) => setCoverImage(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                <label
                  className={cn(
                    buttonVariants({ variant: "secondary", size: "default" }),
                    "cursor-pointer",
                  )}
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {uploadingCover ? "上传中..." : "上传封面"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={(event) =>
                      void uploadCover(event.target.files?.[0] ?? null)
                    }
                    disabled={uploadingCover}
                  />
                </label>
                {coverImage ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setCoverImage("")}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                    清空
                  </Button>
                ) : null}
              </div>
              <UploadProgress item={coverUploadProgress} />
            </div>
            <div className="grid min-w-0 gap-4">
              <Textarea
                label="摘要"
                name="summary"
                rows={3}
                defaultValue={post?.summary ?? ""}
              />
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <AdminField label="分类">
                  <CustomSelect
                    name="category_id"
                    value={categoryId}
                    onChange={setCategoryId}
                    options={[
                      { label: "未分类", value: "" },
                      ...categories.map((category) => ({
                        label: category.name,
                        value: String(category.id),
                      })),
                    ]}
                  />
                </AdminField>
                <AdminField label="状态">
                  <CustomSelect
                    name="status"
                    value={status}
                    onChange={setStatus}
                    options={[
                      { label: "草稿", value: "draft" },
                      { label: "发布", value: "published" },
                    ]}
                  />
                </AdminField>
              </div>
              <div>
                <p className="mb-2 text-sm font-bold text-foreground">标签</p>
                <div className="flex flex-wrap gap-2">
                  {tags.map((tag) => (
                    <Checkbox
                      key={tag.id}
                      name="tag_ids"
                      value={String(tag.id)}
                      defaultChecked={selectedTagIds.has(tag.id)}
                      label={tag.name}
                      className="rounded-md bg-muted px-3 py-2 text-foreground"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2">
            <span className="text-sm font-semibold">Markdown 正文</span>
            <div className="overflow-hidden rounded-lg border border-border bg-muted">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card px-3 py-2">
                <div className="inline-flex rounded-md bg-muted p-1">
                  {editorModes.map((mode) => {
                    const Icon = mode.icon;
                    return (
                      <Button
                        key={mode.value}
                        variant={
                          editorMode === mode.value ? "outline" : "ghost"
                        }
                        size="sm"
                        aria-pressed={editorMode === mode.value}
                        onClick={() => setEditorMode(mode.value)}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        {mode.label}
                      </Button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setContentDraft((value) => normalizeYuqueMarkdown(value))
                    }
                    title="将语雀渲染页复制出来的纯文本整理为更标准的 Markdown"
                  >
                    <WandSparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    整理语雀文本
                  </Button>
                  <label
                    className={cn(
                      buttonVariants({ variant: "secondary", size: "sm" }),
                      "cursor-pointer",
                    )}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingArticleImage ? "上传中..." : "正文图片"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(event) =>
                        void uploadArticleImage(event.target.files?.[0] ?? null)
                      }
                      disabled={uploadingArticleImage}
                    />
                  </label>
                  <span className="text-xs font-bold text-muted-foreground">
                    {contentDraft.length} 字符
                  </span>
                </div>
              </div>
              <UploadProgress item={articleUploadProgress} />
              <div
                className={cn(
                  "grid gap-0 overflow-hidden",
                  editorMode === "split" && "lg:grid-cols-2",
                )}
              >
                {showEditor ? (
                  <Textarea
                    name="content"
                    aria-label="Markdown 正文"
                    required
                    rows={22}
                    value={contentDraft}
                    onChange={(event) => setContentDraft(event.target.value)}
                    className="min-h-[32rem] resize-y border-0 bg-card px-4 py-4 font-mono text-sm leading-7 text-foreground outline-none ring-[var(--admin-focus-ring)] focus:ring-4"
                  />
                ) : null}
                {showPreview ? (
                  <div className="markdown-editor-preview min-h-[32rem] overflow-auto border-t border-border bg-card px-5 py-4 lg:border-l lg:border-t-0">
                    {contentDraft.trim() ? (
                      <MarkdownView content={contentDraft} />
                    ) : (
                      <p className="text-sm font-bold text-muted-foreground">
                        Markdown 预览会显示在这里
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" disabled={loading}>
              <Save className="h-4 w-4" aria-hidden="true" />
              保存
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => navigate("/admin/posts")}
            >
              返回
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
