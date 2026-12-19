import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type AdminPageProps = {
  children: ReactNode;
  className?: string;
};

export function AdminPage({ children, className }: AdminPageProps) {
  return (
    <div
      className={cn("workspace-page grid min-w-0 grid-cols-1 gap-4", className)}
    >
      {children}
    </div>
  );
}
