---
title: "使用 VS Code + Keil 进行 STM32 开发的完整配置教程"
date: 2026-07-12
category: "教程"
description: "VS Code 联动 Keil MDK 开发 STM32，配置 EIDE 编译烧录与编码避坑"
readTime: "约 7 分钟"
views: 0
---

## 前言

入门 STM32 绕不开 **Keil MDK-ARM**，它的编译器和芯片支持包非常省心，但自带的代码编辑器体验确实停留在上个时代：补全弱、配色单调、中文注释偶尔错位。

最舒服的折中方案就是 **「VS Code 写代码 + Keil 管编译与烧录」**——既享受 VS Code 丝滑的语法跳转、格式化与主题颜值，又完全兼容现成的 Keil 工程（`.uvprojx`），零迁移成本。

---

## 一、前置准备

在配置 VS Code 之前，请确认本地已经准备好：

1. **Keil MDK-ARM** 已正常安装，且已安装对应芯片的 Device Family Pack（例如 `Keil.STM32F1xx_DFP`）；
2. **ST-Link / CMSIS-DAP** 驱动已装好，在 Keil 里能正常编译并下载一次点灯程序；
3. **VS Code** 已安装官方 **C/C++** 插件。

---

## 二、方案选择：EIDE vs Keil Assistant

VS Code 生态里有两种主流联动方式：

| 方案 | 优点 | 适合场景 |
| --- | --- | --- |
| **Keil Assistant** | 配置极简，直接挂载 Keil 工程，点击按钮调用 `UV4.exe` 编译下载 | 刚入门 STM32，希望最快上手 |
| **Embedded IDE (EIDE)** | 功能更强，支持多工具链（AC5/AC6/GCC）、独立烧录器、精准代码提示 | 长期做 STM32 项目，追求更完整的现代体验 |

下面以最受欢迎、维护活跃的 **Embedded IDE (EIDE)** 为主线，并补充 Keil Assistant 的快捷用法。

---

## 三、使用 EIDE 导入 Keil 工程（推荐）

### 1. 安装插件

在 VS Code 扩展商店搜索并安装：

- **Embedded IDE**（作者：`CL`）
- **C/C++**（Microsoft）
- **Cortex-Debug**（如需在 VS Code 内直接单步硬件调试）

### 2. 配置 Keil 工具链路径

1. 点击左侧边栏新出现的 **EIDE** 图标 → 展开 **配置工具链（Configure Toolchain）**；
2. 找到 **Keil MDK (ARMCC / ARMCLANG)**，点击设置路径，指向 Keil 安装目录下的 `TOOLS.INI`（通常在 `C:\Keil_v5\TOOLS.INI`）；
3. EIDE 会自动识别你本机的 `ARMCC (V5)` 与 `ARMCLANG (V6)` 编译器。

### 3. 导入现有 `.uvprojx` 工程

1. 在 EIDE 侧边栏点击 **导入项目（Import Project）** → 选择 **MDK (Keil)** → **ARM**；
2. 选中你的 STM32 工程 `.uvprojx` 文件；
3. 弹窗询问「是否与原 Keil 项目共存于同一目录」时选 **Yes**，导入完成后打开生成的 `.code-workspace` 工作区即可。

### 4. 配置烧录器（ST-Link / OpenOCD / J-Link）

在 EIDE 面板找到 **烧录配置（Flasher Configurations）**：

- 使用 **ST-Link**：选择 `STLink`（支持 `STM32CubeProgrammer CLI` 或 `ST-LINK Utility`）；
- 使用 **DAP-Link**：选择 `OpenOCD` 或 `pyOCD`，芯片配置选对应型号（如 `stm32f1x.cfg`）。

配置完成后，右上角即可一键 **编译（Build）** 与 **下载（Flash）**！

---

## 四、备选极简方案：Keil Assistant

如果你只想在 VS Code 里写代码、完全交给 Keil 后台编译下载，可以直接装 **Keil Assistant** 插件：

1. 打开插件设置，将 **MDK Path** 填为 `C:\Keil_v5\UV4\UV4.exe`；
2. 左侧出现 `KEIL UVISION PROJECT` 面板，点击 `+` 添加 `.uvprojx`；
3. 面板右侧自带三个按钮：**Build（编译）**、**Download（下载）**、**Rebuild（重新编译）**，点一下就能无缝调用 Keil。

---

## 五、解决代码波浪线与中文编码坑点

### 1. 头文件标红 / 宏定义不识别

如果 VS Code 里标准库或 HAL 库函数出现红色波浪线，检查 `.vscode/c_cpp_properties.json`，确保包含芯片宏定义与头文件路径：

```json
{
  "configurations": [
    {
      "name": "STM32",
      "includePath": [
        "${workspaceFolder}/**",
        "C:/Keil_v5/ARM/ARMCC/include"
      ],
      "defines": [
        "USE_STDPERIPH_DRIVER",
        "STM32F10X_MD",
        "__CC_ARM"
      ],
      "cStandard": "c99",
      "intelliSenseMode": "windows-gcc-arm"
    }
  ],
  "version": 4
}
```

> 使用 **HAL 库** 的工程，把 `defines` 换成 `"USE_HAL_DRIVER"` 和对应型号宏（如 `"STM32F103xB"`）即可。

### 2. Keil 与 VS Code 中文注释乱码

Keil 默认使用 **GB2312 / GBK** 编码，而 VS Code 默认 **UTF-8**，两边混开很容易把中文注释搞乱。推荐统一成 **UTF-8**：

- **Keil 端**：点击工具栏扳手图标（Configuration）→ **Editor** → **Encoding** 改为 `Encode in UTF-8 without signature`；
- **VS Code 端**：如果打开旧的 GB2312 工程，可以在当前工作区 `.vscode/settings.json` 中临时开启自动猜测编码：

```json
{
  "files.autoGuessEncoding": true
}
```

---

## 六、日常开发工作流建议

1. **STM32CubeMX** 生成/修改外设初始化代码；
2. 在 **VS Code** 中编写业务逻辑（享受跳转、补全、Git 版本管理与清爽主题）；
3. 通过 **EIDE / Keil Assistant** 一键编译并下载到开发板，配合串口助手观察日志输出。

这套组合一旦配好，再也不用忍受老式编辑器卡顿，点亮第一颗 LED 的过程也会顺畅很多！
