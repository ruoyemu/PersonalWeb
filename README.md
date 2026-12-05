# Iroha 的个人博客

参考 [TianlinglingOvO/PersonalWeb](https://github.com/TianlinglingOvO/PersonalWeb) 的 Astro 模块化内容集合架构改造而成，保留纯静态部署的轻量化体验：

- 原「服务 / Services」改造为 **「音乐 / Music」**（内置黑胶播放器 + 可展开歌单卡片）
- 社交账号中的「抖音」替换为 **「B站」**（`@Imai_Midori`）
- 去除 Cloudflare D1 后端依赖，改为纯静态构建（可直接部署到 GitHub Pages / Cloudflare Pages / Vercel）

## 目录结构

```text
blog/
├── astro.config.mjs
├── package.json
├── tsconfig.json
├── content/                  # 所有站点内容（Markdown & JSON）
│   ├── site.json             # 站点名称、简介、头像路径、默认主题
│   ├── social.json           # 联系方式与社交账号（QQ / B站 / X / Telegram / Gmail / GitHub）
│   ├── music.json            # 04 音乐板块歌单与音频配置
│   ├── about.md              # 01 关于我正文
│   ├── articles/*.md         # 02 文章列表（新增 .md 即可自动发布）
│   └── timeline/*.md         # 03 历程条目（按年份与月份自动聚合）
├── public/                   # 静态资源（直接映射为根路径 /）
│   ├── robots.txt
│   └── images/
│       ├── avatar.png
│       └── themes/
│           ├── warm/
│           └── macaron/
└── src/
    ├── content.config.ts     # Astro Content Collections Schema 定义
    ├── components/           # Astro 区块与公共组件
    ├── layouts/              # 页面公共布局（BaseLayout.astro）
    ├── lib/                  # 数据读取与格式化工具
    ├── pages/                # 多页面路由（/、/articles、/articles/[slug]、/login、/404）
    ├── scripts/              # 原生 TypeScript 客户端交互（core/ + features/ + ui.ts）
    └── styles/               # 模块化 CSS（base/ + themes/ + components/ + sections/ + pages/）
```

## 本地开发与构建

```bash
npm install
npm run dev       # 启动本地开发服务器
npm run build     # 生成静态站点至 dist/
npm run preview   # 本地预览构建产物
```
