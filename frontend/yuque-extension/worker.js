importScripts("common.js", "titles.js");
const { blogImport } = globalThis;
const reconnect = "请在博客文章管理页点击扩展，重新连接此后台。";

async function slugFor(path) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(path),
  );
  return (
    "yuque-web-" +
    Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join("")
  );
}

async function sync(message, target, items) {
  if (!target || message.origin !== target.origin) throw new Error(reconnect);
  const tab = await chrome.tabs.get(message.tabId);
  if (!tab.active || !blogImport.yuque(new URL(tab.url)))
    throw new Error("请打开语雀阅读页");
  const [{ result: page }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: globalThis.readYuqueTitles,
    args: [message.directory],
  });
  const source = new URL(page.url);
  const path = blogImport.path(source);
  if (
    !blogImport.yuque(source) ||
    (!path && !/^\/[\w.-]+\/[\w.-]+\/?$/.test(source.pathname))
  )
    throw new Error("请打开文档阅读页或知识库首页。");
  const prefix = source.pathname.split("/").slice(0, 3).join("/") + "/";
  const queue = new Map(items.map((item) => [item.path, item]));
  const added = new Set();
  const candidates = message.directory ? [...page.links, page] : [page];
  for (const candidate of candidates) {
    let url;
    try {
      url = new URL(candidate.url);
    } catch {
      continue;
    }
    const key = blogImport.path(url);
    const title = candidate.title?.trim().slice(0, 160);
    if (
      !title ||
      !key ||
      !key.startsWith(prefix) ||
      url.origin !== source.origin
    )
      continue;
    const existing = queue.get(key);
    if (!existing && queue.size >= 500)
      throw new Error("待导入列表最多 500 篇，请先清空列表或单篇同步。");
    queue.set(key, {
      path: key,
      title,
      origin: source.origin,
      tabId: tab.id,
      key: existing?.key || (await slugFor(key)),
    });
    added.add(key);
  }
  if (!added.size)
    throw new Error("未找到标题，请展开目录，或打开文章后单篇同步。");
  await chrome.tabs
    .sendMessage(target.tabId, "ping", { documentId: target.documentId })
    .catch(() => {
      throw new Error(reconnect);
    });
  const latest = await chrome.storage.session.get("target");
  if (latest.target?.documentId !== target.documentId)
    throw new Error(reconnect);
  await chrome.storage.session.set({ items: [...queue.values()] });
  await chrome.tabs
    .sendMessage(target.tabId, "titles-changed", {
      documentId: target.documentId,
    })
    .catch(() => {});
  return { count: added.size };
}

function matches(href, item) {
  if (!href) return false;
  const url = new URL(href);
  return blogImport.path(url) === item.path && url.origin === item.origin;
}

// An explicitly selected catalogue entry may not be the active reader page.
// Only the tab created here can be closed; never close a user's original tab.
async function preview(item) {
  const source = await chrome.tabs.get(item.tabId).catch(() => null);
  const existing = matches(source?.url, item);
  const tab = existing
    ? source
    : await chrome.tabs.create({ url: item.origin + item.path, active: false });
  try {
    for (let attempt = 0; attempt < 24; attempt++) {
      const current = await chrome.tabs.get(tab.id);
      if (
        current.status === "complete" &&
        !current.pendingUrl &&
        current.url !== "about:blank"
      ) {
        if (!matches(current.url, item)) break;
        const [{ result: article }] = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["reader.js"],
        });
        if (article?.error) throw new Error(article.error);
        if (article?.html && matches(article.url, item))
          return { html: article.html };
      }
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    throw new Error(
      "未读到正文。请在语雀登录、打开这篇文档的阅读页，再同步当前标题。",
    );
  } finally {
    if (!existing) {
      const owned = await chrome.tabs.get(tab.id).catch(() => null);
      if (
        owned &&
        !owned.active &&
        !owned.pendingUrl &&
        matches(owned.url, item)
      )
        await chrome.tabs.remove(tab.id).catch(() => {});
    }
  }
}

async function handle(message, sender) {
  const { target, items = [] } = await chrome.storage.session.get([
    "target",
    "items",
  ]);
  if (
    sender.url === chrome.runtime.getURL("popup.html") &&
    message.action === "sync"
  )
    return sync(message, target, items);
  if (
    !target ||
    sender.tab?.id !== target.tabId ||
    sender.frameId !== 0 ||
    sender.documentId !== target.documentId ||
    sender.origin !== target.origin ||
    !blogImport.admin(new URL(sender.url))
  )
    throw new Error(reconnect);
  switch (message.action) {
    case "disconnect":
      await chrome.storage.session.clear();
      return { items: [] };
    case "clear":
      await chrome.storage.session.remove("items");
      return { items: [] };
    case "list":
      return { items: items.map(({ title, key }) => ({ title, key })) };
    case "preview": {
      const item = items.find((item) => item.key === message.key);
      if (!item) throw new Error("标题已失效，请重新同步。");
      return preview(item);
    }
    default:
      throw new Error("未知的同步操作");
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  handle(message, sender).then(respond, (err) =>
    respond({ error: err.message || reconnect }),
  );
  return true;
});
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const { target } = await chrome.storage.session.get("target");
  if (target?.tabId === tabId) await chrome.storage.session.clear();
});
