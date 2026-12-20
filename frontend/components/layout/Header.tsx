"use client";

import {
  ChevronDown,
  LayoutDashboard,
  UserRound,
  LogOut,
  Menu,
  Search,
  UserCircle,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MutableRefObject, useEffect, useRef, useState } from "react";

import { Button, LinkButton } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { API_BASE_URL, clearToken, getToken } from "@/lib/auth";
import { BrandMark } from "@/components/layout/BrandMark";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { currentSection, publicNavigation } from "@/lib/publicNavigation";
import { cn } from "@/lib/utils";
import type { Envelope, NavigationItem } from "@/types/blog";

type HeaderUser = {
  username: string;
  nickname: string;
  avatar?: string | null;
};

export function Header({
  siteName,
  logo,
  navigation,
  openMessage,
}: {
  siteName?: string;
  logo?: string;
  navigation: NavigationItem[];
  openMessage: boolean;
}) {
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [open, setOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const navItems = publicNavigation(navigation, openMessage);
  const active = currentSection(pathname, navItems);
  const split = navItems.length > 6 ? 5 : navItems.length;
  const extra = navItems.slice(split);
  const [user, setUser] = useState<HeaderUser | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const desktopMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
    setMoreOpen(false);
    setUserMenuOpen(false);
    if (pathname.startsWith("/admin")) return;
    const token = getToken();
    if (!token) {
      setUser(null);
      return;
    }
    fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: Envelope<HeaderUser> | null) => setUser(body?.data ?? null))
      .catch(() => setUser(null));
  }, [pathname]);

  useEffect(() => {
    if (!userMenuOpen) return;
    function handleClick(event: MouseEvent) {
      const target = event.target as Node;
      if (!desktopMenuRef.current?.contains(target)) {
        setUserMenuOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") setUserMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [userMenuOpen]);

  if (pathname.startsWith("/admin")) return null;

  function logout() {
    clearToken();
    setUser(null);
    setUserMenuOpen(false);
  }

  function renderAccountButton(ref: MutableRefObject<HTMLDivElement | null>) {
    return user ? (
      <div ref={ref} className="relative">
        <Button
          variant="ghost"
          onClick={() => setUserMenuOpen((value) => !value)}
          aria-label="打开用户菜单"
          aria-expanded={userMenuOpen}
        >
          <UserCircle aria-hidden="true" />
          <span className="hidden max-w-24 truncate sm:inline">
            {user.nickname || user.username}
          </span>
        </Button>
        {userMenuOpen && (
          <div className="theme-menu motion-surface min-w-36 text-foreground">
            <LinkButton
              href="/admin"
              variant="ghost"
              onClick={() => setUserMenuOpen(false)}
            >
              <LayoutDashboard aria-hidden="true" />
              进入后台
            </LinkButton>
            <Button variant="ghost" onClick={logout}>
              <LogOut aria-hidden="true" />
              退出登录
            </Button>
          </div>
        )}
      </div>
    ) : (
      <LinkButton
        href="/admin/login"
        variant="ghost"
        className="site-login"
        aria-label="登录"
      >
        <UserRound aria-hidden="true" />
        <span className="hidden sm:inline">登录</span>
      </LinkButton>
    );
  }

  function renderLink({ label, href, target }: (typeof navItems)[number]) {
    return (
      <Link
        key={href}
        href={href}
        target={target === "blank" ? "_blank" : undefined}
        rel={target === "blank" ? "noopener noreferrer" : undefined}
        aria-current={active === href ? "page" : undefined}
        className={cn(
          "site-nav-link",
          active === href && "site-nav-link--active",
        )}
        onClick={() => {
          setMoreOpen(false);
          setOpen(false);
        }}
      >
        {label}
      </Link>
    );
  }

  return (
    <header className={cn("site-header", isHome && "site-header--hero")}>
      <div className="site-shell site-header-grid">
        <Link href="/" className="site-brand" aria-label={siteName || "首页"}>
          <BrandMark logo={logo} />
          <span className="truncate">{siteName || "技术札记"}</span>
        </Link>
        <nav
          aria-label="主导航"
          className="site-desktop-nav items-center justify-center gap-1"
        >
          {navItems.slice(0, split).map(renderLink)}
          {extra.length > 0 && (
            <PopoverRoot open={moreOpen} onOpenChange={setMoreOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "site-nav-link inline-flex items-center gap-1",
                    extra.some((item) => item.href === active) &&
                      "site-nav-link--active",
                  )}
                >
                  更多 <ChevronDown size={14} aria-hidden="true" />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                aria-label="更多导航"
                className="site-extra-links"
              >
                {extra.map(renderLink)}
              </PopoverContent>
            </PopoverRoot>
          )}
        </nav>
        <div className="site-header-actions flex items-center justify-end gap-1">
          <LinkButton
            href="/search"
            variant="ghost"
            size="icon"
            aria-label="搜索"
          >
            <Search aria-hidden="true" />
          </LinkButton>
          <ThemeToggle compact />
          {renderAccountButton(desktopMenuRef)}
          <IconButton
            variant="ghost"
            className="site-menu-toggle"
            label={open ? "关闭导航" : "打开导航"}
            aria-expanded={open}
            aria-controls="site-mobile-navigation"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </IconButton>
        </div>
      </div>
      <div
        id="site-mobile-navigation"
        className={cn(
          "mobile-menu-shell site-mobile-navigation",
          open && "mobile-menu-shell--open",
        )}
        inert={!open}
      >
        <nav
          aria-label="移动导航"
          className="border-t border-border bg-card py-3"
        >
          <div className="site-shell grid grid-cols-2 gap-2">
            {navItems.map(renderLink)}
          </div>
        </nav>
      </div>
    </header>
  );
}
