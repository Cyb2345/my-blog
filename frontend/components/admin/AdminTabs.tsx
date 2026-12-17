"use client";

import { LockKeyhole, X } from "lucide-react";

import { useEffect, useRef } from "react";
import { useAdminLayout } from "@/components/admin/AdminLayoutContext";

export type AdminTab = {
  href: string;
  label: string;
  pinned?: boolean;
};

export function AdminTabs({
  tabs,
  activeHref,
  onNavigate,
  onClose,
}: {
  tabs: AdminTab[];
  activeHref: string;
  onNavigate: (href: string) => void;
  onClose: (href: string) => void;
}) {
  const { settings, t } = useAdminLayout();
  const currentTab = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tab = currentTab.current;
    const strip = tab?.parentElement;
    if (!strip || !tab) return;
    const offset =
      tab.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    if (offset < 0) strip.scrollLeft += offset;
    else if (offset + tab.offsetWidth > strip.clientWidth)
      strip.scrollLeft += offset + tab.offsetWidth - strip.clientWidth;
  }, [activeHref, tabs, settings.showTabs]);
  if (!settings.showTabs) return null;

  return (
    <div className="admin-tabs flex items-center gap-1 overflow-x-auto bg-card px-3">
      {tabs.map((tab) => {
        const active = tab.href === activeHref;
        return (
          <div
            key={tab.href}
            className="workspace-tab"
            ref={active ? currentTab : null}
            data-active={active}
          >
            <button
              type="button"
              data-admin-href={tab.href}
              aria-current={active ? "page" : undefined}
              onClick={() => onNavigate(tab.href)}
              className="inline-flex h-full items-center gap-1.5 px-1"
            >
              {tab.pinned ? (
                <LockKeyhole className="h-3 w-3" aria-hidden="true" />
              ) : null}
              <span>{t(tab.label)}</span>
            </button>
            {!tab.pinned ? (
              <button
                type="button"
                onClick={() => onClose(tab.href)}
                className="ml-1 grid h-5 w-5 place-items-center rounded text-current hover:bg-accent"
                aria-label={`${t("关闭")} ${t(tab.label)}`}
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
