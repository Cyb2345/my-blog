import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

import { JSDOM } from "jsdom";
import { fromMarkdown } from "mdast-util-from-markdown";
import { act, createElement as h, useState } from "react";
import ts from "typescript";

const { window } = new JSDOM("<div id='root'></div>", {
  url: "https://example.test/",
  pretendToBeVisual: true,
});
for (const key of [
  "window",
  "document",
  "Node",
  "NodeFilter",
  "Element",
  "HTMLElement",
  "HTMLButtonElement",
  "HTMLInputElement",
  "CustomEvent",
  "MutationObserver",
  "getComputedStyle",
  "requestAnimationFrame",
  "cancelAnimationFrame",
])
  globalThis[key] = window[key];
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
const require = createRequire(import.meta.url);
const { createRoot } = require("react-dom/client");

// Load the real TS modules with project aliases, replacing network I/O only.
const auth = {};
const modules = new Map([
  ["mdast-util-from-markdown", { fromMarkdown }],
  ["@/lib/auth", auth],
]);
function load(name) {
  if (modules.has(name)) return modules.get(name);
  if (!name.startsWith("@/")) return require(name);
  const path = new URL("../" + name.slice(2), import.meta.url);
  const file = [".ts", ".tsx"]
    .map((ext) => new URL(path.href + ext))
    .find((f) => fs.existsSync(f));
  const source = fs.readFileSync(file, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  });
  const exports = {};
  modules.set(name, exports);
  vm.compileFunction(outputText, ["exports", "require"])(exports, load);
  return exports;
}

const { clipboardMarkdown, transferImages } = load("@/lib/article-images");
const cdn = "https://cdn.nlark.com/yuque/0/2026/png/123/image.png?key=1&x=2";

test("rich text retains lazy and table images, not script nodes", () => {
  const result = clipboardMarkdown(
    "no image in plain text",
    `<p>前</p><p><img src="blob:temp" alt="图" data-src="${cdn}"></p><script>alert(1)</script><table><tr><th>表</th></tr><tr><td><img src="${cdn}"></td></tr></table>`,
  );
  assert.ok(result.includes(`前\n\n![图](${cdn})`));
  assert.ok(result.includes(`| 表 |\n| --- |\n| ![图片](${cdn}) |`));
  assert.ok(!result.includes("alert"));
});

test("transfer is deduplicated, preserves source and skips code, links and non-Yuque hosts", async () => {
  const markdown = `![a](${cdn}#width=10 "图")\n![b][id]\n\n[id]: <${cdn}>\n\n`;
  const other =
    `[link](${cdn}) ![ext](https://example.org/image.png)\n` +
    "`![](" +
    cdn +
    ")`\n```\n![](" +
    cdn +
    ")\n```";
  const source = clipboardMarkdown(
    markdown + other,
    "<p><img src='invalid'></p>",
  );
  const calls = [];
  const result = await transferImages(source, async (url) => {
    calls.push(url);
    return "/uploads/1.webp";
  });
  assert.deepEqual(calls, [cdn]);
  assert.equal(
    result.content,
    '![a](/uploads/1.webp "图")\n![b][id]\n\n[id]: </uploads/1.webp>\n\n' +
      other,
  );
});

test("a failed transfer keeps the original URL, including its fragment", async () => {
  const source = `![](${cdn}#width=10) ![](${cdn}2)`;
  const result = await transferImages(source, async (url) => {
    if (url === cdn) throw Error();
    return "/ok.png";
  });
  assert.equal(result.failed, 1);
  assert.equal(result.content, `![](${cdn}#width=10) ![](/ok.png)`);
});

function render(t, element) {
  const root = createRoot(document.querySelector("#root"));
  t.after(() => act(() => root.unmount()));
  act(() => root.render(element));
}

test("pasting a screenshot replaces only the selected text and uses article storage", async (t) => {
  const { useArticleImages } = load("@/components/admin/useArticleImages");
  function Editor() {
    const [value, setValue] = useState("a选区b");
    const images = useArticleImages(value, setValue);
    return h("textarea", {
      ref: images.textareaRef,
      value,
      onPaste: images.onPaste,
      readOnly: images.busy,
      onChange: (e) => setValue(e.target.value),
    });
  }
  render(t, h(Editor));
  const input = document.querySelector("textarea");
  input.setSelectionRange(1, 3);
  let resolveUpload;
  auth.adminUpload = (path, data) => {
    assert.equal(path, "/admin/uploads/image");
    assert.equal(data.get("usage_type"), "article_image");
    return new Promise((resolve) => {
      resolveUpload = resolve;
    });
  };
  function paste(text, files = []) {
    const event = new window.Event("paste", {
      bubbles: true,
      cancelable: true,
    });
    event.clipboardData = {
      files,
      items: [],
      getData: (type) => (type === "text/plain" ? text : ""),
    };
    input.dispatchEvent(event);
    return event.defaultPrevented;
  }
  assert.equal(paste("普通文本"), false);
  act(() =>
    assert.ok(
      paste("", [new File(["png"], "shot.png", { type: "image/png" })]),
    ),
  );
  assert.ok(input.readOnly);
  await act(async () =>
    resolveUpload({ url: "/uploads/a.webp", original_name: "shot.png" }),
  );
  assert.equal(input.value, "a![shot](/uploads/a.webp)b");
  assert.ok(!input.readOnly);
  input.setSelectionRange(0, 1);
  auth.adminRequest = async (path, options) => {
    assert.equal(path, "/admin/uploads/yuque");
    assert.equal(JSON.parse(options.body).url, cdn);
    return { url: "/uploads/b.webp" };
  };
  await act(async () => assert.ok(paste(`![test](${cdn})`)));
  assert.equal(
    input.value,
    "![test](/uploads/b.webp)![shot](/uploads/a.webp)b",
  );
});

test("closing overflow tabs keeps the real popover open until outside click", async (t) => {
  const { AdminLayoutProvider } = load("@/components/admin/AdminLayoutContext");
  const { AdminTabs } = load("@/components/admin/AdminTabs");
  const rect = HTMLElement.prototype.getBoundingClientRect;
  HTMLElement.prototype.getBoundingClientRect = function () {
    const width = this.classList.contains("workspace-tabs-measure") ? 260 : 100;
    return { ...rect.call(this), width };
  };
  t.after(() => {
    HTMLElement.prototype.getBoundingClientRect = rect;
  });
  function Shell() {
    const [tabs, setTabs] = useState(
      Array.from({ length: 6 }, (_, i) => ({
        href: "/" + i,
        label: "tab" + i,
        pinned: i === 0,
      })),
    );
    return h(AdminTabs, {
      tabs,
      activeHref: "/0",
      onNavigate: () => assert.fail("unexpected navigation"),
      onClose: (href) => setTabs(tabs.filter((tab) => tab.href !== href)),
    });
  }
  render(t, h(AdminLayoutProvider, {}, h(Shell)));
  await act(async () => document.querySelector("[aria-haspopup]").click());
  const popover = () => document.querySelector("[role=dialog]");
  assert.ok(popover());
  for (const i of [1, 2]) {
    await act(async () =>
      popover()
        .querySelector('[aria-label="关闭 tab' + i + '"]')
        .click(),
    );
    assert.ok(popover());
    assert.equal(popover().querySelectorAll("[data-admin-href]").length, 5 - i);
  }
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 5));
    for (const kind of [
      "pointerdown",
      "mousedown",
      "pointerup",
      "mouseup",
      "click",
    ])
      document.body.dispatchEvent(
        new window.MouseEvent(kind, { bubbles: true }),
      );
  });
  assert.ok(!popover());
});

test("Yuque list, preview and draft creation are three separate explicit steps", async (t) => {
  modules.set("@/components/blog/MarkdownView", {
    MarkdownView: ({ content }) => h("p", {}, content),
  });
  const { YuqueImport } = load("@/components/admin/YuqueImport");
  const calls = [];
  let draft, notice;
  auth.adminRequest = async (path, options) => {
    calls.push(path);
    if (path === "/admin/yuque/docs?offset=0")
      return {
        namespace: "team/book",
        items: [{ id: 27, title: "测试标题", imported: false }],
        has_more: false,
      };
    if (path === "/admin/yuque/docs/27")
      return { content: "正文\n![](" + cdn + ")", html: false };
    if (path === "/admin/uploads/yuque") return { url: "/uploads/27.webp" };
    if (path === "/admin/posts" && options.method === "POST") {
      draft = JSON.parse(options.body);
      return {};
    }
    throw Error(path);
  };
  const click = async (text) =>
    act(async () =>
      Array.from(document.querySelectorAll("button"))
        .find((button) => button.textContent === text)
        .click(),
    );
  render(
    t,
    h(YuqueImport, {
      onImported: (message) => {
        notice = message;
      },
    }),
  );
  await click("语雀导入");
  assert.deepEqual(calls, []);
  assert.ok(
    document.querySelector('a[download][href="/downloads/yuque-import.zip"]'),
  );
  await act(async () => {
    document
      .querySelectorAll('[role="tab"]')[1]
      .dispatchEvent(
        new window.MouseEvent("mousedown", { bubbles: true, button: 0 }),
      );
  });
  assert.deepEqual(calls, ["/admin/yuque/docs?offset=0"]);
  await click("测试标题");
  assert.deepEqual(calls, [
    "/admin/yuque/docs?offset=0",
    "/admin/yuque/docs/27",
  ]);
  assert.ok(document.body.textContent.includes("正文"));
  await click("导入为草稿");
  assert.deepEqual(calls.slice(2), ["/admin/uploads/yuque", "/admin/posts"]);
  assert.deepEqual(draft, {
    title: "测试标题",
    content: "正文\n![](/uploads/27.webp)",
    status: "draft",
    slug: "yuque-27",
  });
  assert.match(notice, /已导入草稿/);
});

test("browser mode keeps titles local, requires preview and confirmation, checks for duplicates", async (t) => {
  modules.set("@/components/blog/MarkdownView", {
    MarkdownView: ({ content }) => h("p", {}, content),
  });
  const { YuqueImport } = load("@/components/admin/YuqueImport");
  const calls = [];
  const key = "yuque-web-" + "a".repeat(64);
  const original = window.postMessage;
  const items = [{ title: "目录标题", key }];
  let saved;
  window.postMessage = (data, origin) => {
    if (data.channel !== "console-garden:yuque:1") return;
    assert.equal(origin, window.location.origin);
    calls.push(data.action);
    if (data.action === "preview") assert.equal(data.key, key);
    const reply = (sourceOrigin, result) =>
      window.dispatchEvent(
        new window.MessageEvent("message", {
          source: window,
          origin: sourceOrigin,
          data: {
            channel: data.channel,
            type: "response",
            id: data.id,
            result,
          },
        }),
      );
    reply("https://wrong.test", { error: "wrong origin" });
    reply(
      origin,
      data.action === "preview"
        ? { html: `<h2>正文</h2><img alt="截图" src="${cdn}">` }
        : { items },
    );
  };
  t.after(() => {
    window.postMessage = original;
  });
  auth.adminRequest = async (path, options) => {
    calls.push(path);
    const payload = JSON.parse(options.body);
    if (path === "/admin/yuque/browser/status") {
      assert.deepEqual(payload, { slugs: [key] });
      return saved ? [key] : [];
    }
    if (path === "/admin/uploads/yuque") {
      assert.equal(payload.url, cdn);
      return { url: "/uploads/saved.webp" };
    }
    assert.equal(path, "/admin/posts");
    saved = payload;
  };
  render(t, h(YuqueImport, { onImported: () => {} }));
  const click = (text) =>
    act(async () => {
      Array.from(document.querySelectorAll("button"))
        .find((b) => b.textContent === text)
        .click();
    });
  await click("语雀导入");
  assert.deepEqual(calls, ["list", "/admin/yuque/browser/status"]);
  assert.ok(!document.body.textContent.includes("正文"));
  await click("目录标题");
  assert.equal(calls.at(-1), "preview");
  assert.ok(document.body.textContent.includes("## 正文"));
  assert.equal(saved, undefined);
  await click("导入为草稿");
  assert.deepEqual(calls.slice(-2), ["/admin/uploads/yuque", "/admin/posts"]);
  assert.deepEqual(saved, {
    slug: key,
    title: "目录标题",
    content: "## 正文\n\n![截图](/uploads/saved.webp)",
    status: "draft",
  });
  await click("语雀导入");
  await click("目录标题已导入");
  assert.ok(
    Array.from(document.querySelectorAll("button")).some(
      (b) => b.textContent === "已导入" && b.disabled,
    ),
  );
});
