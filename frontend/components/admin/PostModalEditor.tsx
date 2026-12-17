"use client";

import {
  Bold,
  Code,
  Code2,
  Eye,
  FolderOpen,
  Heading1,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Link as LinkIcon,
  List,
  ListChecks,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Trash2,
  Undo2,
  Upload,
  WandSparkles,
} from "lucide-react";
import Image from "next/image";
import {
  FormEvent,
  type UIEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { AdminField } from "@/components/admin/AdminField";
import { AdminModal, ModalError } from "@/components/admin/AdminModal";
import { CustomSelect } from "@/components/admin/CustomSelect";
import {
  PostCategorySelect,
  PostTagEditorSelect,
} from "@/components/admin/PostSelectControls";
import {
  UploadProgress,
  type UploadProgressItem,
} from "@/components/admin/UploadProgress";
import { MarkdownView } from "@/components/blog/MarkdownView";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import {
  PopoverContent,
  PopoverRoot,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { adminRequest, adminUpload } from "@/lib/auth";
import { normalizeYuqueMarkdown } from "@/lib/markdown";
import { cn, getAssetUrl, getPostCover, normalizeSlug } from "@/lib/utils";
import type { Category, MediaAsset, Post, Tag } from "@/types/blog";

type PostFormState = {
  title: string;
  slug: string;
  summary: string;
  cover_image: string;
  category_id: string;
  tag_ids: number[];
  is_recommended: boolean;
  is_top: boolean;
  status: "draft" | "published";
  content: string;
};

type PostModalEditorProps = {
  open: boolean;
  mode: "create" | "edit";
  post?: Post | null;
  categories: Category[];
  tags: Tag[];
  onClose: () => void;
  onSaved: (message: string) => void;
};

const emptyForm = (): PostFormState => ({
  title: "",
  slug: "",
  summary: "",
  cover_image: "",
  category_id: "",
  tag_ids: [],
  is_recommended: false,
  is_top: false,
  status: "draft",
  content: "",
});

function postToForm(post: Post): PostFormState {
  return {
    title: post.title,
    slug: post.slug,
    summary: post.summary ?? "",
    cover_image: post.cover_image ?? "",
    category_id: post.category_id ? String(post.category_id) : "",
    tag_ids: post.tags?.map((tag) => tag.id) ?? [],
    is_recommended: Boolean(post.is_recommended),
    is_top: Boolean(post.is_top),
    status: post.status === "published" ? "published" : "draft",
    content: post.content ?? "",
  };
}

function fallbackSlug(title: string) {
  return normalizeSlug(title) || `post-${Date.now()}`;
}

function looksLikeHtmlDocument(value: string) {
  return (
    /<\/(p|h[1-6]|ul|ol|li|blockquote|pre|table|div)>/i.test(value) ||
    /<[^>]+data-line=/i.test(value)
  );
}

function nodeToMarkdown(node: ChildNode): string {
  if (node.nodeType === 3) return node.textContent ?? "";
  if (node.nodeType !== 1) return "";

  const element = node as HTMLElement;
  const tag = element.tagName.toLowerCase();
  const children = Array.from(element.childNodes).map(nodeToMarkdown).join("");
  const text = children.trim();

  if (!text && tag !== "br" && tag !== "hr") return "";
  if (tag === "br") return "\n";
  if (tag === "hr") return "\n---\n\n";
  if (tag === "p" || tag === "div") return `${children.trim()}\n\n`;
  if (/^h[1-6]$/.test(tag)) return `${"#".repeat(Number(tag[1]))} ${text}\n\n`;
  if (tag === "strong" || tag === "b") return `**${children}**`;
  if (tag === "em" || tag === "i") return `*${children}*`;
  if (tag === "del" || tag === "s") return `~~${children}~~`;
  if (tag === "blockquote")
    return `${text
      .split("\n")
      .map((line) => `> ${line}`)
      .join("\n")}\n\n`;
  if (tag === "code") return `\`${children}\``;
  if (tag === "pre")
    return `\n\`\`\`\n${element.textContent?.trim() ?? ""}\n\`\`\`\n\n`;
  if (tag === "a")
    return `[${children}](${element.getAttribute("href") ?? "#"})`;
  if (tag === "img")
    return `![${element.getAttribute("alt") ?? "图片"}](${element.getAttribute("src") ?? ""})\n\n`;
  if (tag === "li") return `- ${text}\n`;
  if (tag === "ul" || tag === "ol") return `${children}\n`;
  if (tag === "tr")
    return `${Array.from(element.children)
      .map((child) => child.textContent?.trim() ?? "")
      .join(" | ")}\n`;
  if (tag === "table") return `${element.textContent?.trim() ?? children}\n\n`;
  return children;
}

function previewMarkdown(content: string) {
  if (!looksLikeHtmlDocument(content)) return content;
  if (typeof window === "undefined") return content.replace(/<[^>]*>/g, "");
  const document = new DOMParser().parseFromString(content, "text/html");
  return Array.from(document.body.childNodes)
    .map(nodeToMarkdown)
    .join("")
    .trim();
}

function RequiredLabel({ children }: { children: string }) {
  return (
    <span>
      <span className="text-destructive">*</span> {children}
    </span>
  );
}

export function PostModalEditor({
  open,
  mode,
  post,
  categories,
  tags,
  onClose,
  onSaved,
}: PostModalEditorProps) {
  const [form, setForm] = useState<PostFormState>(emptyForm);
  const [error, setError] = useState("");
  const [loadingPost, setLoadingPost] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [coverUploadProgress, setCoverUploadProgress] =
    useState<UploadProgressItem | null>(null);
  const [imageUploadProgress, setImageUploadProgress] =
    useState<UploadProgressItem | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [syncScroll, setSyncScroll] = useState(true);
  const [showPreview, setShowPreview] = useState(true);
  const [coverMenuOpen, setCoverMenuOpen] = useState(false);
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);
  const [coverLibraryOpen, setCoverLibraryOpen] = useState(false);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [mediaAssets, setMediaAssets] = useState<MediaAsset[]>([]);
  const [networkCoverUrl, setNetworkCoverUrl] = useState("");
  const [coverDialogError, setCoverDialogError] = useState("");
  const [coverBroken, setCoverBroken] = useState(false);
  const [editorCategories, setEditorCategories] =
    useState<Category[]>(categories);
  const [categoryError, setCategoryError] = useState("");
  const [editorTags, setEditorTags] = useState<Tag[]>(tags);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const coverFileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const syncingScrollRef = useRef(false);
  const contentPastRef = useRef<string[]>([]);
  const contentFutureRef = useRef<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setError("");
    setFullscreen(false);
    setCoverMenuOpen(false);
    setCoverDialogOpen(false);
    setCoverLibraryOpen(false);
    setNetworkCoverUrl("");
    setCoverDialogError("");
    setCoverBroken(false);
    setShowPreview(true);
    contentPastRef.current = [];
    contentFutureRef.current = [];

    if (mode === "create") {
      setForm(emptyForm());
      return;
    }

    if (!post) return;
    setForm(postToForm(post));
    if (post.content) return;

    setLoadingPost(true);
    adminRequest<Post>(`/admin/posts/${post.id}`)
      .then((data) => setForm(postToForm(data)))
      .catch((err: Error) => setError(err.message || "文章加载失败"))
      .finally(() => setLoadingPost(false));
  }, [mode, open, post]);

  useEffect(() => {
    if (categories.length) {
      setEditorCategories(categories);
      setCategoryError("");
    }
  }, [categories]);

  useEffect(() => {
    if (!open || categories.length) return;
    setCategoryError("");
    adminRequest<Category[]>("/admin/categories")
      .then((data) => setEditorCategories(data))
      .catch((err: Error) =>
        setCategoryError(err.message || "分类列表加载失败"),
      );
  }, [categories.length, open]);

  useEffect(() => {
    setEditorTags(tags);
  }, [tags]);

  const renderedPreview = useMemo(
    () => previewMarkdown(form.content),
    [form.content],
  );

  useEffect(() => {
    setCoverBroken(false);
  }, [form.cover_image]);

  function updateField<Key extends keyof PostFormState>(
    key: Key,
    value: PostFormState[Key],
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleTitleChange(value: string) {
    setForm((current) => ({
      ...current,
      title: value,
    }));
  }

  function setContent(nextContent: string, recordHistory = true) {
    setForm((current) => {
      if (recordHistory && current.content !== nextContent) {
        contentPastRef.current = [
          ...contentPastRef.current.slice(-79),
          current.content,
        ];
        contentFutureRef.current = [];
      }
      return { ...current, content: nextContent };
    });
  }

  function undoContent() {
    setForm((current) => {
      const previous = contentPastRef.current.pop();
      if (previous === undefined) return current;
      contentFutureRef.current = [
        ...contentFutureRef.current.slice(-79),
        current.content,
      ];
      return { ...current, content: previous };
    });
  }

  function redoContent() {
    setForm((current) => {
      const next = contentFutureRef.current.pop();
      if (next === undefined) return current;
      contentPastRef.current = [
        ...contentPastRef.current.slice(-79),
        current.content,
      ];
      return { ...current, content: next };
    });
  }

  function handleEditorScroll(event: UIEvent<HTMLTextAreaElement>) {
    if (!syncScroll || syncingScrollRef.current || !previewRef.current) return;
    const editor = event.currentTarget;
    const preview = previewRef.current;
    const editorScrollable = editor.scrollHeight - editor.clientHeight;
    const previewScrollable = preview.scrollHeight - preview.clientHeight;
    if (editorScrollable <= 0 || previewScrollable <= 0) return;

    syncingScrollRef.current = true;
    preview.scrollTop =
      (editor.scrollTop / editorScrollable) * previewScrollable;
    window.requestAnimationFrame(() => {
      syncingScrollRef.current = false;
    });
  }

  function insertMarkdown(before: string, after = "", placeholder = "文本") {
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent(`${form.content}${before}${placeholder}${after}`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selected = form.content.slice(start, end) || placeholder;
    const nextContent = `${form.content.slice(0, start)}${before}${selected}${after}${form.content.slice(end)}`;
    setContent(nextContent);

    window.requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + before.length,
        start + before.length + selected.length,
      );
    });
  }

  function insertLine(prefix: string, placeholder = "内容") {
    const textarea = textareaRef.current;
    const current = form.content;
    const start = textarea?.selectionStart ?? current.length;
    const end = textarea?.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const lines = selected
      .split("\n")
      .map((line) => `${prefix}${line || placeholder}`);
    const insert = lines.join("\n");
    const needsLead = start > 0 && current[start - 1] !== "\n";
    const needsTrail = end < current.length && current[end] !== "\n";
    const nextContent = `${current.slice(0, start)}${needsLead ? "\n" : ""}${insert}${needsTrail ? "\n" : ""}${current.slice(end)}`;
    setContent(nextContent);

    window.requestAnimationFrame(() => {
      textarea?.focus();
      const offset = start + (needsLead ? 1 : 0);
      textarea?.setSelectionRange(offset, offset + insert.length);
    });
  }

  async function uploadArticleImage(file: File | null) {
    if (!file) return;
    setUploadingImage(true);
    setImageUploadProgress({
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
            setImageUploadProgress({
              fileName: file.name,
              progress,
              status: "uploading",
            }),
        },
      );
      setImageUploadProgress({
        fileName: file.name,
        progress: 100,
        status: "success",
      });
      const alt = asset.original_name?.replace(/\.[^.]+$/, "") || "图片";
      insertMarkdown(`![${alt}](`, ")", asset.url);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "正文图片上传失败，请重试";
      setError(message);
      setImageUploadProgress({
        fileName: file.name,
        progress: 100,
        status: "error",
        error: message,
      });
    } finally {
      setUploadingImage(false);
    }
  }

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
      updateField("cover_image", asset.url);
      setCoverMenuOpen(false);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "封面上传失败，请重试";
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

  async function loadCoverLibrary() {
    setLoadingLibrary(true);
    setError("");
    setCoverMenuOpen(false);
    setCoverLibraryOpen(true);
    try {
      const assets = await adminRequest<MediaAsset[]>("/admin/media");
      setMediaAssets(
        assets.filter(
          (asset) => asset.is_active && asset.mime_type.startsWith("image/"),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "文件库图片加载失败");
      setMediaAssets([]);
    } finally {
      setLoadingLibrary(false);
    }
  }

  function applyNetworkCover() {
    const url = networkCoverUrl.trim();
    if (!url) {
      setCoverDialogError("请输入网络图片地址");
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      setCoverDialogError("网络图片地址需要以 http:// 或 https:// 开头");
      return;
    }
    updateField("cover_image", url);
    setNetworkCoverUrl("");
    setCoverDialogError("");
    setCoverDialogOpen(false);
  }

  async function createTag(name: string) {
    const baseSlug = normalizeSlug(name) || `tag-${Date.now()}`;
    const created = await adminRequest<Tag>("/admin/tags", {
      method: "POST",
      body: JSON.stringify({
        name: name.trim(),
        slug: baseSlug,
        description: null,
      }),
    });
    setEditorTags((current) =>
      current.some((tag) => tag.id === created.id)
        ? current
        : [...current, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
    return created;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const editorForm = event.currentTarget;
    const title = form.title.trim();
    const content = form.content.trim();
    const slug = (form.slug.trim() || fallbackSlug(title)).toLowerCase();

    if (!title) {
      setError("文章标题不能为空");
      return;
    }
    if (!content) {
      setError("Markdown 正文不能为空");
      return;
    }

    setSaving(true);
    setError("");
    const payload = {
      title,
      slug,
      summary: form.summary.trim() || null,
      content,
      cover_image: form.cover_image.trim() || null,
      category_id: form.category_id ? Number(form.category_id) : null,
      tag_ids: form.tag_ids,
      is_recommended: form.is_recommended,
      is_top: form.is_top,
      status: form.status,
    };

    try {
      if (mode === "edit" && post) {
        await adminRequest<Post>(`/admin/posts/${post.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
      } else {
        await adminRequest<Post>("/admin/posts", {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }
      onSaved(
        mode === "edit"
          ? "文章保存成功，列表已刷新。"
          : "文章新增成功，列表已刷新。",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "保存失败");
      if (!fullscreen)
        editorForm.scrollIntoView({ block: "start", behavior: "instant" });
    } finally {
      setSaving(false);
    }
  }

  const toolbar = [
    { label: "撤销", icon: Undo2, action: undoContent },
    { label: "重做", icon: Redo2, action: redoContent },
    {
      label: "加粗",
      icon: Bold,
      action: () => insertMarkdown("**", "**", "加粗文本"),
    },
    {
      label: "斜体",
      icon: Italic,
      action: () => insertMarkdown("*", "*", "斜体文本"),
    },
    {
      label: "删除线",
      icon: Strikethrough,
      action: () => insertMarkdown("~~", "~~", "删除文本"),
    },
    {
      label: "一级标题",
      icon: Heading1,
      action: () => insertLine("# ", "一级标题"),
    },
    {
      label: "二级标题",
      icon: Heading2,
      action: () => insertLine("## ", "二级标题"),
    },
    {
      label: "三级标题",
      icon: Heading3,
      action: () => insertLine("### ", "三级标题"),
    },
    { label: "引用", icon: Quote, action: () => insertLine("> ", "引用内容") },
    { label: "无序列表", icon: List, action: () => insertLine("- ", "列表项") },
    {
      label: "有序列表",
      icon: ListOrdered,
      action: () => insertLine("1. ", "列表项"),
    },
    {
      label: "任务列表",
      icon: ListChecks,
      action: () => insertLine("- [ ] ", "待办项"),
    },
    {
      label: "行内代码",
      icon: Code,
      action: () => insertMarkdown("`", "`", "code"),
    },
    {
      label: "代码块",
      icon: Code2,
      action: () => insertMarkdown("```bash\n", "\n```", "echo hello"),
    },
    {
      label: "链接",
      icon: LinkIcon,
      action: () => insertMarkdown("[", "](https://example.com)", "链接文本"),
    },
    {
      label: "表格",
      icon: Table2,
      action: () =>
        insertLine("| 列 1 | 列 2 |\n| --- | --- |\n| 内容 | 内容 |", ""),
    },
    { label: "分割线", icon: Minus, action: () => insertLine("---", "") },
  ];

  return (
    <AdminModal
      open={open}
      title={mode === "edit" ? "编辑文章" : "新增文章"}
      size={fullscreen ? "full" : "xl"}
      onClose={() => {
        if (fullscreen) setFullscreen(false);
        else if (!saving) onClose();
      }}
      footer={
        <>
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
            disabled={saving}
          >
            取消
          </Button>
          <Button
            type="submit"
            form="post-modal-editor-form"
            disabled={saving || loadingPost}
          >
            {saving ? "提交中..." : "提交"}
          </Button>
        </>
      }
    >
      <form
        id="post-modal-editor-form"
        onInvalid={() => setFullscreen(false)}
        onSubmit={handleSubmit}
        className="workspace-editor grid grid-cols-1 gap-4"
      >
        {!fullscreen && <ModalError message={error} />}
        {loadingPost ? (
          <p className="rounded-md bg-muted px-3 py-2 text-sm font-bold text-muted-foreground">
            正在加载文章内容...
          </p>
        ) : null}

        <Card className="grid min-w-0 grid-cols-1 gap-3 overflow-visible border-none shadow-none">
          <label className="grid gap-2 text-sm font-bold text-foreground">
            <span>
              <RequiredLabel>文章标题</RequiredLabel>
            </span>
            <Input
              value={form.title}
              onChange={(event) => handleTitleChange(event.target.value)}
              required
              placeholder="请输入文章标题"
            />
          </label>
          <div className="grid gap-3 lg:grid-cols-[260px_minmax(0,1fr)_180px]">
            <div className="grid gap-2 text-sm font-bold text-foreground">
              <span>文章分类</span>
              <PostCategorySelect
                value={form.category_id}
                onChange={(value) => updateField("category_id", value)}
                categories={editorCategories}
              />
              {categoryError ? (
                <span className="text-xs font-bold text-destructive ">
                  {categoryError}
                </span>
              ) : null}
            </div>
            <div className="grid gap-2 text-sm font-bold text-foreground">
              <span>文章标签</span>
              <PostTagEditorSelect
                value={form.tag_ids}
                onChange={(value) => updateField("tag_ids", value)}
                tags={editorTags}
                onCreateTag={createTag}
              />
            </div>
            <AdminField label="上架状态">
              <CustomSelect
                value={form.status}
                onChange={(value) =>
                  updateField("status", value as PostFormState["status"])
                }
                options={[
                  { label: "草稿", value: "draft" },
                  { label: "上架", value: "published" },
                ]}
              />
            </AdminField>
          </div>
        </Card>

        <div className="grid gap-4 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
          <Card className="grid min-w-0 grid-cols-1 content-start gap-3 overflow-visible border-none shadow-none">
            <h3 className="text-sm font-semibold">文章封面</h3>
            {form.cover_image ? (
              <div className="group relative grid h-28 w-full max-w-full place-items-center overflow-hidden rounded-lg border border-border bg-muted text-xs font-bold text-muted-foreground">
                {!coverBroken ? (
                  <Image
                    fill
                    unoptimized
                    src={getPostCover({
                      id: post?.id ?? 1,
                      cover_image: form.cover_image,
                    })}
                    alt="文章封面预览"
                    className="h-full w-full object-cover"
                    onError={() => setCoverBroken(true)}
                  />
                ) : (
                  <span>加载失败</span>
                )}
                <IconButton
                  label="删除封面"
                  variant="danger"
                  size="sm"
                  className="absolute right-2 top-2"
                  onClick={() => updateField("cover_image", "")}
                >
                  <Trash2 />
                </IconButton>
              </div>
            ) : (
              <PopoverRoot open={coverMenuOpen} onOpenChange={setCoverMenuOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-28 border-dashed"
                    disabled={uploadingCover}
                  >
                    <ImageIcon />
                    {uploadingCover ? "上传中..." : "选择封面"}
                  </Button>
                </PopoverTrigger>
                <input
                  ref={coverFileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  disabled={uploadingCover}
                  onChange={(event) => {
                    void uploadCover(event.target.files?.[0] ?? null);
                    event.target.value = "";
                  }}
                />
                <PopoverContent align="start" className="grid gap-1">
                  <Button
                    variant="ghost"
                    className="justify-start"
                    onClick={() => {
                      setCoverMenuOpen(false);
                      coverFileInputRef.current?.click();
                    }}
                  >
                    <Upload />
                    本地上传
                  </Button>
                  <Button
                    variant="ghost"
                    className="justify-start"
                    onClick={() => void loadCoverLibrary()}
                  >
                    <FolderOpen />
                    文件库选择
                  </Button>
                  <Button
                    variant="ghost"
                    className="justify-start"
                    onClick={() => {
                      setCoverMenuOpen(false);
                      setNetworkCoverUrl("");
                      setCoverDialogError("");
                      setCoverDialogOpen(true);
                    }}
                  >
                    <ImageIcon />
                    网络图片
                  </Button>
                </PopoverContent>
              </PopoverRoot>
            )}
            <UploadProgress item={coverUploadProgress} />
          </Card>

          <Card className="grid min-w-0 grid-cols-1 gap-3 overflow-visible border-none shadow-none">
            <h3 className="text-sm font-semibold text-foreground">文章简介</h3>
            <label className="grid gap-2 text-sm font-bold text-foreground">
              <Textarea
                value={form.summary}
                onChange={(event) =>
                  updateField("summary", event.target.value.slice(0, 300))
                }
                rows={4}
                aria-label="文章简介"
                placeholder="请输入文章简介"
              />
            </label>
          </Card>
        </div>

        <Card className="grid min-w-0 grid-cols-1 gap-3 overflow-visible border-none shadow-none">
          <span className="text-sm font-bold text-foreground">
            <RequiredLabel>文章内容</RequiredLabel>
          </span>
          <div
            className={cn(
              "overflow-hidden rounded-lg border border-border bg-muted",
              fullscreen &&
                "fixed inset-2 z-[70] flex flex-col rounded-xl bg-card shadow-2xl sm:inset-4",
            )}
          >
            <div className="flex flex-wrap items-center gap-1 border-b border-border bg-card px-3 py-2">
              {fullscreen ? (
                <span className="mr-2 text-sm font-semibold text-foreground">
                  Markdown 全屏编辑
                </span>
              ) : null}
              {toolbar.map((item) => {
                const Icon = item.icon;
                return (
                  <IconButton
                    key={item.label}
                    variant="ghost"
                    size="sm"
                    onClick={item.action}
                    label={item.label}
                  >
                    <Icon />
                  </IconButton>
                );
              })}
              <IconButton
                variant="ghost"
                size="sm"
                label="插入图片"
                disabled={uploadingImage}
                onClick={() => imageInputRef.current?.click()}
              >
                <ImageIcon />
              </IconButton>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) => {
                  void uploadArticleImage(event.target.files?.[0] ?? null);
                  event.target.value = "";
                }}
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setContent(normalizeYuqueMarkdown(form.content))}
              >
                <WandSparkles />
                整理语雀文本
              </Button>
              <span className="ml-auto text-xs font-bold text-muted-foreground">
                {uploadingImage
                  ? "图片上传中..."
                  : `${form.content.length} 字符`}
              </span>
              {fullscreen ? (
                <Button
                  type="submit"
                  form="post-modal-editor-form"
                  disabled={saving || loadingPost}
                  className="min-h-9 px-3 py-1 text-xs"
                >
                  {saving ? "提交中..." : "提交"}
                </Button>
              ) : null}
              <IconButton
                size="sm"
                variant="ghost"
                active={showPreview}
                label={showPreview ? "隐藏预览" : "显示预览"}
                onClick={() => setShowPreview((value) => !value)}
              >
                <Eye />
              </IconButton>
              <IconButton
                size="sm"
                variant="ghost"
                label={fullscreen ? "退出全屏" : "全屏编辑"}
                onClick={() => setFullscreen((value) => !value)}
              >
                {fullscreen ? <Minimize2 /> : <Maximize2 />}
              </IconButton>
            </div>
            {fullscreen && <ModalError message={error} />}
            <UploadProgress item={imageUploadProgress} />
            <div
              className={cn(
                "grid",
                showPreview && "lg:grid-cols-2",
                fullscreen && "min-h-0 flex-1",
              )}
            >
              <Textarea
                aria-label="文章内容"
                ref={textareaRef}
                value={form.content}
                onChange={(event) => setContent(event.target.value)}
                onScroll={handleEditorScroll}
                required
                spellCheck={false}
                className={cn(
                  "min-h-[460px] resize-y border-0 bg-card px-4 py-4 font-mono text-sm leading-7 text-foreground outline-none ring-[var(--admin-focus-ring)] focus:ring-4 font-normal rounded-none",
                  fullscreen && "h-full min-h-0 resize-none overflow-auto",
                )}
                placeholder="在这里编写 Markdown 内容..."
              />
              {showPreview ? (
                <div
                  ref={previewRef}
                  className={cn(
                    "markdown-editor-preview min-h-[460px] overflow-auto border-t border-border bg-card px-5 py-4 lg:border-l lg:border-t-0",
                    fullscreen && "h-full min-h-0",
                  )}
                >
                  {form.content.trim() ? (
                    <MarkdownView content={renderedPreview} />
                  ) : (
                    <p className="text-sm font-bold text-muted-foreground">
                      Markdown 预览会显示在这里
                    </p>
                  )}
                </div>
              ) : null}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-border bg-card px-3 py-2 text-xs font-bold text-muted-foreground">
              <span>字数：{form.content.length}</span>
              <Button
                variant={syncScroll ? "primary" : "outline"}
                size="sm"
                onClick={() => setSyncScroll((value) => !value)}
                disabled={!showPreview}
                aria-pressed={syncScroll}
              >
                {syncScroll ? "同步滚动：开" : "同步滚动：关"}
              </Button>
            </div>
          </div>
        </Card>
      </form>
      <Dialog
        open={coverLibraryOpen}
        onClose={() => setCoverLibraryOpen(false)}
        title="文件库选择"
        description="点击图片设为文章封面。"
        size="lg"
      >
        {loadingLibrary ? (
          <p className="rounded-md bg-muted px-3 py-3 text-sm font-bold text-muted-foreground">
            正在加载文件库图片...
          </p>
        ) : mediaAssets.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {mediaAssets.map((asset) => (
              <Button
                variant="outline"
                key={asset.id}
                type="button"
                onClick={() => {
                  updateField("cover_image", asset.url);
                  setCoverLibraryOpen(false);
                }}
                className="group grid min-w-0 grid-cols-1 gap-2 bg-muted p-2 text-left"
              >
                <span className="grid h-28 place-items-center overflow-hidden rounded-md bg-card text-xs font-bold text-muted-foreground">
                  <Image
                    width={240}
                    height={112}
                    unoptimized
                    src={getAssetUrl(asset.url)}
                    alt={asset.original_name}
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    loading="lazy"
                  />
                </span>
                <span className="truncate text-xs font-bold text-muted-foreground">
                  {asset.original_name}
                </span>
              </Button>
            ))}
          </div>
        ) : (
          <p className="rounded-md bg-muted px-3 py-3 text-sm font-bold text-muted-foreground">
            文件库暂无可选图片
          </p>
        )}
      </Dialog>
      <Dialog
        open={coverDialogOpen}
        title="添加网络图片"
        size="sm"
        onClose={() => setCoverDialogOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCoverDialogOpen(false)}>
              取消
            </Button>
            <Button onClick={applyNetworkCover}>确定</Button>
          </>
        }
      >
        <Input
          value={networkCoverUrl}
          label="网络图片地址"
          autoFocus
          error={coverDialogError}
          placeholder="https://example.com/image.webp"
          onChange={(event) => {
            setNetworkCoverUrl(event.target.value);
            setCoverDialogError("");
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              applyNetworkCover();
            }
          }}
        />
      </Dialog>
    </AdminModal>
  );
}
