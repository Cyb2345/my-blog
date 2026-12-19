import { AdminPage } from "@/components/admin/AdminPage";
import { PostEditor } from "@/components/admin/PostEditor";

export default async function EditPostPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AdminPage>
      <PostEditor postId={Number(id)} />
    </AdminPage>
  );
}
