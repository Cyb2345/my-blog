import { Reader } from "@/components/blog/Reader";
import { loadLibrary } from "../library";

export default async function DocDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, { page }] = await Promise.all([params, searchParams]);
  return <Reader slug={slug} library={loadLibrary(page)} />;
}
