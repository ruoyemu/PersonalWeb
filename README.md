# Elaina的世界

欢迎抵达我的次元空间。基于 Astro 5 内容集合与 Cloudflare Pages Functions + D1 构建的个人博客，支持双主题无缝切换、日历时间线、自制应用传送门、账号评论系统与 RSS 订阅。

## 主要特性

- **双主题切换**：内置 **二次元**（樱花粉）与 **Gemini**（星穹蓝紫）两套主题，搭配 Canvas 落樱/星轨动效与流畅的光波过渡
- **文章与代码块**：Markdown 自动发布、VS Code Dark+ 代码块（含语言标签、行号与一键复制）、移动端折叠目录、防刷阅读统计与登录评论/楼中楼回复
- **日历时间线**：按年份与 4×3 月份表聚合成长记录，自动同步文章发布日期，并支持 `Future` 展望卡片与移动端手风琴折叠
- **旅人行囊与传送门**：通过 `content/apps.json` 快速管理自制小工具与外部站点入口
- **RSS 订阅**：静态生成标准 `/rss.xml` 订阅源，可直接部署到 Cloudflare Pages

## 目录结构

```text
blog/
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── schema.sql                # Cloudflare D1 数据库结构
├── content/                  # 所有站点内容（Markdown & JSON）
│   ├── site.json             # 站点名称、简介、头像路径、默认主题
│   ├── social.json           # 联系方式与社交账号
│   ├── apps.json             # 旅人行囊与自制应用入口配置
│   ├── about.md              # 关于我正文
│   ├── articles/*.md         # 文章列表（新增 .md 即可自动发布并同步至时间线与 RSS）
│   └── timeline/*.md         # 历程条目（按年份与月份自动聚合）
├── functions/                # Cloudflare Pages Functions API（认证 / 评论 / 阅读 / 管理）
├── public/                   # 静态资源（直接映射为根路径 /）
│   ├── _headers              # 安全响应头与边缘缓存策略
│   ├── robots.txt
│   └── images/
│       ├── avatar.png
│       └── themes/
│           ├── gemini/
│           └── anime/
└── src/
    ├── content.config.ts     # Astro Content Collections Schema 定义
    ├── components/           # Astro 区块与公共组件
    ├── layouts/              # 页面公共布局（BaseLayout.astro）
    ├── lib/                  # 数据读取与格式化工具
    ├── pages/                # 多页面路由（/、/articles、/articles/[slug]、/login、/rss.xml、/404）
    ├── scripts/              # 原生 TypeScript 客户端交互（core/ + features/ + ui.ts）
    └── styles/               # 模块化 CSS（base/ + themes/ + components/ + sections/ + pages/）
```

## 本地开发与构建

```bash
npm install
npm run dev       # 启动本地开发服务器
npm run check     # TypeScript 与 Astro 类型检查
npm run build     # 生成静态站点至 dist/
npm run preview   # 本地预览构建产物
```

## 贡献者 · Contributors

- **[Elaina (@ruoyemu)](https://github.com/ruoyemu)** — 站点作者、内容与视觉构思
- **[Gemini](https://github.com/apps/gemini-code-assist)** — AI 结对编程与界面/交互协作开发

## 致谢

架构设计参考了 [TianlinglingOvO/PersonalWeb](https://github.com/TianlinglingOvO/PersonalWeb)。
