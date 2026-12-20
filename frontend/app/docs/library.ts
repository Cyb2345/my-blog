import { safeApiFetch } from "@/lib/api";
import { buildDocTree } from "@/lib/docs";
import type { Paginated, Post } from "@/types/blog";

export async function loadLibrary(value?: string) {
  const page = Number(value);
  const paged = Number.isSafeInteger(page) && page > 1;
  const query = paged ? "?page=" + page : "";
  const posts = await safeApiFetch<Paginated<Post> | null>(
    "/posts?page_size=100" + (paged ? "&page=" + page : ""),
    null,
  );

  // DocsNav builds its links from the slug. Keep the current index page
  // in those links without changing the slug used for detail requests.
  const items = posts?.items ?? [];
  const groups = buildDocTree(
    query ? items.map((post) => ({ ...post, slug: post.slug + query })) : items,
  );
  return { groups, query, posts };
}
