---
title: 如何把自己的静态网页免费部署上线（超简单版）
date: 2026-11-12
category: 教程
description: 谁能拒绝点点点就把个人博客上线到全世界都能访问呢 =w=
readTime: 约 3 分钟
views: 94
---

## 准备工作

你只需要一个 GitHub 账号，以及本地写好的 Astro 静态博客仓库。

如果还没有自定义域名，也可以先免费使用 Cloudflare Pages 或 GitHub Pages 赠送的二级域名预览效果。

## Cloudflare Pages 一键托管

将代码推送到 GitHub 仓库后，在 Cloudflare Pages 中关联该仓库，框架预设选「Astro」，构建命令填 `npm run build`，构建输出目录填 `dist`，点击部署几十秒就能拿到 HTTPS 网址。

之后每次 `git push` 更新 `content/articles/` 里的 Markdown 文章或 `content/music.json` 歌单，网站都会自动重新发布。
