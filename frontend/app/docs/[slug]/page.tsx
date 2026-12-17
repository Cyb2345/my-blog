import { Reader } from "@/components/blog/Reader";

export default async function DocDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <Reader slug={slug} docs />;
}
