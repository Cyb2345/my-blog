import { ArchiveTopics } from "@/components/blog/ArchiveTopics";

export default async function TagsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  return <ArchiveTopics section="tags" page={page} />;
}
