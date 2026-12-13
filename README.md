# Elaina的世界

欢迎翻开 Elaina 的旅行手记（[majoelaina.top](https://majoelaina.top)）。基于 **Astro 5 Content Collections** 与 **Cloudflare Pages Functions + D1** 构建的轻量全栈个人博客，融合旅途叙事与双主题视觉体验，记录旅人行纪、魔法（技术）研习见闻与自研奇物工具。

## 主要特性

- **双主题零闪烁切换**：内置 **ACG 樱花粉**（默认）与 **Gemini 星穹蓝紫** 两套主题，搭配 Canvas 落樱 / 星轨粒子、光波扩散过渡，以及 `astro:before-swap` 跨页防闪烁机制
- **五大首页模块**：
  - **旅人自述**（`#about`）：个人档案与主题联动插画
  - **旅人行纪**（`#timeline`）：按年份与 4×3 月份表聚合的日历时间线，自动同步文章发布日期，移动端自适应折叠手风琴，并内置 `Future` 展望卡片
  - **旅行手记**（`#articles` & `/articles`）：Markdown 自动发布、分类筛选、VS Code Dark+ 代码块（语言标签 / 行号 / 一键复制）、桌面与移动端同步目录、30 分钟防刷阅读统计与 RSS 2.0 订阅（`/rss.xml`）
  - **旅途行囊**（`#apps`）：数据驱动的自制应用与工具传送门（编辑 `content/apps.json` 填入网址即可一键激活上线状态）
  - **旅途传讯**（`#connect`）：星灯近处 / 云海彼端 / 星轨信匣分组展示与一键复制
- **实时站长在线状态**：基于 Cloudflare D1 `/api/presence` 心跳与退出自动离线，首页实时展示「踏风旅行中」或「旅舍小憩中 zZ」
- **账号系统与站长权限**：
  - 独立登录/注册页（`/login`），支持密码显隐切换、PBKDF2-SHA256 哈希加密、`HttpOnly` 会话 Cookie、Same-Origin 跨站防护与修改密码踢出旧设备
  - 登录用户可在手记下方发表留言与楼中楼回复（支持 1000 字计数）
  - 站长账号由 Cloudflare 环境变量安全托管（绝不入库），拥有文章置顶/隐藏恢复、留言置顶/删除、以及注册用户查看/改密/删除权限

## 目录结构

```text
blog/
├── astro.config.mjs              # Astro 配置（站点地址、Shiki Dark+、hover 预加载）
├── package.json
├── tsconfig.json
├── schema.sql                    # Cloudflare D1 数据库表结构
├── content/                      # 站点内容（Markdown & JSON）
│   ├── site.json                 # 站点标题、文案、头像与默认主题
│   ├── about.md                  # 旅人自述正文
│   ├── apps.json                 # 旅途行囊自制应用与网址入口
│   ├── social.json               # 旅途传讯社交账号配置
│   ├── articles/*.md             # 旅行手记（新增 .md 自动发布至列表、时间线与 RSS）
│   └── timeline/*.md             # 旅人行纪条目（按年份与月份自动聚合）
├── functions/                    # Cloudflare Pages Functions 后端接口
│   ├── _auth.ts                  # PBKDF2 密码哈希、会话管理与 Same-Origin 校验
│   ├── _types.ts                 # 通用类型与工具函数
│   └── api/
│       ├── auth/                 # register / login / logout / me / password
│       ├── admin/users.ts        # 站长用户管理（查看 / 改密 / 删除）
│       ├── articles/manage.ts    # 站长文章置顶 / 隐藏 / 恢复
│       ├── comments.ts           # 留言与楼中楼回复、置顶与删除
│       ├── presence.ts           # 站长实时在线状态心跳
│       └── views.ts              # 30 分钟防刷去重阅读计数
├── public/                       # 静态资源
│   ├── _headers                  # 安全响应头与 Cloudflare 边缘缓存策略
│   ├── robots.txt
│   └── images/                   # 头像与双主题 WebP 插画
└── src/
    ├── content.config.ts         # Astro Content Collections Schema
    ├── components/               # Hero / About / Timeline / Articles / Apps / Connect / Comments
    ├── layouts/                  # BaseLayout.astro（ClientRouter 与防闪烁主题脚本）
    ├── lib/                      # 数据读取与格式化
    ├── pages/                    # /、/articles、/articles/[slug]、/login、/rss.xml、/404
    ├── scripts/                  # 原生 TypeScript 客户端交互（core/ + features/ + ui.ts）
    └── styles/                   # 模块化 CSS（base/ + themes/ + components/ + sections/ + pages/）
```

## 本地开发与部署

### 本地开发

```bash
npm install
npm run dev       # 启动本地开发服务器（无 D1 时自动回退至本地存储便于预览）
npm run check     # TypeScript 与 Astro 类型检查
npm run build     # 生成静态构建产物至 dist/
npm run preview   # 本地预览构建产物
```

### Cloudflare Pages + D1 部署

1. 连接本仓库至 Cloudflare Pages，构建命令设为 `npm run build`，输出目录设为 `dist`。
2. 在 Cloudflare Dashboard 创建 D1 数据库并执行 `schema.sql`，在 Pages 项目的 **Settings → Bindings** 中将数据库绑定为变量名 `DB`。
3. 在 **Settings → Variables and Secrets**（Production 环境）添加站长凭据 Secret：`ADMIN_USERNAME` 与 `ADMIN_PASSWORD`，保存后重新部署即可。

## 贡献者 · Contributors

- **[Elaina (@ruoyemu)](https://github.com/ruoyemu)** — 站点作者、内容与视觉构思
- **[Gemini](https://github.com/apps/gemini-code-assist)** — AI 结对编程与界面/交互协作开发

## 致谢

初始架构设计参考了 [TianlinglingOvO/PersonalWeb](https://github.com/TianlinglingOvO/PersonalWeb)。
