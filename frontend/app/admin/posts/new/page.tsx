"use client";

import { AdminPage } from "@/components/admin/AdminPage";
import { PostEditor } from "@/components/admin/PostEditor";

export default function NewPostPage() {
  return (
    <AdminPage>
      <PostEditor />
    </AdminPage>
  );
}
