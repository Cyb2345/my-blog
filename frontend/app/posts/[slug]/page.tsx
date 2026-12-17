import { Reader } from "@/components/blog/Reader";

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <Reader slug={slug} />;
}
