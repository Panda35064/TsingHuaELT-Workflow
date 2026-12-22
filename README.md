<div align="center">

<img src="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/docs/logo.png" width="128" alt="TsingHuaELT Workflow">

# TsingHuaELT Workflow

**适配最新版清华社英语在线的全题型自动答题与学习助手**

全 24 种题型 ｜ 云端题库直答 ｜ 免麦口语评测 ｜ 零外部 CDN ｜ 开箱即用

<a href="https://scriptcat.org/zh-CN/script-show-page/9769"><img src="https://img.shields.io/badge/ScriptCat-9769-76bad9"></a>
<a href="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js"><img src="https://img.shields.io/badge/%E7%89%88%E6%9C%AC-v0.6.4-76bad9"></a>
<img src="https://img.shields.io/badge/Tampermonkey-%2F%20ScriptCat-00485B?logo=tampermonkey&logoColor=white">
<img src="https://img.shields.io/badge/%E4%BD%9C%E8%80%85-Panda%E5%90%9B-76bad9">
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Panda35064/TsingHuaELT-Workflow?color=76bad9"></a>

<a href="https://scriptcat.org/zh-CN/script-show-page/9769">脚本猫安装</a> ｜
<a href="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js">GitHub 直装</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-QuestionBank">云端题库</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/guide.md">使用指南</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/technical.md">技术文档</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/issues">问题提交</a>

</div>

> [!NOTE]
> 全面适配最新版 **清华社英语在线**（`https://www.tsinghuaelt.com/course_center/my_course` → 新版课程学习阅读器），同时兼容旧版视听说页面。仅供学习研究浏览器脚本技术使用，请理性使用。

## ✨ 主要功能

1. 🧩 **全题型支持**：覆盖新版全部 24 种题型、复合/阅读理解混合子题，以及音视频/文本学习记录上报。
2. 🎯 **题库 / 试错双模式满分**：默认优先按统一教程 ID 拉取 [GitHub 云端题库](https://github.com/Panda35064/TsingHuaELT-QuestionBank) 或本地导入题库 **1 次提交满分**（未命中自动无缝回退试错模式），并支持一键只读导出整书答案 JSON。
3. 🎙️ **免麦口语评测**：内置驰声语音评测，无需麦克风即可完成跟读、单词、角色扮演与口语简答。
4. 🔄 **单页 / 全自动双模式**：支持「做当前页」即时刷新状态，或「开始全自动」自动定位首个未学节点并顺序推进。
5. 🛡️ **防风控自动恢复**：内置防重复提交冷却与 `429` 限频自动倒计时续跑，移除失效外部 CDN 依赖。

## 📦 安装与快速开始

需配合 [ScriptCat（脚本猫）](https://scriptcat.org/) 或 [Tampermonkey（篡改猴）](https://www.tampermonkey.net/) 使用：

| 方式 | 操作 |
|---|---|
| **脚本猫安装（国内推荐）** | 前往 [ScriptCat 脚本页](https://scriptcat.org/zh-CN/script-show-page/9769) 一键安装并自动更新 |
| **GitHub Raw 直装** | 点击 [dist/main.user.js](https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js) 由脚本管理器直接安装 |
| **本地导入** | 下载仓库后，在脚本管理器中导入 [`dist/main.user.js`](https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/dist/main.user.js) |

安装完成后：

1. 登录 `https://www.tsinghuaelt.com/course_center/my_course`，进入课程点击 **课程学习 → 继续学习**。
2. 进入课程学习阅读器后，右上角悬浮窗自动展开并显示课程模式与页码。
3. 勾选需要的题型，点击「**做当前页**」或「**开始全自动**」即可。

> [!WARNING]
> Edge / Chrome 会在窗口最小化或标签页切后台后休眠页面并冻结定时器。自动挂课时请**保持标签页活跃**，或将 `www.tsinghuaelt.com` 加入浏览器「永不休眠的站点」。

## 📖 云端题库与共建

脚本配套维护独立的静态云端题库仓库：**[Panda35064/TsingHuaELT-QuestionBank](https://github.com/Panda35064/TsingHuaELT-QuestionBank)**（按清华社全站统一教程 ID `parentId` 索引，仅存题目 ID 与答案映射，不含课文原文与隐私信息）：

- **开箱即用**：默认启用「**题库模式**」，进入课程后自动通过国内多源镜像（`gh-proxy` → `jsDelivr` → `GitHub Raw`）拉取对应教程题库并缓存，命中直接 **1 次提交满分**（省去 3 次试错，请求量降 75%）；若当前教材暂未收录或个别新题未命中，自动无缝回退「试错模式」补答。
- **导出与本地导入**：在已刷完的课程页点击面板「**导出题库**」（纯只读 `GET` 扫描，不触发限频）可下载 `<bookId>.json`；在其他账号点击「**导入JSON**」即可本地立即生效。
- **欢迎共建新教材**：如果你手头有未收录教材的导出文件，欢迎前往 [TsingHuaELT-QuestionBank](https://github.com/Panda35064/TsingHuaELT-QuestionBank) 提交 Pull Request 或 Issue 补充！

## 📚 详细文档

| 文档 | 内容 |
|---|---|
| [云端题库仓库](https://github.com/Panda35064/TsingHuaELT-QuestionBank) | 已收录教材索引、题库 JSON 格式规范与新教材贡献合并指南 |
| [使用指南与题型支持](https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/guide.md) | 面板配置项说明、全部 24 种支持题型一览与详细常见问题 |
| [技术细节与开发文档](https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/technical.md) | 项目结构、新版适配与免麦评测原理、源码构建方式与更新记录 |

## ❓ 常见速查

- **口语题需要麦克风吗？** 不需要，新版已内置免麦克风直连语音评测。
- **提示「触发限频(429)」怎么办？** 无需手动操作，脚本会自动倒计时等待并继续运行。
- **填空结果前显示 `(1)`、`(11)`？** 这是网站自带的题号渲染样式，实际提交内容不含序号且满分判对。

更多说明见 [使用指南与题型支持](https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/guide.md)。

## 🙏 致谢

- **[lcandy2/TsingHuaELT-Workflow](https://github.com/lcandy2/TsingHuaELT-Workflow)** —— 上游原仓库，本仓库在其基础上重构适配新版清华社英语在线。
- 早期原脚本与历史贡献者：[@hyun](https://greasyfork.org/zh-CN/users/718868-hyun)、[@Atarsei](https://greasyfork.org/zh-CN/users/885971-atarsei)、[@paleblue111](https://greasyfork.org/zh-CN/users/916139-paleblue111)、[@amitopia](https://greasyfork.org/zh-CN/users/918781-amitopia)、[@mfac](https://greasyfork.org/zh-CN/users/966066-mfac)。

> 本项目为**非官方**第三方脚本，与清华大学出版社及清华社英语在线官方无关。

## 📄 License

GPL-3.0，见 [LICENSE](https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/LICENSE)。

<div align="center">

如果这个项目对你有帮助，欢迎点一个 Star ⭐

</div>
