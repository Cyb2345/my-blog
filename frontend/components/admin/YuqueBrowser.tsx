"use client";

import { Download, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { ModalError } from "@/components/admin/AdminModal";
import {
  YuqueTitles,
  type YuqueArticle,
  type YuqueTitle,
} from "@/components/admin/YuqueTitles";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { articleMarkdown } from "@/lib/article-images";
import { adminRequest } from "@/lib/auth";
import { browserRequest, watchTitles } from "@/lib/yuque-browser";

function Setup() {
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-muted/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <strong>用已登录语雀的 Chrome 导入</strong>
        <a
          href="/downloads/yuque-import.zip"
          download
          className={buttonVariants({ size: "sm" })}
        >
          <Download />
          下载扩展
        </a>
      </div>
      <ol className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-muted-foreground">
        <li>
          解压下载的文件。打开{" "}
          <code className="select-all text-foreground">
            chrome://extensions
          </code>
          ，开启「开发者模式」，点「加载已解压的扩展程序」，选中包含
          manifest.json 的文件夹。
        </li>
        <li>
          回到此页，点击浏览器工具栏的「语雀导入」扩展，核对网址，选择「连接此后台」。刷新网页后需要重新连接。
        </li>
        <li>
          在语雀文档阅读页点击扩展，选择「同步当前标题」或「同步目录标题」，再回这里预览。
        </li>
      </ol>
    </div>
  );
}

export function YuqueBrowser({
  onPreview,
}: {
  onPreview: (article: YuqueArticle) => void;
}) {
  const [items, setItems] = useState<YuqueTitle[] | null>(null);
  const [busy, setBusy] = useState<
    "list" | "preview" | "clear" | "disconnect" | null
  >("list");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const pending = useRef<AbortController | null>(null);

  const load = useCallback(
    async (action: "list" | "clear" | "disconnect" = "list") => {
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      const { signal } = controller;
      setBusy(action);
      setError("");
      let connected = false;
      try {
        const result = await browserRequest(action, signal);
        if (signal.aborted) return;
        if (action !== "list") setQuery("");
        if (action === "disconnect") {
          setItems(null);
          return;
        }
        if (
          !Array.isArray(result.items) ||
          result.items.length > 500 ||
          result.items.some(
            (item) =>
              !/^yuque-web-[a-f0-9]{64}$/.test(item.key) ||
              typeof item.title !== "string",
          )
        )
          throw new Error("扩展版本不匹配，请重新下载");
        connected = true;
        const slugs = result.items.map((item) => item.key);
        const imported = new Set(
          slugs.length
            ? await adminRequest<string[]>("/admin/yuque/browser/status", {
                method: "POST",
                body: JSON.stringify({ slugs }),
                signal,
                cache: "no-store",
              })
            : [],
        );
        if (!signal.aborted)
          setItems(
            result.items.map((item) => ({
              slug: item.key,
              title: item.title,
              imported: imported.has(item.key),
            })),
          );
      } catch (err) {
        if (signal.aborted) return;
        setItems(null);
        const message = err instanceof Error ? err.message : "读取标题失败";
        if (connected || message !== "尚未连接扩展") setError(message);
      } finally {
        if (!signal.aborted) setBusy(null);
      }
    },
    [],
  );

  useEffect(() => {
    void load();
    const stop = watchTitles(() => void load());
    return () => {
      stop();
      pending.current?.abort();
    };
  }, [load]);

  async function preview(item: YuqueTitle) {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setBusy("preview");
    setError("");
    try {
      const result = await browserRequest(
        "preview",
        controller.signal,
        item.slug,
      );
      if (controller.signal.aborted) return;
      const content =
        typeof result.html === "string" && result.html.length <= 8_000_000
          ? articleMarkdown(result.html, true)
          : "";
      if (!content.trim())
        throw new Error("未找到正文，请打开原文阅读页再同步。");
      onPreview({ ...item, content });
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : "读取失败");
    } finally {
      if (!controller.signal.aborted) setBusy(null);
    }
  }

  const filtered = items?.filter((item) =>
    item.title.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <div data-yuque-browser className="grid min-w-0 gap-4">
      <ModalError message={error} />
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-auto text-sm font-semibold" role="status">
          {busy === "preview"
            ? "正在读取语雀正文…"
            : items
              ? `已连接 · ${items.length} 个标题`
              : busy
                ? "正在检测扩展…"
                : "未连接扩展 · 无需语雀令牌"}
        </span>
        {items && (
          <>
            {items.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                disabled={!!busy}
                onClick={() => void load("clear")}
              >
                清空列表
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              disabled={!!busy}
              onClick={() => void load("disconnect")}
            >
              断开连接
            </Button>
          </>
        )}
        <Button
          variant="secondary"
          size="sm"
          disabled={!!busy}
          loading={busy === "list"}
          onClick={() => void load()}
        >
          {busy !== "list" && <RefreshCw />}
          {items ? "刷新" : "重新检测"}
        </Button>
      </div>
      {items ? (
        <>
          <p className="text-sm leading-relaxed text-muted-foreground">
            在{" "}
            <a
              href="https://www.yuque.com/"
              target="_blank"
              rel="noreferrer"
              className="text-primary underline"
            >
              语雀阅读页
            </a>{" "}
            用扩展同步当前标题或已展开的目录。点击标题预览时，扩展可能临时打开语雀原文。确认后才会保存草稿。
          </p>
          {items.length > 0 && filtered && (
            <>
              {items.length > 8 && (
                <Input
                  aria-label="筛选标题"
                  placeholder="筛选标题"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              )}
              <YuqueTitles items={filtered} busy={!!busy} onSelect={preview} />
            </>
          )}
          <p className="text-xs text-muted-foreground">
            关闭此标签页或断开连接会清空临时列表，不影响语雀原文和博客草稿。
          </p>
        </>
      ) : (
        <Setup />
      )}
    </div>
  );
}
