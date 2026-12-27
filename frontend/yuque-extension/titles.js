// No article body is inspected when building the queue.
globalThis.readYuqueTitles = function (includeDirectory) {
  const heading = document.querySelector(
    "#article-title, .article-title, [data-testid='doc-title'], h1[class*='title' i]",
  );
  const title =
    heading?.innerText?.trim() ||
    document.title.replace(/\s+[·\-|]\s+语雀.*$/, "");
  const links = [];
  if (!includeDirectory) return { url: location.href, title, links };
  const scope =
    "aside, nav, [role=tree], [class*='catalog' i], [class*='book-toc' i], [class*='booktoc' i], [class*='sidebar' i], [class*='directory' i], [class*='doc-list' i], [class*='book-tree' i], [class*='booktree' i], .book-index";
  const reader = location.pathname.split("/").filter(Boolean).length > 2;
  const directory = document.querySelectorAll("a[href]");
  for (const a of directory) {
    if (reader && !a.closest(scope)) continue;
    if (a.closest("#article-content, article, [hidden]")) continue;
    const label = a.getAttribute("title") || a.innerText || a.textContent;
    if (label?.trim())
      links.push({ url: a.href, title: label.trim().slice(0, 160) });
    if (links.length === 2000) break;
  }
  return { url: location.href, title, links };
};
