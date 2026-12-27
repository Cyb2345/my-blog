const { blogImport } = globalThis;
const statusText = document.querySelector("#status");
const site = document.querySelector("#site");
const actions = document.querySelector("#actions");

function action(label, run) {
  const button = document.createElement("button");
  button.textContent = label;
  button.onclick = async () => {
    for (const item of actions.children) item.disabled = true;
    try {
      await run();
    } catch (error) {
      statusText.textContent = error.message || "操作失败，请刷新后重试";
    } finally {
      for (const item of actions.children) item.disabled = false;
    }
  };
  actions.append(button);
}

async function start() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const { target } = await chrome.storage.session.get("target");
  const url = new URL(tab.url || "about:blank");
  if (blogImport.admin(url)) {
    site.textContent = url.origin;
    statusText.textContent =
      "仅在这是你的博客时连接。此标签页将接收你选择的语雀标题和预览。";
    action("连接此后台", async () => {
      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["bridge.js"],
      });
      if (injection.result !== url.origin || !injection.documentId)
        throw new Error("请在博客的文章管理页重试");
      const next = {
        tabId: tab.id,
        documentId: injection.documentId,
        origin: url.origin,
      };
      await chrome.storage.session.set({
        target: next,
        ...(target?.origin === url.origin ? {} : { items: [] }),
      });
      await chrome.tabs.sendMessage(tab.id, "titles-changed", {
        documentId: next.documentId,
      });
      statusText.textContent =
        "已连接。保持此页打开，在语雀阅读页点击扩展同步标题。";
      actions.replaceChildren();
    });
    return;
  }
  if (target) site.textContent = "目标后台：" + target.origin;
  if (!target || !blogImport.yuque(url)) {
    statusText.textContent = target
      ? "请打开语雀知识库中的文档阅读页，再点击扩展。"
      : "请先打开博客后台的「文章管理」，点击扩展连接此后台。";
    return;
  }
  statusText.textContent =
    "同步当前文档，或同时添加目录中已加载的文章。相同链接只保留一条。";
  async function sync(directory) {
    const response = await chrome.runtime.sendMessage({
      action: "sync",
      tabId: tab.id,
      origin: target.origin,
      directory,
    });
    if (response.error) throw new Error(response.error);
    statusText.textContent =
      "已同步 " + response.count + " 个标题。返回博客后台，点击标题预览。";
  }
  if (blogImport.path(url)) action("同步当前标题", () => sync(false));
  action("同步目录标题", () => sync(true));
}

start().catch(() => {
  statusText.textContent = "请在后台文章管理或语雀阅读页打开扩展。";
});
