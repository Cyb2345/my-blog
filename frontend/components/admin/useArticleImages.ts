"use client";

import { useRef, useState, type ClipboardEvent } from "react";

import type { UploadProgressItem } from "@/components/admin/UploadProgress";
import {
  articleMarkdown,
  clipboardMarkdown,
  imageMarkdown,
  transferImages,
} from "@/lib/article-images";
import { adminRequest, adminUpload } from "@/lib/auth";
import type { MediaAsset } from "@/types/blog";

function uploadFile(file: File, onProgress?: (value: number) => void) {
  const form = new FormData();
  form.append("file", file);
  form.append("usage_type", "article_image");
  return adminUpload<MediaAsset>("/admin/uploads/image", form, { onProgress });
}

export async function storeArticleImages(
  content: string,
  report: (progress: UploadProgressItem) => void,
) {
  const result = await transferImages(content, async (url, index, total) => {
    report({
      fileName: `转存正文图片 ${index} / ${total}`,
      progress: ((index - 1) * 100) / total,
      status: "uploading",
    });
    if (/^data:/i.test(url)) {
      const blob = await (await fetch(url)).blob();
      return (
        await uploadFile(
          new File([blob], "image." + blob.type.split("/")[1], {
            type: blob.type,
          }),
        )
      ).url;
    }
    const image = await adminRequest<MediaAsset>("/admin/uploads/yuque", {
      method: "POST",
      body: JSON.stringify({ url }),
    });
    return image.url;
  });
  if (result.total)
    report({
      fileName: `已转存 ${result.total - result.failed} / ${result.total} 张图片`,
      progress: 100,
      status: result.failed ? "error" : "success",
      error: result.failed
        ? "部分图片已保留原链接，可重试转存。私有或已过期的图片可直接粘贴截图替换。"
        : undefined,
    });
  return result;
}

export function useArticleImages(
  content: string,
  onChange: (value: string) => void,
) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [progress, setProgress] = useState<UploadProgressItem | null>(null);
  const busy = progress?.status === "uploading";

  // Lock only the Markdown input while working. Commit once so Undo restores
  // the original selection's contents, never a temporary upload marker.
  function insertion() {
    const input = textareaRef.current;
    const start = input?.selectionStart ?? content.length;
    const end = input?.selectionEnd ?? start;
    return (text: string) => {
      if (!text) return;
      onChange(content.slice(0, start) + text + content.slice(end));
      requestAnimationFrame(() => {
        if (!input?.isConnected) return;
        input.focus({ preventScroll: true });
        input.setSelectionRange(start + text.length, start + text.length);
      });
    };
  }

  async function uploadFiles(files: File[]) {
    if (busy || !files.length) return;
    const insert = insertion();
    const uploaded: string[] = [];
    const errors: string[] = [];
    for (const file of files) {
      const report = (progress: number) =>
        setProgress({ fileName: file.name, progress, status: "uploading" });
      report(0);
      try {
        const asset = await uploadFile(file, report);
        uploaded.push(
          imageMarkdown(
            asset.original_name?.replace(/\.[^.]+$/, "") || "图片",
            asset.url,
          ),
        );
      } catch (err) {
        errors.push(
          err instanceof Error ? err.message : "正文图片上传失败，请重试",
        );
      }
    }
    insert(uploaded.join("\n\n"));
    setProgress({
      fileName: `已上传 ${uploaded.length} / ${files.length} 张图片`,
      progress: 100,
      status: errors.length ? "error" : "success",
      error: errors[0],
    });
  }

  async function store(markdown: string, commit: (text: string) => void) {
    setProgress(null);
    try {
      const result = await storeArticleImages(markdown, setProgress);
      commit(result.content);
    } catch {
      commit(markdown);
      setProgress({
        fileName: "图片转存",
        status: "error",
        progress: 0,
        error: "已保留原文，请重试转存。",
      });
    }
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    if (busy || event.currentTarget.readOnly) return;
    const clipboard = event.clipboardData;
    const plain =
      clipboard.getData("text/markdown") || clipboard.getData("text/plain");
    const html = clipboard.getData("text/html");
    const files = Array.from(clipboard.files ?? []).filter((file) =>
      file.type.startsWith("image/"),
    );
    if (!files.length) {
      for (const item of Array.from(clipboard.items ?? [])) {
        if (item.kind !== "file" || !item.type.startsWith("image/")) continue;
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (
      files.length &&
      (!plain.trim() || (!/<img\b/i.test(html) && !plain.includes("![")))
    ) {
      event.preventDefault();
      void uploadFiles(files);
      return;
    }
    if (
      !plain.includes("![") &&
      !/<img\b/i.test(plain) &&
      !/<img\b/i.test(html)
    )
      return;
    const text = clipboardMarkdown(plain, html).replace(/\r\n?/g, "\n");
    if (!text) return;
    event.preventDefault();
    void store(text, insertion());
  }

  return {
    textareaRef,
    busy,
    progress,
    uploadFiles,
    onPaste,
    canRetry:
      /(?:cdn2?\.nlark\.com|cdn\.yuque\.com|yuque\.oss-cn-hangzhou\.aliyuncs\.com|data:image\/)/i.test(
        content,
      ),
    retry: () => store(articleMarkdown(content), onChange),
  };
}
