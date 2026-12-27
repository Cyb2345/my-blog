const channel = "console-garden:yuque:1";
type Action = "list" | "clear" | "disconnect" | "preview";
type Result = {
  items?: { title: string; key: string }[];
  html?: string;
  error?: string;
};

function fromBridge(event: MessageEvent) {
  return (
    event.source === window &&
    event.origin === window.location.origin &&
    event.data?.channel === channel
  );
}

export function watchTitles(refresh: () => void) {
  function listener(event: MessageEvent) {
    if (fromBridge(event) && event.data.type === "changed") refresh();
  }
  window.addEventListener("message", listener);
  return () => window.removeEventListener("message", listener);
}

export function browserRequest(
  action: Action,
  signal: AbortSignal,
  key?: string,
) {
  return new Promise<Result>((resolve, reject) => {
    if (!crypto.randomUUID) {
      reject(new Error("请使用 HTTPS 打开博客后台，再连接扩展。"));
      return;
    }
    const id = crypto.randomUUID();
    const origin = window.location.origin;
    const timeout = window.setTimeout(
      () => {
        cleanup();
        reject(
          new Error(
            action === "preview"
              ? "预览超时，请打开语雀原文后再试。"
              : "尚未连接扩展",
          ),
        );
      },
      action === "preview" ? 18000 : 1600,
    );

    function cleanup() {
      window.clearTimeout(timeout);
      window.removeEventListener("message", listener);
      signal.removeEventListener("abort", abort);
    }
    function abort() {
      cleanup();
      reject(signal.reason);
    }
    function listener(event: MessageEvent) {
      if (
        !fromBridge(event) ||
        event.data.type !== "response" ||
        event.data.id !== id
      )
        return;
      cleanup();
      const result: Result = event.data.result;
      if (!result || result.error)
        reject(new Error(result?.error || "请重新连接扩展"));
      else resolve(result);
    }
    if (signal.aborted) return abort();
    signal.addEventListener("abort", abort, { once: true });
    window.addEventListener("message", listener);
    window.postMessage({ channel, type: "request", id, action, key }, origin);
  });
}
