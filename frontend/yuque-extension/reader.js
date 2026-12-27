// Return only the rendered document, never the page shell or editor state.
(() => {
  const root =
    document.querySelector(
      "#article-content .ne-viewer-body, #article-content .lake-content",
    ) ||
    document.querySelector("#article-content") ||
    document.querySelector(
      ".ne-viewer-body, .lake-content, .lake-engine-view, [data-lake-root], article",
    );
  if (!root || root.closest("[contenteditable=true]")) return null;
  const inert = document.implementation.createHTMLDocument();
  const clean = inert.createElement("div");
  const allowed =
    /^(H[1-6]|P|DIV|SECTION|FIGURE|UL|OL|LI|TABLE|THEAD|TBODY|TR|TD|TH|B|STRONG|EM|I|DEL|S|BLOCKQUOTE|PRE|BR|HR|CODE|A|IMG)$/;
  const skip =
    "script, style, noscript, iframe, object, form, input, button, textarea, select, svg, video, audio, nav, aside, header, footer, [role=button]:not(:has(img)), [aria-hidden=true], [hidden], .ne-codeblock-toolbar, .ne-clipboard, .lake-codeblock-header, .cm-gutters, .CodeMirror-gutters, .ne-comment-list";
  const safeLink = (value) => {
    if (!value) return null;
    try {
      const url = new URL(value, location.href);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password
        ? url.href
        : null;
    } catch {
      return null;
    }
  };

  function copy(node, parent) {
    if (node.nodeType === 3) {
      parent.append(node.textContent.replace(/[\u200B\uFEFF]/g, ""));
      return;
    }
    if (
      node.nodeType !== 1 ||
      node.matches(skip) ||
      node.matches("[contenteditable=true]") ||
      node.style?.display === "none" ||
      node.style?.visibility === "hidden"
    )
      return;
    const tag = node.tagName
      .replace(/^NE-(P|H[1-6]|LI|OL|UL|QUOTE|TABLE|TR|TD|TH)$/, "$1")
      .replace(/^NE-HEADING$/, "H" + (node.getAttribute("data-level") || "2"))
      .replace(/^QUOTE$/, "BLOCKQUOTE");
    if (tag === "IMG") {
      const img = inert.createElement("img");
      const urls = ["data-src", "data-original", "data-lazy-src", "src"]
        .map((k) => node.getAttribute(k))
        .concat(node.currentSrc);
      const links = urls.map(safeLink);
      const url =
        links.find((link) =>
          /^https:\/\/(?:cdn2?\.nlark\.com|cdn\.yuque\.com|yuque\.oss-cn-hangzhou\.aliyuncs\.com)\//i.test(
            link,
          ),
        ) || links.find(Boolean);
      if (url) img.setAttribute("src", url);
      else {
        const inline = urls.find((s) =>
          /^data:image\/(png|jpeg|webp);base64,/i.test(s),
        );
        if (inline) img.setAttribute("src", inline);
        else if (
          node.naturalWidth &&
          node.naturalWidth * node.naturalHeight <= 4000000
        ) {
          try {
            const canvas = document.createElement("canvas");
            canvas.width = node.naturalWidth;
            canvas.height = node.naturalHeight;
            canvas.getContext("2d").drawImage(node, 0, 0);
            img.setAttribute("src", canvas.toDataURL("image/png"));
          } catch {
            /* Keep the missing image marker. */
          }
        }
      }
      img.alt = node.alt || "图片";
      parent.append(img);
      return;
    }
    if (
      node.matches(
        "ne-codeblock, .ne-codeblock, .lake-codeblock, .CodeMirror, .cm-editor",
      )
    ) {
      const lines = node.querySelectorAll(
        ".cm-line, .CodeMirror-line, .ne-codeblock-line",
      );
      const code = lines.length
        ? Array.from(lines, (line) => line.textContent).join("\n")
        : node.querySelector("pre, code")?.innerText;
      if (code) {
        const pre = inert.createElement("pre");
        pre.textContent = code;
        parent.append(pre);
        return;
      }
    }
    const el = allowed.test(tag) ? inert.createElement(tag) : parent;
    if (el !== parent) parent.append(el);
    if (tag === "A") {
      const url = safeLink(node.getAttribute("href"));
      if (url) el.setAttribute("href", url);
    }
    for (const child of node.childNodes) copy(child, el);
  }
  for (const child of root.childNodes) copy(child, clean);
  if (!clean.textContent.trim() && !clean.querySelector("img")) return null;
  if (clean.innerHTML.length > 8000000)
    return { error: "正文过大，请分段复制到编辑器。" };
  return { url: location.href, html: clean.innerHTML };
})();
