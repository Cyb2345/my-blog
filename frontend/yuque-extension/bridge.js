// Runs in Chrome's isolated world in the single document selected in the popup.
(() => {
  const channel = "console-garden:yuque:1";
  const isAdmin = () =>
    /^\/admin\/(?:content\/)?posts\/?$/.test(location.pathname) &&
    document.querySelector("[data-yuque-import]");
  if (window !== window.top || !isAdmin()) return null;
  if (globalThis.yuqueBridge) return location.origin;
  globalThis.yuqueBridge = true;

  chrome.runtime.onMessage.addListener((message, _sender, respond) => {
    if (message === "ping") return respond(true);
    if (message !== "titles-changed") return;
    if (isAdmin())
      window.postMessage({ channel, type: "changed" }, location.origin);
    respond(true);
  });
  window.addEventListener("message", async ({ origin, source, data }) => {
    if (
      origin !== location.origin ||
      source !== window ||
      data?.channel !== channel ||
      data.type !== "request" ||
      typeof data.id !== "string" ||
      !["list", "clear", "disconnect", "preview"].includes(data.action) ||
      !isAdmin() ||
      !document.querySelector("[data-yuque-browser]")
    )
      return;
    if (data.action !== "list" && !navigator.userActivation.isActive) return;
    let result;
    try {
      result = await chrome.runtime.sendMessage({
        action: data.action,
        key: data.key,
      });
    } catch {
      result = { error: "请重新点击扩展连接此后台" };
    }
    if (isAdmin() && document.querySelector("[data-yuque-browser]"))
      window.postMessage(
        { channel, type: "response", id: data.id, result },
        origin,
      );
  });
  return location.origin;
})();
