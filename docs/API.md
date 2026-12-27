# API 说明

统一前缀：`/api/v1`

## 认证

- `POST /auth/login`
- `GET /auth/me`
- `POST /auth/logout`

## 公开接口

- `GET /health`
- `GET /posts`
- `GET /posts/search?keyword=`
- `GET /posts/{slug}`
- `GET /categories`
- `GET /categories/{slug}/posts`
- `GET /tags`
- `GET /tags/{slug}/posts`
- `GET /comments`
- `POST /comments`
- `GET /links`

## 后台接口

后台接口需要请求头：

```text
Authorization: Bearer <token>
```

- `GET /admin/stats`
- `GET /admin/posts`
- `POST /admin/posts`
- `GET /admin/posts/{id}`
- `PUT /admin/posts/{id}`
- `DELETE /admin/posts/{id}`
- `POST /admin/posts/{id}/publish`
- `POST /admin/posts/{id}/unpublish`
- `GET /admin/categories`
- `POST /admin/categories`
- `PUT /admin/categories/{id}`
- `DELETE /admin/categories/{id}`
- `GET /admin/tags`
- `POST /admin/tags`
- `PUT /admin/tags/{id}`
- `DELETE /admin/tags/{id}`
- `GET /admin/links`
- `POST /admin/links`
- `PUT /admin/links/{id}`
- `DELETE /admin/links/{id}`
- `GET /admin/comments`
- `POST /admin/comments/{id}/approve`
- `POST /admin/comments/{id}/reject`
- `DELETE /admin/comments/{id}`
- `POST /admin/uploads/image`
- `GET /admin/monitor/service`

### 语雀（仅管理员）

**浏览器同步（默认，无需令牌）**

1. 在「文章管理 → 语雀导入 → 浏览器同步」下载扩展并解压。在 Chrome 的 `chrome://extensions` 开启开发者模式，选择「加载已解压的扩展程序」，选中含 manifest.json 的文件夹。开发者也可以直接加载 `frontend/yuque-extension/`。打包文件由前端 dev/build 前置脚本生成。
2. 在博客文章管理页点击扩展，核对目标网站地址后点「连接此后台」。仅支持 HTTPS 或本机开发地址。保持此标签页打开，刷新后需要重新连接。
3. 在同一浏览器中打开已登录的语雀文档**阅读页**，点击扩展同步当前标题，或展开目录后同步已加载的标题。支持 yuque.com 和 www.yuque.com 下的「空间/知识库/文档」链接，不会定时扫描知识库。新文档需要再次点同步。
4. 回到导入窗口，点击某个标题读取正文。目录中的其他文章可能会在临时标签页加载。检查 Markdown 预览，点「导入为草稿」才转存图片、创建草稿，不会发布或覆盖旧文。复杂卡片、私有图片和未加载的内容需要人工核对。

列表在扩展会话内暂存标题、文档路径和标签页标识，关闭目标标签页或断开连接后清空。扩展不读取 Cookie、访问令牌或博客登录凭据。浏览器模式与令牌模式使用不同的查重标识，跨模式导入或改动文章 slug 后需要自行确认是否重复。

- `POST /admin/yuque/browser/status`：管理员提交 `{"slugs": [...]}`（最多 500 个 `yuque-web-` 加文档路径 SHA-256 十六进制摘要），返回已占用的标识。只查重，不接收标题、网址或正文。

**访问令牌（可选）**

在「文章管理 → 语雀导入 → 访问令牌」输入知识库首页地址和有文档读取权限的[语雀令牌](https://www.yuque.com/settings/tokens)。每位管理员独立连接一个知识库；服务端使用现有的 SECRET_KEY 加密令牌，部署前须替换示例密钥。断开连接会删除本站保存的令牌，不会修改语雀或已导入的草稿。

- `PUT /admin/yuque/connection`：提交 namespace（知识库地址或空间名/知识库名）和 token，验证成功后保存并返回首批标题。令牌不回传。
- `DELETE /admin/yuque/connection`：删除当前管理员的连接。
- `GET /admin/yuque/docs?offset=0`：只返回知识库名、文档 ID、标题、是否已导入及分页标记。不在后台定时拉取正文。打开导入窗口后读取列表，停留在首批标题时每分钟刷新一次，也可以手动刷新。
- `GET /admin/yuque/docs/{doc_id}`：点击标题时读取正文用于预览，不入库。点击「导入为草稿」后才转存图片并调用 `POST /admin/posts` 创建草稿，默认 slug 为 `yuque-{doc_id}`，同名 slug 不覆盖。
- `POST /admin/uploads/yuque`：提交 url，仅转存指定语雀图床的 HTTPS 图片，不转发令牌或 Cookie，不跟随跳转。支持 PNG、JPEG、WebP；下载上限 10 MiB，上传仍受当前文件存储配置限制。

正文编辑器可粘贴截图、Markdown 或带图片的富文本，图片上传至当前主存储。已有语雀外链可点「转存图片」批量处理。转存失败会保留原链接；遇到过期或需登录的图片，可选中原图片标记后粘贴截图替换。剪贴板只有纯文本且无图片链接时，请从语雀导入原文。
