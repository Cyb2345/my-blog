import { ArchiveTopics } from "@/components/blog/ArchiveTopics";

export default async function TagPostsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, { page }] = await Promise.all([params, searchParams]);
  return <ArchiveTopics section="tags" slug={slug} page={page} />;
}
