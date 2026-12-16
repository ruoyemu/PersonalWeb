# AGENTS.md

「Elaina的世界」（majoelaina.top）——基于 Astro 5 静态构建 + Cloudflare Pages Functions + D1 的轻量个人博客。架构、目录与部署步骤见 `README.md`，数据库表结构见 `schema.sql`。

## 代码纪律
- 提交被 `.githooks/pre-commit` 拒了，照报错按功能拆文件（或修正禁用词）再提交，不要绕过钩子。
- 写新函数、校验逻辑或常量前，先搜 `src/shared/`、`src/lib/`、`src/scripts/core/`、`functions/_*.ts` 里有没有现成的，同一条规矩只放一处。
- `src/shared/` 只放零依赖、纯 TypeScript 规则（禁止引入 DOM、`astro:*` 或 Worker 专用 API），确保前后端与 `tsconfig.json` 共用。

## 本项目特有的坑
- **不提交 `wrangler.toml` 与凭据**：D1 绑定（`DB`）和站长 Secret（`ADMIN_USERNAME`、`ADMIN_PASSWORD`）均在 Cloudflare Dashboard 配置；严禁提交 `.env`、`.dev.vars` 或硬编码站长信息。修改线上 Secret 后需在 Cloudflare Pages 手动 Retry deployment。
- **本地开发降级**：`astro dev` 无 D1 绑定时，鉴权、留言、文章管理与在线状态会自动回退到 `localStorage`；本地站长测试仅在 `import.meta.env.DEV` 读取 gitignored `.env`。
- **双主题防闪烁**：`anime`（默认）与 `gemini` 定义统一在 `src/lib/themes.ts`，跨页主题同步依赖 `BaseLayout.astro` 的 `astro:before-swap`，修改主题逻辑勿破坏该机制。
- **滚动与响应式**：`html` 保持 `scroll-behavior: auto` 以保证浏览器前进/后退瞬间定位（平滑滚动仅限同页锚点与返回顶部）；全站移动端统一断点为 `860px`。
- **站内文案风格**：面向访客的模块文案采用「旅途 × 魔法」风格，技术视作魔法/奇物；禁用词已由 pre-commit 钩子自动拦截。
- **Windows 本地命令**：使用 `npm.cmd` / `npx.cmd`，构建时可设置 `ASTRO_TELEMETRY_DISABLED=1`。
