import { fromMarkdown } from "mdast-util-from-markdown";
import type { Nodes } from "mdast";

const yuqueImage =
  /^https:\/\/(?:cdn2?\.nlark\.com|cdn\.yuque\.com|yuque\.oss-cn-hangzhou\.aliyuncs\.com)\//i;
const dataImage = /^data:image\/(?:png|jpe?g|webp);base64,/i;

function destination(url: string) {
  return url.replace(/[\s()<>]/g, (ch) =>
    encodeURIComponent(ch).replace("(", "%28").replace(")", "%29"),
  );
}

export function imageMarkdown(alt: string, url: string) {
  return `![${alt.replace(/[\r\n]+/g, " ").replace(/[\\[\]]/g, "\\$&")}](${destination(url)})`;
}

function htmlToMarkdown(html: string) {
  // Parse inertly: pasted HTML never mounts, runs scripts or initiates downloads.
  const template = document.createElement("template");
  template.innerHTML = html;
  function render(node: ChildNode): string {
    if (node.nodeType === 3) return node.textContent ?? "";
    if (node.nodeType !== 1) return "";
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (["script", "style", "noscript", "iframe", "object"].includes(tag))
      return "";
    if (tag === "img") {
      const attrs = ["data-src", "data-original", "data-lazy-src", "src"].map(
        (k) => el.getAttribute(k)?.trim() || "",
      );
      const url =
        attrs.find((value) => yuqueImage.test(value)) || attrs.find(Boolean);
      const alt = el.getAttribute("alt") || "图片";
      if (!url || !/^(?:https?:\/\/|\/|data:image\/)/i.test(url))
        return `[${alt}：请重新粘贴图片]`;
      return imageMarkdown(alt, url.startsWith("//") ? "https:" + url : url);
    }
    if (tag === "pre")
      return "\n```\n" + (el.textContent ?? "").trimEnd() + "\n```\n\n";
    if (tag === "br") return "\n";
    if (tag === "hr") return "\n---\n\n";
    if (tag === "table") {
      const rows = Array.from((el as HTMLTableElement).rows, (row) =>
        Array.from(row.cells, (cell) =>
          render(cell).trim().replace(/\|/g, "\\|").replace(/\n+/g, " "),
        ),
      );
      if (!rows.length) return "";
      rows.splice(
        1,
        0,
        rows[0].map(() => "---"),
      );
      return (
        "\n\n" +
        rows.map((row) => "| " + row.join(" | ") + " |").join("\n") +
        "\n\n"
      );
    }
    const children = Array.from(el.childNodes, render).join("");
    const text = children.trim();
    if (!text) return "";
    if (/^h[1-6]$/.test(tag))
      return "#".repeat(Number(tag[1])) + " " + text + "\n\n";
    if (["p", "div", "figure", "section"].includes(tag)) return text + "\n\n";
    if (tag === "strong" || tag === "b") return "**" + children + "**";
    if (tag === "em" || tag === "i") return "*" + children + "*";
    if (tag === "del" || tag === "s") return "~~" + children + "~~";
    if (tag === "blockquote")
      return "> " + text.replace(/\n/g, "\n> ") + "\n\n";
    if (tag === "code") return "`" + children + "`";
    if (tag === "a" && el.getAttribute("href") && !el.querySelector("img"))
      return `[${children}](${destination(el.getAttribute("href")!)})`;
    if (tag === "li")
      return (el.parentElement?.tagName === "OL" ? "1. " : "- ") + text + "\n";
    if (tag === "ul" || tag === "ol") return children + "\n";
    return children;
  }
  return Array.from(template.content.childNodes, render).join("").trim();
}

function walk(node: Nodes, visit: (node: Nodes) => void) {
  visit(node);
  if ("children" in node) node.children.forEach((child) => walk(child, visit));
}

type Edit = { start: number; end: number; text: string };

function applyEdits(source: string, edits: Edit[]) {
  const parts = [];
  let cursor = 0;
  for (const { start, end, text } of edits.sort((a, b) => a.start - b.start)) {
    parts.push(source.slice(cursor, start), text);
    cursor = end;
  }
  return parts.join("") + source.slice(cursor);
}

export function articleMarkdown(source: string, html = false) {
  if (typeof document === "undefined") return source;
  if (
    html ||
    (/^\s*(?:<!doctype html|<(?:html|body|p|div|table|h[1-6])[\s>])/i.test(
      source,
    ) &&
      /<\/(?:html|body|p|div|table|h[1-6])>/i.test(source))
  )
    return htmlToMarkdown(source);
  if (!/<img\b/i.test(source)) return source;
  const edits: Edit[] = [];
  walk(fromMarkdown(source), (node) => {
    if (node.type !== "html" || !/<img\b/i.test(node.value)) return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start !== undefined && end !== undefined)
      edits.push({ start, end, text: htmlToMarkdown(node.value) });
  });
  return applyEdits(source, edits);
}

export function clipboardMarkdown(plain: string, html: string) {
  // Prefer Markdown source over the editor's syntax-highlighted HTML.
  if (/!\[[^\n]*?\](?:\(|\[)|<img\b/i.test(plain))
    return articleMarkdown(plain);
  if (/<img\b/i.test(html)) return articleMarkdown(html, true);
  return plain;
}

// Use source offsets, not a global URL replacement: links and code samples
// can refer to the same CDN object as a real image.
function articleImages(source: string) {
  const images = new Map<string, Edit[]>();
  if (!source.includes("![")) return images;
  const tree = fromMarkdown(source);
  const references = new Set<string>();
  walk(tree, (node) => {
    if (node.type === "imageReference") references.add(node.identifier);
  });
  walk(tree, (node) => {
    if (
      node.type !== "image" &&
      !(node.type === "definition" && references.has(node.identifier))
    )
      return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    let url = node.url;
    if (url.startsWith("//")) url = "https:" + url;
    if (!yuqueImage.test(url) && !dataImage.test(url)) return;
    const raw = source.slice(start, end);
    const marker =
      node.type === "image"
        ? /\]\(\s*(?=<?(?:https:|\/\/|data:))/i
        : /\]:\s*(?=<?(?:https:|\/\/|data:))/i;
    const prefix = marker.exec(raw);
    if (!prefix) return;
    const offset = prefix.index + prefix[0].length;
    const wrapped = raw[offset] === "<";
    const pathStart = offset + Number(wrapped);
    const rest = raw.slice(pathStart);
    const target = !wrapped && node.type === "image" ? rest.slice(0, -1) : rest;
    const path = wrapped
      ? rest.split(">")[0]
      : target.match(/^(?:\\.|[^\s])+/)?.[0];
    if (!path) return;
    const key = url.split("#")[0];
    const edits = images.get(key) ?? [];
    edits.push({
      start: start + pathStart,
      end: start + pathStart + path.length,
      text: "",
    });
    images.set(key, edits);
  });
  return images;
}

export async function transferImages(
  content: string,
  upload: (url: string, index: number, total: number) => Promise<string>,
) {
  const images = articleImages(content);
  const edits: Edit[] = [];
  let failed = 0;
  let index = 0;
  for (const [url, locations] of images) {
    try {
      const path = destination(await upload(url, ++index, images.size));
      for (const location of locations) edits.push({ ...location, text: path });
    } catch {
      failed++;
    }
  }
  return { content: applyEdits(content, edits), failed, total: images.size };
}
