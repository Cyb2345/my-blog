import { Check, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

export type YuqueTitle = { title: string; imported: boolean; slug: string };
export type YuqueArticle = YuqueTitle & { content: string };

export function YuqueTitles<T extends YuqueTitle>({
  items,
  busy,
  onSelect,
}: {
  items: T[];
  busy: boolean;
  onSelect: (item: T) => void;
}) {
  return (
    <div className="min-w-0 divide-y divide-border border-y border-border">
      {items.map((item) => (
        <Button
          key={item.slug}
          variant="ghost"
          className="flex h-auto w-full justify-start gap-3 py-3 text-left"
          disabled={busy}
          onClick={() => onSelect(item)}
        >
          <span className="min-w-0 flex-1 truncate" title={item.title}>
            {item.title}
          </span>
          {item.imported && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Check />
              已导入
            </span>
          )}
          <ChevronRight className="text-muted-foreground" />
        </Button>
      ))}
      {!items.length && (
        <p className="py-6 text-center text-sm text-muted-foreground">
          暂无匹配的文档
        </p>
      )}
    </div>
  );
}
