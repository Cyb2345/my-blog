// Shared by the popup and service worker, never injected into a page.
globalThis.blogImport = {
  admin(url) {
    const local = ["localhost", "127.0.0.1"].includes(url.hostname);
    return (
      (url.protocol === "https:" || (local && url.protocol === "http:")) &&
      /^\/admin\/(?:content\/)?posts\/?$/.test(url.pathname)
    );
  },
  yuque(url) {
    return (
      ["https://www.yuque.com", "https://yuque.com"].includes(url.origin) &&
      !url.username &&
      !url.password
    );
  },
  // Only reader URLs, never fragment/query data, share links or editor paths.
  path(url) {
    const path = url.pathname.replace(/\/$/, "");
    if (
      !this.yuque(url) ||
      !/^\/[\w.-]+\/[\w.-]+\/[\w.-]+$/.test(path) ||
      /^\/(?:dashboard|settings|login|api|docs|service|go|org|books)\//.test(
        path,
      ) ||
      /\/(?:edit|settings|collaborators|overview|toc|index|recycle|search)$/.test(
        path,
      )
    )
      return null;
    return path;
  },
};
