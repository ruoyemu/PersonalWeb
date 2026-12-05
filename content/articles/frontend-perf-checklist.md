---
title: 个人小站也值得注意的 5 个前端细节
date: 2026-08-14
category: 科普
description: 首屏加载、图片比例防抖动、字体回退与无障碍焦点的小技巧。
readTime: 约 3 分钟
views: 51
---

## 给图片明确宽高比

利用 `aspect-ratio` 提前占位，可以避免图片加载完成时页面突然跳动，浏览体验立刻顺滑很多。

## 系统字体栈的优雅与速度

中文字体包通常动辄数 MB，合理搭配 PingFang SC、Hiragino Sans GB、Noto Sans SC 和 Microsoft YaHei，既清晰美观又零网络等待。
