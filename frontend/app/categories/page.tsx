import { ArchiveTopics } from "@/components/blog/ArchiveTopics";

export default async function CategoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  return <ArchiveTopics section="categories" page={page} />;
}
