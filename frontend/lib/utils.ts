import { clsx, type ClassValue } from "clsx";
import { journalScenes, starterCover } from "@/lib/journal";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value?: string | null) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

export function getAssetUrl(path?: string | null) {
  if (!path) return starterCover;
  if (path.startsWith("http")) return path;
  if (path.startsWith("/uploads")) {
    const apiBase =
      process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";
    const origin = apiBase.replace(/\/api\/v1\/?$/, "");
    return `${origin}${path}`;
  }
  return path;
}

export function excerpt(text?: string | null, maxLength = 120) {
  if (!text) return "";
  return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
}

export function normalizeSlug(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

const editorialCovers = journalScenes.slice(1);

export function getPostCover(post: {
  id: number;
  cover_image?: string | null;
}) {
  return post.cover_image && post.cover_image !== starterCover
    ? getAssetUrl(post.cover_image)
    : editorialCovers[Math.abs(post.id - 1) % editorialCovers.length];
}
