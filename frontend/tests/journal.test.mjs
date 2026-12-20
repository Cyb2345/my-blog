import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import ts from "typescript";

async function loadLibrary(name) {
  const file = new URL(`../lib/${name}.ts`, import.meta.url);
  const source = fs.readFileSync(file, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  return import(
    "data:text/javascript;base64," + Buffer.from(outputText).toString("base64")
  );
}

const { brandIcon, heroCopy, journalScenes, resolveBrandIcon } =
  await loadLibrary("journal");
const { offlinePosts, fallbackCategories, fallbackTags } =
  await loadLibrary("fallback");

test("custom hero text wins and the old starter title follows the site name", () => {
  const config = Object.freeze({
    site_name: "我的博客",
    hero_title: "把运维现场、DevOps 实践和 Python 学习写成自己的知识库",
    hero_description: "自定义介绍",
  });
  assert.deepEqual(heroCopy(config), {
    hero_title: "我的博客",
    hero_description: "自定义介绍",
  });
  assert.equal(
    heroCopy({ ...config, hero_title: "我的标题" }).hero_title,
    "我的标题",
  );
});

test("only missing and legacy icons use the bundled terminal cat", () => {
  const legacy =
    "https://img.ccby.us/images/general/2026/06/logo1_6b69ab355d.webp";
  assert.equal(resolveBrandIcon(), brandIcon);
  assert.equal(resolveBrandIcon(""), brandIcon);
  assert.equal(resolveBrandIcon(legacy), brandIcon);
  for (const custom of ["/uploads/logo.svg", "https://example.org/brand.png"]) {
    assert.equal(resolveBrandIcon(custom), custom);
  }
  assert.ok(fs.existsSync(new URL("../public" + brandIcon, import.meta.url)));
});

test("the built-in scenes resolve to local WebP images", () => {
  assert.ok(journalScenes.length > 1);
  for (const path of journalScenes) {
    const file = new URL("../public" + path, import.meta.url);
    assert.equal(fs.readFileSync(file).toString("ascii", 8, 12), "WEBP");
  }
});

test("offline filters match category and tag counts, and searches ignore case", () => {
  for (const category of fallbackCategories) {
    assert.equal(
      offlinePosts({ category: category.slug }).total,
      category.post_count,
    );
  }
  for (const tag of fallbackTags) {
    assert.equal(offlinePosts({ tag: tag.slug }).total, tag.post_count);
  }
  assert.equal(offlinePosts({ keyword: "  FaStAPi " }).total, 1);
  assert.equal(
    offlinePosts({ keyword: "FastAPI", category: "linux" }).total,
    0,
  );
  assert.ok(
    offlinePosts({}).items.every((post) => post.status === "published"),
  );
});

const { publicNavigation, currentSection } =
  await loadLibrary("publicNavigation");
test("archive routes share one navigation item and keep direct URLs", () => {
  const items = [
    "/",
    "/posts",
    "/categories",
    "/tags",
    "/timeline",
    "/docs",
    "/message",
    "/about",
  ].map((href) => ({ href, is_visible: true }));
  const links = publicNavigation(items, false);
  assert.deepEqual(
    links.map(({ href }) => href),
    ["/", "/posts", "/docs", "/about"],
  );
  for (const path of [
    "/categories",
    "/tags/docker",
    "/timeline",
    "/search",
    "/posts/example",
  ]) {
    assert.equal(currentSection(path, links), "/posts");
  }
  assert.equal(currentSection("/docs/example", links), "/docs");
  assert.equal(currentSection("/tags-extra", links), undefined);
});

test("custom navigation preserves a standalone topic link and its target", () => {
  const tag = {
    href: "/tags",
    is_visible: true,
    target: "blank",
    label: "专题",
  };
  const links = publicNavigation(
    [{ href: "/posts", is_visible: false }, tag],
    true,
  );
  assert.deepEqual(links, [tag]);
  assert.equal(currentSection("/tags/docker", links), "/tags");
});
