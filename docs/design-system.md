# 前端设计系统

本文档是博客前台和后台设计规范的主入口。新增或修改 UI 时，优先遵循这里定义的 token、组件和页面模式；旧页面与本文档冲突时，以本文档为准，逐步迁移。

## 阅读区与工作区

- 前台借鉴 [Awwwards Blog](https://www.awwwards.com/blog/) 的大图、标题层级和作品索引布局。首页用 `JournalHero` 展示站点信息，用 `PostGallery` 组织文章；内页复用 `JournalPage`，文章与知识库详情共用 `Reader`。分类、标签、时间线和搜索在 `ArchivePage` 内切换，不重复占据顶栏；只展示有已发布文章的主题。前台共享排版在 `frontend/styles/journal.css`，首页、归档和阅读区规则分别位于同目录的 `home.css`、`archive.css` 和 `reading.css`。
- 首屏优先使用已配置的首页背景。未配置或仍为初始占位图时，使用 `frontend/lib/journal.ts` 登记的本地 WebP 插画，手动切换、不自动轮播。自定义文案和文章封面优先，展示层默认值不写回数据库。
- 后台使用 `frontend/styles/workspace.css` 组织工作区。仪表盘突出待办、内容和常用入口，管理页沿用紧凑查询栏和数据表。后台主题色、字号和圆角随设置中心变化，退出后台时清除后台专属变量。

## 审计结论

当前前端位于 `frontend/`，Next.js App Router 页面位于 `frontend/app`。后台页面集中在 `frontend/app/admin`，其中 `content/*`、`site/*`、`system/*` 保留旧路径兼容 re-export。后台已经具备 `AdminShell`、`AdminTopBar`、`AdminTabs`、`AdminSettingsDrawer`、`AdminPageTransition` 等稳定布局能力。

后台列表页统一复用 `AdminPage`、`AdminSearchForm`、`AdminDataTable`、`AdminTableToolbar`、`StatusTag`、`RowActions`、`Pagination`、`Dialog/Drawer` 等源码组件。文章、分类、标签等内容管理页面不再独立实现表格、分页、行选择和删除确认。

当前视觉收口采用紧凑型管理后台结构：60px TopBar、40px Tabs、16px 主内容间距、细边框小圆角卡片、低投影或无投影表面。面包屑和激活标签已经表达页面名称时，列表页省略重复的大标题区域，把首屏空间优先留给查询与数据表格。

## 设计 Token

统一 token 位于：

- `frontend/styles/tokens.css`
- `frontend/styles/theme.css`
- `frontend/styles/motion.css`
- `frontend/tailwind.config.ts`
- `frontend/app/globals.css`

页面和组件不得绕过 token 写随机颜色、圆角、阴影、间距和动画。

## 颜色规范

基础颜色：

- `--color-primary`
- `--color-primary-hover`
- `--color-success`
- `--color-warning`
- `--color-danger`
- `--color-info`

表面与边框：

- `--color-bg`
- `--color-bg-muted`
- `--color-surface`
- `--color-surface-hover`
- `--color-border`
- `--color-border-strong`

文本：

- `--color-text`
- `--color-text-muted`
- `--color-text-subtle`
- `--color-text-inverse`

后台主题色使用 `--admin-primary`，设置中心修改主题色后必须立即影响按钮、菜单激活态、标签激活态、链接颜色和表格设置控件。

## 字体和字号

字体族使用系统无衬线字体：

```css
font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
```

字号 token：

- `--font-size-xs`
- `--font-size-sm`
- `--font-size-base`
- `--font-size-lg`
- `--font-size-xl`

字重 token：

- `--font-weight-normal`
- `--font-weight-medium`
- `--font-weight-semibold`
- `--font-weight-bold`

## 间距

页面、表单、卡片、表格工具栏统一使用：

- `--space-1`
- `--space-2`
- `--space-3`
- `--space-4`
- `--space-5`
- `--space-6`
- `--space-8`

后台页面默认主内容内边距为 `--space-4`；页面内部模块间距同样优先使用 `--space-4`，配置页和编辑页可按信息密度提升到 `--space-6`。

## 圆角和阴影

圆角：

- `--radius-sm`
- `--radius-md`
- `--radius-lg`
- `--radius-xl`
- `--radius-full`

阴影：

- `--shadow-card`
- `--shadow-popover`
- `--shadow-dialog`

后台默认卡片圆角不超过 `--radius-lg`。除头像、开关、徽标外，不使用大面积胶囊形圆角。

## 按钮规范

按钮必须使用 `Button` 或 `IconButton`。支持：

- `primary`
- `secondary`
- `danger`
- `ghost`
- `outline`
- `text`

尺寸：

- `sm`
- `md`
- `lg`
- `icon`

工具按钮优先使用 lucide-react 图标并提供 `aria-label` / `title`。

## 表格规范

后台列表页必须迁移到 `AdminDataTable` 或其兼容层。表格必须支持：

- loading
- 空状态
- 分页
- 批量选择
- 行操作
- 状态标签
- 长文本省略和 `title` / tooltip
- 表格密度、边框、斑马纹、表头背景设置

不要在页面里继续写完整 `<table>` 结构，除非正在迁移旧页面，且必须在同次变更中补充迁移 TODO 或使用兼容组件。

## 标签和状态

状态统一使用 `StatusTag` 或 `Tag`：

- 成功 / 正常 / 启用 / 上架：success
- 警告 / 待处理：warning
- 错误 / 禁用 / 下架 / 失败：danger
- 信息 / 默认：info 或 neutral

## 弹窗和表单

弹窗统一使用 `Dialog`、`Drawer` 或后台兼容的 `AdminModal`。表单 label、输入框高度、按钮位置、错误提示必须一致：

- 取消按钮在左，确认按钮在右。
- 保存中显示 loading。
- 保存失败不关闭弹窗。
- 保存成功后关闭弹窗并刷新数据。
- 删除必须二次确认。

## 动画

后台页面切换由 `AdminPageTransition` 使用统一原生轻量淡入，只作用于后台主内容区域。设置中心不提供页面动画选择，路由切换保持立即执行。大表格、侧边栏、顶部栏、标签栏不得参与页面切换动画。
