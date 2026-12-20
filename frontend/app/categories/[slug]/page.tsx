import { ArchiveTopics } from "@/components/blog/ArchiveTopics";

export default async function CategoryPostsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, { page }] = await Promise.all([params, searchParams]);
  return <ArchiveTopics section="categories" slug={slug} page={page} />;
}
