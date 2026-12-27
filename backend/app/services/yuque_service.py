"""Read-only Yuque API and bounded image downloads. Never forward tokens to the CDN."""

import json
import re
from http.client import HTTPException as HTTPError, HTTPSConnection
from io import BytesIO
from urllib.parse import quote, urlsplit

from fastapi import HTTPException, UploadFile
from PIL import Image
from starlette.datastructures import Headers


IMAGE_HOSTS = {"cdn.nlark.com", "cdn2.nlark.com", "cdn.yuque.com", "yuque.oss-cn-hangzhou.aliyuncs.com"}
PAGE_SIZE = 20


def parse_namespace(value: str) -> str:
    value = value.strip().rstrip("/")
    if value.startswith(("https://www.yuque.com/", "https://yuque.com/")):
        value = urlsplit(value).path.strip("/")
    if len(value) > 255 or not re.fullmatch(r"[\w-]+/[\w-]+", value, flags=re.ASCII):
        raise HTTPException(400, "请填写语雀知识库首页地址或「空间名/知识库名」")
    return value


def _read(host: str, path: str, headers: dict[str, str], limit: int) -> bytes:
    # Fixed HTTPS origins and no redirects, proxies, cookies or arbitrary URL fetches.
    connection = HTTPSConnection(host, timeout=8)
    try:
        connection.request("GET", path, headers={"User-Agent": "BlogYuqueImporter/1.0", **headers})
        response = connection.getresponse()
        if response.status == 429:
            raise HTTPException(429, "语雀访问频繁，请稍后再试")
        if response.status != 200:
            if host != "www.yuque.com":
                raise HTTPException(400, "语雀图片不可访问，请检查图片权限或直接粘贴截图")
            if response.status in (401, 403, 404):
                raise HTTPException(400, "请检查语雀令牌、知识库地址和文档读取权限")
            raise HTTPException(502, "语雀服务暂时不可用")
        data = response.read(limit + 1)
        if len(data) > limit:
            raise HTTPException(413, "语雀返回的内容过大")
        return data
    except (OSError, HTTPError) as exc:
        raise HTTPException(502, "连接语雀失败，请稍后重试") from exc
    finally:
        connection.close()


def download_image(url: str) -> UploadFile:
    try:
        parts = urlsplit(url)
    except ValueError as exc:
        raise HTTPException(400, "图片地址无效") from exc
    host = parts.netloc.lower()
    if parts.scheme != "https" or host not in IMAGE_HOSTS or not parts.path.startswith("/"):
        raise HTTPException(400, "仅支持语雀图片地址")
    path = quote(parts.path, safe="/%:@!$&'()*+,;=-._~")
    if parts.query:
        path += "?" + quote(parts.query, safe="/%:@!$&'()*+,;=-._~?")
    data = _read(host, path, {"Referer": "https://www.yuque.com/"}, 10 * 1024 * 1024)
    stream = BytesIO(data)
    try:
        image = Image.open(stream, formats=("PNG", "JPEG", "WEBP"))
        if image.width * image.height > 25_000_000:
            raise HTTPException(413, "图片像素过大")
        extension = image.format.lower()
        image.verify()
    except (OSError, ValueError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(400, "未获取到有效的 PNG、JPEG 或 WebP 图片") from exc
    stream.seek(0)
    return UploadFile(
        file=stream, filename=f"yuque.{extension}", headers=Headers({"content-type": f"image/{extension}"})
    )


def _get_docs(namespace: str, token: str, suffix: str):
    data = _read(
        "www.yuque.com",
        f"/api/v2/repos/{parse_namespace(namespace)}/docs{suffix}",
        {"X-Auth-Token": token, "Accept": "application/json"},
        8 * 1024 * 1024,
    )
    try:
        return json.loads(data)["data"]
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(502, "语雀返回的数据格式异常") from exc


def list_titles(namespace: str, token: str, offset: int) -> tuple[list[dict], bool]:
    docs = _get_docs(namespace, token, f"?offset={offset}&limit={PAGE_SIZE + 1}")
    if not isinstance(docs, list) or not all(isinstance(doc, dict) for doc in docs):
        raise HTTPException(502, "语雀文档列表格式异常")
    # Some versions return the whole repository regardless of offset/limit.
    if len(docs) > PAGE_SIZE + 1:
        docs = sorted(docs, key=lambda doc: doc.get("updated_at") or "", reverse=True)[offset:]
    items = [
        {"id": doc["id"], "title": doc.get("title") or "无标题文档"}
        for doc in docs[:PAGE_SIZE] if isinstance(doc.get("id"), int)
    ]
    return items, len(docs) > PAGE_SIZE


def get_document(namespace: str, token: str, doc_id: int) -> dict:
    doc = _get_docs(namespace, token, f"/{doc_id}?raw=1")
    if not isinstance(doc, dict) or doc.get("id") != doc_id:
        raise HTTPException(502, "语雀文档格式异常")
    body = doc.get("body") or ""
    html = doc.get("body_html") or ""
    if not isinstance(body, str) or not isinstance(html, str):
        raise HTTPException(502, "语雀正文格式异常")
    if html and (
        not body.strip()
        or body.lstrip().lower().startswith("<!doctype lake")
        or ("<img" in html.lower() and "![" not in body and "<img" not in body.lower())
    ):
        return {"content": html, "html": True}
    if not body.strip():
        raise HTTPException(400, "文档为空，或语雀未提供可读取的正文")
    return {"content": body, "html": False}
