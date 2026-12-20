import type { NavigationItem } from "@/types/blog";

type NavLink = Pick<NavigationItem, "label" | "href" | "target">;
const defaults: NavLink[] = [
  { label: "首页", href: "/", target: "self" },
  { label: "文章", href: "/posts", target: "self" },
  { label: "知识库", href: "/docs", target: "self" },
  { label: "友链", href: "/links", target: "self" },
  { label: "留言", href: "/message", target: "self" },
  { label: "关于", href: "/about", target: "self" },
];

const archiveSections = ["/categories", "/tags", "/timeline", "/search"];

export function publicNavigation(
  items: NavigationItem[],
  openMessage: boolean,
) {
  const links = items.length
    ? items.filter((item) => item.is_visible)
    : defaults;
  const grouped = links.some((item) => item.href === "/posts");
  // The archive has its own navigation. Keep standalone links when an
  // administrator has intentionally omitted the archive from the header.
  return links.filter(
    ({ href }) =>
      (openMessage || href !== "/message") &&
      !(grouped && archiveSections.includes(href)),
  );
}

export function currentSection(pathname: string, links: NavLink[]) {
  if (
    links.some(({ href }) => href === "/posts") &&
    archiveSections.some(
      (path) => pathname === path || pathname.startsWith(path + "/"),
    )
  ) {
    return "/posts";
  }
  return links
    .filter(({ href }) => pathname === href || pathname.startsWith(href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}
