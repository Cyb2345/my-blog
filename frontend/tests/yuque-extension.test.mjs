import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { JSDOM } from "jsdom";

function source(name) {
  return fs.readFileSync(
    new URL("../yuque-extension/" + name, import.meta.url),
    "utf8",
  );
}

const site = "https://www.yuque.com";
const reader = site + "/team/book/doc";
const admin = {
  tab: { id: 12 },
  origin: "https://blog.test",
  frameId: 0,
  documentId: "browser-doc",
  url: "https://blog.test/admin/content/posts",
};

test("extension only reads the chosen book's titles, then one selected article from the paired tab", async () => {
  const { window } = new JSDOM(
    `<title>测试文档 · 语雀</title>
    <aside>
      <a href="/team/book/doc2?q=1#foo">第二篇</a>
      <a href="/team/book/doc2">第二篇</a>
      <a href="/team/book/doc3/edit">编辑</a>
      <a href="/team/book/settings">设置</a>
      <a href="/team/other/doc">其他知识库</a>
      <a href="https://www.yuque.com.example.org/team/book/doc">站外</a>
    </aside>
    <article id="article-content">
      <ne-h2>标题一</ne-h2><ne-p>正文</ne-p>
      <div class="ne-codeblock"><div class="cm-line">code1</div><div class="cm-line">code2</div></div>
      <img src="blob:test" data-src="https://cdn.nlark.com/yuque/example.png">
      <input value="private"><button>工具栏</button><div hidden>隐藏文本</div>
      <script>bad()</script><a href="javascript:bad()">测试</a>
      <a href="/team/book/doc4">正文中的引用</a>
    </article>`,
    { url: reader + "?secret=ignored#anchor", runScripts: "outside-only" },
  );
  let reads = 0;
  let state = {
    target: {
      tabId: admin.tab.id,
      origin: admin.origin,
      documentId: admin.documentId,
    },
  };
  let listener;
  const popup = { url: "chrome-extension://test/popup.html" };
  const chrome = {
    tabs: {
      onRemoved: { addListener() {} },
      get: async (id) => ({
        id,
        url: window.location.href,
        active: true,
        status: "complete",
      }),
      sendMessage: async () => true,
      create: async () =>
        assert.fail("do not open a new tab for the current document"),
      remove: async () => assert.fail("do not close reader tab"),
    },
    storage: {
      session: {
        get: async () => state,
        set: async (v) => Object.assign(state, v),
        clear: async () => {
          state = {};
        },
      },
    },
    scripting: {
      executeScript: async ({ files, func, args }) => {
        if (func)
          return [
            { result: window.eval("(" + func.toString() + ")")(...args) },
          ];
        assert.equal(files[0], "reader.js");
        reads++;
        return [{ result: window.eval(source(files[0])) }];
      },
    },
    runtime: {
      getURL: (name) => "chrome-extension://test/" + name,
      onMessage: {
        addListener: (fn) => {
          listener = fn;
        },
      },
    },
  };
  const ctx = vm.createContext({
    chrome,
    URL,
    TextEncoder,
    crypto,
    importScripts: (...paths) =>
      paths.forEach((path) => vm.runInContext(source(path), ctx)),
  });
  vm.runInContext(source("worker.js"), ctx);
  const send = (sender, action, props = {}) =>
    new Promise((resolve) => listener({ action, ...props }, sender, resolve));
  const input = { origin: admin.origin, tabId: 34, directory: false };
  assert.equal((await send(popup, "sync", input)).count, 1);
  assert.equal(
    (await send(popup, "sync", { ...input, directory: true })).count,
    2,
  );
  const { items } = await send(admin, "list");
  assert.equal(items.length, 2);
  assert.equal(items[0].title, "测试文档");
  assert.equal(items[1].title, "第二篇");
  assert.match(items[0].key, /^yuque-web-[0-9a-f]{64}$/);
  assert.doesNotMatch(JSON.stringify(items), /team|book|正文|secret/);
  assert.doesNotMatch(JSON.stringify(state), /secret|anchor|正文/);
  for (const wrong of [
    { frameId: 1 },
    { tab: { id: 3 } },
    { documentId: "other" },
    { origin: site },
    { url: "https://blog.test/admin/site" },
  ]) {
    assert.ok((await send({ ...admin, ...wrong }, "list")).error);
    assert.ok(
      (await send({ ...admin, ...wrong }, "preview", { key: items[0].key }))
        .error,
    );
  }
  assert.ok(
    (await send(admin, "preview", { key: "https://invalid.test/" })).error,
  );
  assert.equal(reads, 0);
  const { html } = await send(admin, "preview", { key: items[0].key });
  assert.equal(reads, 1);
  assert.match(html, /<h2>标题一<\/h2><p>正文<\/p>/);
  assert.match(html, /code1\ncode2/);
  assert.match(html, /https:\/\/cdn.nlark.com\/yuque\/example.png/);
  assert.doesNotMatch(
    html,
    /private|工具栏|隐藏文本|bad\(\)|script|javascript/,
  );
  assert.doesNotMatch(JSON.stringify(state), /正文/);
  await send(admin, "disconnect");
  assert.ok((await send(admin, "list")).error);
  window.close();
});
