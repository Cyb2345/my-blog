"use client";

import { ChevronDown, LockKeyhole, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

import { useAdminLayout } from "@/components/admin/AdminLayoutContext";
import { Button, buttonVariants } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import {
  PopoverContent,
  PopoverRoot,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type AdminTab = {
  href: string;
  label: string;
  pinned?: boolean;
};

function moveFocus(event: KeyboardEvent, previous: string, next: string) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const { key, currentTarget, target } = event;
  if (![previous, next, "Home", "End"].includes(key)) return;
  const buttons = Array.from(
    currentTarget.querySelectorAll<HTMLButtonElement>("[data-admin-href]"),
  );
  if (!(target instanceof HTMLButtonElement)) return;
  const index = buttons.indexOf(target);
  if (index < 0) return;
  event.preventDefault();
  const offset = key === previous ? -1 : 1;
  if (key === "Home") buttons[0].focus();
  else if (key === "End") buttons[buttons.length - 1].focus();
  else buttons[(index + offset + buttons.length) % buttons.length].focus();
}

function useTabOverflow(tabs: AdminTab[], activeHref: string) {
  const measure = useRef<HTMLDivElement>(null);
  const [limit, setLimit] = useState(0);

  useLayoutEffect(() => {
    const row = measure.current;
    if (!row) return;
    const items = Array.from(row.children);
    const trigger = items.pop();
    if (!trigger) return;

    // The sizing row never shrinks or hides individual tabs, so fitting is stable.
    const fit = () => {
      const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
      const available = row.getBoundingClientRect().width + gap;
      const widths = items.map(
        (item) => item.getBoundingClientRect().width + gap,
      );
      if (widths.reduce((sum, width) => sum + width, 0) <= available) {
        setLimit(tabs.length);
        return;
      }

      let remaining = available - trigger.getBoundingClientRect().width - gap;
      tabs.forEach((tab, index) => {
        if (tab.pinned || tab.href === activeHref) remaining -= widths[index];
      });
      const firstHidden = tabs.findIndex((tab, index) => {
        if (tab.pinned || tab.href === activeHref) return false;
        remaining -= widths[index];
        return remaining < 0;
      });
      setLimit(firstHidden < 0 ? tabs.length : firstHidden);
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    items.forEach((item) => observer.observe(item));
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [tabs, activeHref]);

  const visible: AdminTab[] = [];
  const overflow: AdminTab[] = [];
  tabs.forEach((tab, index) => {
    if (index < limit || tab.pinned || tab.href === activeHref)
      visible.push(tab);
    else overflow.push(tab);
  });
  return { measure, visible, overflow };
}

type AdminTabsProps = {
  tabs: AdminTab[];
  activeHref: string;
  onNavigate: (href: string) => void;
  onClose: (href: string) => void;
};

export function AdminTabs(props: AdminTabsProps) {
  const { settings } = useAdminLayout();
  return settings.showTabs ? <TabStrip {...props} /> : null;
}

function TabStrip({ tabs, activeHref, onNavigate, onClose }: AdminTabsProps) {
  const { t, locale } = useAdminLayout();
  const { measure, visible, overflow } = useTabOverflow(tabs, activeHref);
  const strip = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const more = locale === "en-US" ? "More tabs" : "更多标签页";

  function closeButton(tab: AdminTab) {
    return (
      <IconButton
        variant="ghost"
        label={`${t("关闭")} ${t(tab.label)}`}
        className="size-5 shrink-0 text-current [&_svg]:size-3"
        onClick={(event) => {
          // Keep focus in the popover when the focused close button disappears.
          const row = event.currentTarget.parentElement;
          if (row && !strip.current?.contains(row)) {
            const neighbor =
              row.nextElementSibling ?? row.previousElementSibling;
            neighbor
              ?.querySelector<HTMLButtonElement>("[data-admin-href]")
              ?.focus();
          }
          onClose(tab.href);
        }}
      >
        <X aria-hidden="true" />
      </IconButton>
    );
  }

  function renderTab(tab: AdminTab, measuring: boolean) {
    const active = tab.href === activeHref;
    const label = t(tab.label);
    const content = (
      <>
        {tab.pinned && (
          <LockKeyhole className="size-3 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{label}</span>
      </>
    );
    return (
      <div key={tab.href} className="workspace-tab" data-active={active}>
        {measuring ? (
          <span className="workspace-tab-link">{content}</span>
        ) : (
          <button
            type="button"
            data-admin-href={tab.href}
            aria-current={active ? "page" : undefined}
            title={label}
            onClick={() => onNavigate(tab.href)}
            className="workspace-tab-link admin-focusable"
          >
            {content}
          </button>
        )}
        {!tab.pinned &&
          (measuring ? <span className="size-5" /> : closeButton(tab))}
      </div>
    );
  }

  return (
    <div className="admin-tabs bg-card px-3">
      <div className="relative min-w-0">
        <div
          ref={measure}
          className="workspace-tabs-row workspace-tabs-measure"
          aria-hidden="true"
        >
          {tabs.map((tab) => renderTab(tab, true))}
          <span className="size-9 shrink-0" />
        </div>
        <div
          ref={strip}
          className="workspace-tabs-row"
          onKeyDown={(event) => moveFocus(event, "ArrowLeft", "ArrowRight")}
        >
          {visible.map((tab) => renderTab(tab, false))}
          {overflow.length > 0 && (
            <PopoverRoot open={open} onOpenChange={setOpen}>
              <PopoverTrigger
                className={cn(
                  buttonVariants({ variant: "ghost", size: "icon" }),
                  "ml-auto size-9 shrink-0 text-muted-foreground data-[state=open]:bg-accent",
                )}
                aria-label={`${more} (${overflow.length})`}
                title={more}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    setOpen(true);
                  }
                }}
              >
                <ChevronDown aria-hidden="true" />
              </PopoverTrigger>
              <PopoverContent
                align="end"
                aria-label={more}
                collisionPadding={8}
                className="max-h-[var(--radix-popover-content-available-height)] w-64 min-w-0 max-w-[var(--radix-popover-content-available-width)] overflow-y-auto overscroll-contain"
                onKeyDown={(event) => moveFocus(event, "ArrowUp", "ArrowDown")}
                onCloseAutoFocus={() => {
                  setOpen(false);
                  const row = strip.current;
                  if (row && !row.querySelector("[aria-haspopup]"))
                    row
                      .querySelector<HTMLButtonElement>('[aria-current="page"]')
                      ?.focus();
                }}
              >
                {overflow.map((tab) => (
                  <div key={tab.href} className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="min-w-0 flex-1 justify-start text-sm font-medium"
                      data-admin-href={tab.href}
                      title={t(tab.label)}
                      onClick={() => {
                        setOpen(false);
                        onNavigate(tab.href);
                      }}
                    >
                      <span className="truncate">{t(tab.label)}</span>
                    </Button>
                    {closeButton(tab)}
                  </div>
                ))}
              </PopoverContent>
            </PopoverRoot>
          )}
        </div>
      </div>
    </div>
  );
}
