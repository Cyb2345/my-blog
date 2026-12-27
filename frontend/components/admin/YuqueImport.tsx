"use client";

import { BookOpen, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { AdminModal, ModalError } from "@/components/admin/AdminModal";
import {
  UploadProgress,
  type UploadProgressItem,
} from "@/components/admin/UploadProgress";
import { storeArticleImages } from "@/components/admin/useArticleImages";
import { YuqueBrowser } from "@/components/admin/YuqueBrowser";
import { YuqueTitles, type YuqueArticle } from "@/components/admin/YuqueTitles";
import { MarkdownView } from "@/components/blog/MarkdownView";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs } from "@/components/ui/tabs";
import { articleMarkdown } from "@/lib/article-images";
import { adminRequest } from "@/lib/auth";

type Title = { id: number; title: string; imported: boolean };
type Page = { namespace: string; items: Title[]; has_more: boolean };
type ImportProps = { onImported: (message: string) => void };

export function YuqueImport({ onImported }: ImportProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        data-yuque-import
        variant="secondary"
        onClick={() => setOpen(true)}
      >
        <BookOpen />
        语雀导入
      </Button>
      {open && (
        <YuqueDialog onClose={() => setOpen(false)} onImported={onImported} />
      )}
    </>
  );
}

function YuqueDialog({
  onClose,
  onImported,
}: ImportProps & { onClose: () => void }) {
  const [mode, setMode] = useState<"browser" | "token">("browser");
  const [article, setArticle] = useState<YuqueArticle | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<UploadProgressItem | null>(null);

  async function save() {
    if (!article || article.imported || saving) return;
    setSaving(true);
    setError("");
    try {
      const result = await storeArticleImages(article.content, setProgress);
      setArticle({ ...article, content: result.content });
      await adminRequest("/admin/posts", {
        method: "POST",
        body: JSON.stringify({
          title: article.title.slice(0, 160),
          slug: article.slug,
          content: result.content,
          status: "draft",
        }),
      });
      onImported(
        `《${article.title}》已导入草稿${result.failed ? `，${result.failed} 张图片保留原链接，请在编辑器里重试转存。` : ""}`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "导入失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminModal
      open
      title={article ? "语雀文档预览" : "语雀导入"}
      size={article ? "lg" : "md"}
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        article ? (
          <>
            <Button
              variant="ghost"
              disabled={saving}
              onClick={() => {
                setArticle(null);
                setError("");
                setProgress(null);
              }}
            >
              返回列表
            </Button>
            <Button disabled={article.imported} loading={saving} onClick={save}>
              {article.imported
                ? "已导入"
                : saving
                  ? "正在导入…"
                  : "导入为草稿"}
            </Button>
          </>
        ) : undefined
      }
    >
      <div className="grid min-w-0 gap-4">
        <ModalError message={error} />
        {article && (
          <>
            <h2 className="break-words text-xl font-bold">{article.title}</h2>
            <UploadProgress item={progress} />
            <div className="min-w-0 overflow-auto border-t border-border pt-4">
              <MarkdownView content={article.content} previewImages />
            </div>
          </>
        )}
        {!article && (
          <Tabs<"browser" | "token">
            value={mode}
            onChange={setMode}
            items={[
              { value: "browser", label: "浏览器同步" },
              { value: "token", label: "访问令牌" },
            ]}
          />
        )}
        {mode === "browser" ? (
          !article && <YuqueBrowser onPreview={setArticle} />
        ) : (
          <div hidden={!!article}>
            <YuqueTokenSource onPreview={setArticle} paused={!!article} />
          </div>
        )}
      </div>
    </AdminModal>
  );
}

function YuqueTokenSource({
  onPreview,
  paused,
}: {
  onPreview: (doc: YuqueArticle) => void;
  paused: boolean;
}) {
  const [page, setPage] = useState<Page | null>(null);
  const [configure, setConfigure] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [connectionError, setConnectionError] = useState(false);
  const load = useCallback(async (offset = 0, signal?: AbortSignal) => {
    setBusy(true);
    setError("");
    try {
      const data = await adminRequest<Page>(
        `/admin/yuque/docs?offset=${offset}`,
        { signal, cache: "no-store" },
      );
      if (signal?.aborted) return;
      setConnectionError(false);
      setConfigure(!data.namespace);
      setPage((last) => {
        if (!offset || !last || last.namespace !== data.namespace) return data;
        const seen = new Set(last.items.map((item) => item.id));
        const more = data.items.filter((item) => !seen.has(item.id));
        return {
          ...data,
          items: [...last.items, ...more],
          has_more: data.has_more && more.length > 0,
        };
      });
    } catch (err) {
      if (!signal?.aborted) {
        setError(err instanceof Error ? err.message : "读取标题失败");
        setConnectionError(true);
      }
    } finally {
      if (!signal?.aborted) setBusy(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(0, controller.signal);
    return () => controller.abort();
  }, [load]);

  useEffect(() => {
    if (
      paused ||
      configure ||
      busy ||
      error ||
      !page?.namespace ||
      page.items.length > 20
    )
      return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [paused, configure, busy, error, page, load]);

  async function connection(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (busy) return;
    const form = event && new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    try {
      const data = await adminRequest<Page | null>(
        "/admin/yuque/connection",
        form
          ? {
              method: "PUT",
              body: JSON.stringify({
                namespace: form.get("namespace"),
                token: form.get("token"),
              }),
            }
          : { method: "DELETE" },
      );
      setPage(data);
      setConnectionError(false);
      setConfigure(!data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "更新语雀连接失败");
    } finally {
      setBusy(false);
    }
  }

  async function preview(item: Title) {
    setBusy(true);
    setError("");

    try {
      const doc = await adminRequest<{ content: string; html: boolean }>(
        `/admin/yuque/docs/${item.id}`,
        { cache: "no-store" },
      );
      const content = articleMarkdown(doc.content, doc.html);
      if (!content.trim()) throw new Error("未读取到可导入的内容");
      onPreview({ ...item, slug: `yuque-${item.id}`, content });
    } catch (err) {
      setError(err instanceof Error ? err.message : "读取正文失败");
    } finally {
      setBusy(false);
    }
  }

  const settings = configure || (!page && connectionError);
  return (
    <div className="grid min-w-0 gap-4">
      <ModalError message={error} />
      {settings ? (
        <form
          key={page?.namespace || String(connectionError)}
          className="grid gap-4"
          onSubmit={connection}
        >
          <Input
            label="知识库地址"
            name="namespace"
            required
            defaultValue={page?.namespace}
            placeholder="https://www.yuque.com/空间名/知识库名"
          />
          <Input
            label="语雀访问令牌"
            name="token"
            type="password"
            autoComplete="new-password"
            required
            maxLength={512}
            placeholder="填写有文档读取权限的令牌"
            hint={
              <>
                <a
                  className="text-primary underline"
                  target="_blank"
                  rel="noreferrer"
                  href="https://www.yuque.com/settings/tokens"
                >
                  在语雀创建令牌
                </a>
                ，只需读取权限。令牌加密保存在服务端。
              </>
            }
          />
          <div className="flex flex-wrap justify-end gap-2">
            {(page?.namespace || connectionError) && (
              <Button
                variant="ghost"
                className="mr-auto text-destructive"
                disabled={busy}
                onClick={() => void connection()}
              >
                断开连接
              </Button>
            )}
            {page?.namespace && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setConfigure(false);
                  setError("");
                }}
              >
                取消
              </Button>
            )}
            {connectionError && !page && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => void load()}
              >
                重试读取
              </Button>
            )}
            <Button type="submit" loading={busy}>
              验证并连接
            </Button>
          </div>
        </form>
      ) : page ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="min-w-0 flex-1 truncate text-sm font-semibold"
              title={page.namespace}
            >
              {page.namespace}
            </span>
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setConfigure(true)}
            >
              连接设置
            </Button>
            <Button
              size="sm"
              variant="secondary"
              loading={busy}
              onClick={() => void load()}
            >
              <RefreshCw />
              刷新
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            仅同步标题。点击标题查看正文，确认后再导入草稿。
          </p>
          <YuqueTitles
            items={page.items.map((item) => ({
              ...item,
              slug: `yuque-${item.id}`,
            }))}
            busy={busy}
            onSelect={preview}
          />
          {page.has_more && (
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => void load(page.items.length)}
            >
              加载更多
            </Button>
          )}
        </>
      ) : (
        <p role="status" className="text-sm text-muted-foreground">
          正在读取语雀标题…
        </p>
      )}
    </div>
  );
}
