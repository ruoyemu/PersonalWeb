---
title: "VS Code 安装配置 C/C++ 编译环境教程与个性化设置推荐"
date: 2023-11-20
category: "教程"
description: "Windows 搭建 VS Code C/C++ 编译调试环境与自用个性化配置推荐"
readTime: "约 7 分钟"
views: 0
---

## 前言

刚开始学 C/C++ 时，相比 Dev-C++ 等老牌 IDE，**VS Code** 轻量、颜值高、插件生态丰富，以后写算法题、前端、Python 或嵌入式都能无缝复用。本文整理一套最稳妥的 Windows C/C++ 环境搭建流程，以及我自用的个性化配置清单

---

## 一、安装 C/C++ 编译器（MinGW-w64）

VS Code 本身只是一个代码编辑器，不包含编译器，因此第一步需要安装 **GCC / G++**

推荐通过 **MSYS2** 安装最新版 MinGW-w64（比网上零散的压缩包更稳定）：

1. 前往 [msys2.org](https://www.msys2.org/) 下载并安装 MSYS2（路径可以按照自己喜好放，但是注意路径中不要有中文和空格）；我这边放在 `D:\vscode\msys64\ucrt64\bin`
2. 打开 **MSYS2 UCRT64** 终端，执行安装命令：

```bash
pacman -S --needed base-devel mingw-w64-ucrt-x86_64-toolchain
```

3. 全部回车确认安装完成后，将 `D:\vscode\msys64\ucrt64\bin` 添加到系统环境变量 **Path** 中；

4. 新开一个 PowerShell / CMD，运行下面命令验证：

```powershell
gcc --version
g++ --version
gdb --version
```

只要能正常输出版本号，编译器就配置成功了

---

## 二、安装必备 VS Code 插件

打开 VS Code 左侧扩展商店（`Ctrl + Shift + X`），搜索并安装以下插件：

| 插件名称 | 作用说明 |
| --- | --- |
| **Chinese (Simplified)** | 官方中文语言包 |
| **C/C++**（Microsoft） | 语法高亮、代码补全、跳转定义与 GDB 调试 |
| **Code Runner** | 右上角一键运行单文件 C/C++（刷题非常方便） |

---

## 三、配置编译与调试（`tasks.json` & `launch.json`）

建议新建一个纯英文路径的工作文件夹（例如 `D:\vscode\code\cpp`），在其中创建 `.vscode` 目录

### 1. 编译任务 `.vscode/tasks.json`

```json
{
  "version": "2.0.0",
  "tasks": [
    {
      "type": "cppbuild",
      "label": "C/C++: gcc.exe 生成活动文件",
      "command": "D:/vscode/msys64/ucrt64/bin/gcc.exe",
      "args": [
        "-fdiagnostics-color=always",
        "-g",
        "-std=c++17",
        "-Wall",
        "${file}",
        "-o",
        "${fileDirname}/${fileBasenameNoExtension}.exe"
      ],
      "options": {
        "cwd": "${fileDirname}"
      },
      "problemMatcher": ["$gcc"],
      "group": {
        "kind": "build",
        "isDefault": true
      },
      "detail": "编译器: D:/vscode/msys64/ucrt64/bin/gcc.exe"
    }
  ]
}
```

### 2. 调试配置 `.vscode/launch.json`

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "C/C++: GDB Debug",
      "type": "cppdbg",
      "request": "launch",
      "program": "${fileDirname}/${fileBasenameNoExtension}.exe",
      "args": [],
      "stopAtEntry": false,
      "cwd": "${fileDirname}",
      "environment": [],
      "externalConsole": false,
      "MIMode": "gdb",
      "miDebuggerPath": "D:/vscode/msys64/ucrt64/bin/gdb.exe",
      "preLaunchTask": "C/C++: gcc.exe 生成活动文件"
    }
  ]
}
```

写完测试代码后，按 `F5` 即可自动编译并进入断点调试

### 常见坑点：终端输出中文乱码

VS Code 默认使用 `UTF-8` 保存源码，而 Windows 旧控制台默认是 `GBK`。如果控制台中文乱码，可以在 `tasks.json` 的 `args` 中加上：

```json
"-fexec-charset=GBK"
```

或者更推荐直接在系统「区域设置」中开启 **Beta 版：使用 Unicode UTF-8 提供全球语言支持**，一劳永逸

---

## 四、VS Code 个性化设置推荐

让编辑器既好看又顺手，写代码的心情会好很多。按 `Ctrl + Shift + P` 输入 `Open User Settings (JSON)`，可以参考以下配置：

```json
{
  //控制编辑器自动格式化粘贴的内容
  "editor.formatOnPaste": true,
  //在保存文件后进行代码格式化
  "editor.formatOnSave": true,
  //编辑区域字体大小
  "editor.fontSize": 18,
  //集成终端字体大小
  "terminal.integrated.fontSize": 14,
  //输出窗口字体大小
  "[Log]": {
      "editor.fontSize": 15
  },
  //窗口缩放级别
  "window.zoomLevel": 0,
  //设置连体字(需要先下载Fira Code字体, 然后在电脑设置->个性化->字体，将其拖入安装)
  //Fira Code字体下载地址: https://github.com/tonsky/FiraCode
  "editor.fontFamily": "Fira Code",
  "editor.fontLigatures": true,
  //设置自动保存的模式
  "files.autoSave": "afterDelay",
  "files.autoSaveDelay": 1000,
  //设置一个制表符等于的空格数
  "editor.tabSize": 4,
  //设置按Tab键时插入空格还是制表符
  "editor.insertSpaces": true,
  //控制编辑器在空白字符上显示符号的方式
  "editor.renderWhitespace": "all",
  //配置排除的文件和文件夹的glog模式
  "files.exclude": {
      "somefolder/": true,
      "somefile": true
  },
  //配置在搜索中排除的文件和文件夹的glog模式
  "search.exclude": {
      "somefolder/": true,
      "somefile": true
  },
}
```

> **小贴士**：配置好之后建议登录 GitHub 账号开启 VS Code 左下角的 **Settings Sync（设置同步）**，以后换电脑一键还原全套插件和快捷键！
