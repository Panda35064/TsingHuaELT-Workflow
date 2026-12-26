<div align="center">

<img src="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/docs/logo.png" width="128" alt="TsingHuaELT Workflow">

# TsingHuaELT Workflow

**适配最新版清华社英语在线的课程学习与作业助手**

全题型适配 ｜ 分层题库 ｜ AI 智能补答 ｜ 免麦口语评测 ｜ 草稿保护

<a href="https://scriptcat.org/zh-CN/script-show-page/9769"><img src="https://img.shields.io/badge/ScriptCat-9769-76bad9"></a>
<a href="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js"><img src="https://img.shields.io/badge/%E7%89%88%E6%9C%AC-v0.7.11-76bad9"></a>
<img src="https://img.shields.io/badge/Tampermonkey-%2F%20ScriptCat-00485B?logo=tampermonkey&logoColor=white">
<img src="https://img.shields.io/badge/%E4%BD%9C%E8%80%85-Panda%E5%90%9B%20%2F%20yu%E8%AE%A8%E5%8E%8C%E6%95%B2%E4%BB%A3%E7%A0%81-76bad9">
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/LICENSE"><img src="https://img.shields.io/github/license/Panda35064/TsingHuaELT-Workflow?color=76bad9"></a>

<a href="https://scriptcat.org/zh-CN/script-show-page/9769">脚本猫安装</a> ｜
<a href="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js">GitHub 直装</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-QuestionBank">云端题库</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/homework/README.md">作业助手说明</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/guide.md">使用指南</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/docs/technical.md">技术文档</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/issues">问题提交</a>

</div>

> [!NOTE]
> 主线脚本（**v0.7.11**）已统一整合 **课程学习** 与 **作业助手**，全面适配最新版 **清华社英语在线**（`www.tsinghuaelt.com` 与 `ks.izhixue.cn`）。仅供学习研究浏览器脚本技术使用，请理性使用。

## ✨ 主要功能

1. 🧩 **课程全题型支持**：覆盖新版全部 24 种题型、复合/阅读理解混合子题，以及音视频/文本学习记录上报。
2. 📝 **作业助手与草稿保护**：新增作业答题页适配，支持「仅查命中」「只读检查」「清空非口语草稿（自动备份可恢复）」与待核对项标记，默认手动交卷、保护已有草稿。
3. 🎯 **分层题库匹配**：优先查询 **本地题库 → 云端题库 → 平台已有答案**，支持教程 ID 自动推断与内容指纹双重校验，并支持只读导出整书题库 JSON。
4. 🤖 **可选 AI 智能补答**：未命中题库时可按需接入 DeepSeek、OpenAI、千问、豆包、智谱、Gemini、Groq、硅基流动、OpenRouter 等兼容接口，自动处理文字、配图与音视频转写。
5. 🎙️ **免麦口语评测**：内置驰声语音评测，无需麦克风即可完成跟读、单词、角色扮演与口语简答。
6. 🛡️ **防风控与中断安全**：内置冷却控速、`429` 限频自动续跑与任务中断保护，支持单页 / 全自动双模式。

## 📦 安装与快速开始

需配合 [ScriptCat（脚本猫）](https://scriptcat.org/) 或 [Tampermonkey（篡改猴）](https://www.tampermonkey.net/) 使用：

| 方式 | 操作 |
|---|---|
| **脚本猫安装（国内推荐）** | 前往 [ScriptCat 脚本页](https://scriptcat.org/zh-CN/script-show-page/9769) 一键安装并自动更新 |
| **GitHub Raw 直装** | 点击 [dist/main.user.js](https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js) 由脚本管理器直接安装 |
| **本地导入** | 下载仓库后，在脚本管理器中导入 [`dist/main.user.js`](https://github.com/Panda35064/TsingHuaELT-Workflow/blob/main/dist/main.user.js) |

> [!TIP]
> 从旧版 `0.6.x` 升级后，若管理器中同时出现「自动答题 (新版适配)」与「自动答题 + 作业助手」，请**停用或删除旧版**，仅保留 **v0.7.9**。

快速上手：

- **课程学习**：登录 `https://www.tsinghuaelt.com/course_center/my_course` → **课程学习 → 继续学习**，在右上角悬浮窗勾选所需题型，点击「**做当前页**」「**开始全自动**」或「**扫描错题重答**」。
- **作业辅助**：打开新版作业答题页，先点击「**仅查命中**」或「**只读检查**」查看题库覆盖情况，确认交卷设置后再点击「**作答并保存**」。详细配置与 AI 接口说明见 [作业助手说明](./homework/README.md)。

> [!WARNING]
> Edge / Chrome 会在窗口最小化或标签页切后台后休眠页面并冻结定时器。自动挂课时请**保持标签页活跃**，或将 `www.tsinghuaelt.com` 加入浏览器「永不休眠的站点」。

## 📖 云端题库与共建

配套静态云端题库仓库：**[Panda35064/TsingHuaELT-QuestionBank](https://github.com/Panda35064/TsingHuaELT-QuestionBank)**（按清华社全站统一教程 ID `parentId` 索引，仅存题目 ID 与答案映射，不含课文原文与隐私信息）：

- **开箱即用**：默认启用题库查询，进入课程或作业页后自动拉取对应教程题库并缓存（可通过面板「导入JSON / 查找教程」手动指定教材）。
- **导出与本地导入**：在已刷完的课程页点击「**导出题库**」（纯只读 `GET` 扫描，不触发限频）可下载 `<bookId>.json`，也可在其他账号中本地导入使用。
- **欢迎共建新教材**：有未收录教材的导出文件时，欢迎前往 [TsingHuaELT-QuestionBank](https://github.com/Panda35064/TsingHuaELT-QuestionBank) 提交 PR 或 Issue。

## 📚 详细文档

| 文档 | 内容 |
|---|---|
| [作业助手 v0.7.9 说明](./homework/README.md) | 作业题库覆盖检查、作答优先级、AI 与音视频转写接口表、草稿备份与恢复 |
| [离线测试说明](./homework/homework-tests) | 作业助手离线单元测试与模拟服务验证 |
| [云端题库仓库](https://github.com/Panda35064/TsingHuaELT-QuestionBank) | 已收录教材索引、题库 JSON 格式规范与贡献指南 |
| [使用指南与题型支持](./docs/guide.md) | 课程面板配置项说明、全部 24 种支持题型一览与常见问题 |
| [技术细节与开发文档](./docs/technical.md) | 课程版适配原理、免麦评测架构、历史更新记录 |

## ❓ 常见速查

- **升级后没看到作业助手？** 确认只启用了 **v0.7.9**（旧版 `0.6.x` 仅支持课程学习），刷新作业页即可。
- **口语题需要麦克风吗？** 不需要，已内置免麦克风直连语音评测。
- **提示「触发限频(429)」怎么办？** 无需手动操作，脚本会自动倒计时等待并继续运行。
- **填空结果前显示 `(1)`、`(11)`？** 这是网站自带的题号渲染样式，是否判对以平台回执为准。

## 🙏 致谢

- **[yu讨厌敲代码](https://github.com/Panda35064/TsingHuaELT-Workflow/pulls)** —— 贡献作业助手 **v0.7.9** 核心功能、多服务 AI 补答与离线测试。
- **[lcandy2/TsingHuaELT-Workflow](https://github.com/lcandy2/TsingHuaELT-Workflow)** —— 上游原仓库，本仓库在其基础上重构适配新版清华社英语在线。
- 早期原脚本与历史贡献者：[@hyun](https://greasyfork.org/zh-CN/users/718868-hyun)、[@Atarsei](https://greasyfork.org/zh-CN/users/885971-atarsei)、[@paleblue111](https://greasyfork.org/zh-CN/users/916139-paleblue111)、[@amitopia](https://greasyfork.org/zh-CN/users/918781-amitopia)、[@mfac](https://greasyfork.org/zh-CN/users/966066-mfac)。

> 本项目为**非官方**第三方脚本，与清华大学出版社及清华社英语在线官方无关。

## 📄 License

GPL-3.0，见 [LICENSE](./LICENSE)。

<div align="center">

如果这个项目对你有帮助，欢迎点一个 Star ⭐

</div>
