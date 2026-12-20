<div align="center">

# TsingHuaELT Workflow

**适配最新版清华社英语在线的全题型自动答题与学习助手**

全 24 种题型 ｜ 免麦口语评测 ｜ 零外部 CDN 依赖 ｜ 开箱即用

<a href="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js"><img src="https://img.shields.io/badge/%E7%89%88%E6%9C%AC-v0.5.0-76bad9"></a>
<img src="https://img.shields.io/badge/Tampermonkey-%2F%20ScriptCat-00485B?logo=tampermonkey&logoColor=white">
<img src="https://img.shields.io/badge/Webpack-5-8DD6F9?logo=webpack&logoColor=black">
<img src="https://img.shields.io/badge/%E4%BD%9C%E8%80%85-Panda%E5%90%9B-76bad9">
<a href="LICENSE"><img src="https://img.shields.io/github/license/Panda35064/TsingHuaELT-Workflow?color=76bad9"></a>

<a href="https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js">一键安装</a> ｜
<a href="https://github.com/Panda35064/TsingHuaELT-Workflow/issues">问题提交</a> ｜
<a href="https://github.com/lcandy2/TsingHuaELT-Workflow">上游仓库</a>

</div>

> [!NOTE]
> 本仓库针对新版 **清华社英语在线**（`https://www.tsinghuaelt.com/course_center/my_course` → `/course_center/reader/...` Vue 3 架构）进行了全面重写，同时保留对旧版 Angular 视听说页面的兼容。
>
> 仅供学习与研究浏览器用户脚本开发技术使用，请合理设置每页挂机延时并遵守所在学校与平台规范。

**TsingHuaELT Workflow** 直接对接新版课程学习阅读器的接口与语音评测链路：

1. 通过被动拦截与 SPA 路由感知自动识别课程模式（自由 / 闯关）、显答阈值（`errorNumShow`）和当前章节；
2. 针对全部 **24 种新版题型**与组合题，按接口数据结构自动试错获取标准答案，再以判分候选集二次提交至 100% 正确率；
3. 内置驰声（Chivox）WebSocket 免麦语音评测引擎，无需麦克风即可完成跟读、单词、角色扮演与口语简答。

## ✨ 主要功能

1. 🧩 **全题型覆盖**：完整支持新版全部 24 种题型、混合子题（复合题 / 阅读理解）及音视频 / 文本 / 双语学习页上报。
2. 🎯 **自适应试错满分**：默认 `loop = 0` 自动读取课程 `errorNumShow`，拿齐标准答案后自动提满分，支持 `val` 多候选答案解析。
3. 🎙️ **免麦克风口语评测**：跟读、单词朗读、角色扮演自动拉取官方示范音频转 16kHz WAV 直连驰声评测；口语简答支持题目自带音频或内置英语音频送评。
4. 🔄 **双模式运行**：支持「做当前页」（完成后自动刷新 UI 回显绿勾）与「开始全自动」（自动切翻页模式、逐页挂机推进、随时安全停止）。
5. 🛡️ **防风控与自动容错**：内置平台 **3 秒防重复提交冷却**保护与 **HTTP / 429 限频 65 秒倒计时自动续跑**。
6. 🪶 **零外部 CDN 依赖**：移除已失效的 `cdn.staticfile.org` jQuery 依赖，原生 JS/CSS 悬浮窗在课程列表页自动折叠、进入阅读器自动展开。
7. ⏱️ **学时保活**：挂机等待期间持续维持页面活跃并上报学习记录与学习时长。
8. ♻️ **旧版兼容**：仍保留旧版 Angular 视听说页面的兼容执行逻辑。

## 📦 安装方式

需配合浏览器用户脚本管理器使用，推荐 [Tampermonkey](https://www.tampermonkey.net/) 或 [ScriptCat](https://scriptcat.org/)。

| 方式 | 说明 |
|---|---|
| **在线安装（推荐）** | 点击 [dist/main.user.js（GitHub Raw）](https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js) 由脚本管理器自动识别安装 |
| **本地导入** | 克隆或下载仓库后，将 [`dist/main.user.js`](dist/main.user.js) 导入脚本管理器并保存启用 |

> [!TIP]
> 如果直接打开 GitHub Raw 较慢，可先克隆仓库到本地导入 `dist/main.user.js`，或直接执行 `npm run build` 本地构建。

## 🚀 快速开始

1. 登录 `https://www.tsinghuaelt.com/course_center/my_course`，进入目标课程点击 **课程学习 → 继续学习**。
2. 在“我的课程”页面，悬浮窗默认折叠为右上角小胶囊以免遮挡；进入阅读器（`/course_center/reader/...`）后自动展开，并展示课程模式、显答次数与当前页码（如 `自由模式 · 错3次显答 · 页 3/210`）。
3. 按需勾选要处理的题型后，点「**做当前页**」或「**开始全自动**」。

其他行为：

- **自动切翻页模式**：点「开始全自动」时，如处于流式滚动阅读会自动切到「翻页」模式以便逐页推进。
- **已完成题目自动跳过**：默认跳过已提交且客观题全对的题目；需要重刷时勾选「重做已完成题目」。
- **支持自由拖动与折叠**：拖动标题栏可调整面板位置，点 `—` / `+` 折叠或展开。

> [!WARNING]
> Edge / Chrome 会在窗口最小化或标签页切到后台数分钟后休眠页面并冻结定时器。自动挂课时请**保持标签页活跃**，或在浏览器设置中将 `www.tsinghuaelt.com` 加入「永不休眠的站点」。

## ⚙️ 面板配置

配置自动保存在脚本管理器存储中（支持从旧版 v0.4.x 自动迁移），点击面板「保存」持久化、「重置」恢复默认。

| 配置项 | 默认值 | 说明 |
|---|---|---|
| 自动试错获取答案 | `开启` | 客观题先试错获取标准答案再提交满分；主观题若返回参考答案则自动二次填入 |
| 自动语音评测（免麦克风） | `开启` | 口语题自动走 Chivox 引擎评测并提交真实音频 URL 与成绩 |
| 未勾选题型停止 | `关闭` | 全自动模式下遇到未勾选的题型时暂停，等待人工处理 |
| 重做已完成题目 | `关闭` | 对已完成题目强制重新提交（闯关模式下会自动先触发重闯） |
| 每页挂机 (ms) | `5000` | 每页完成后的停留时长，用于积累学时并降低触发 429 限频概率 |
| 试错次数 (0=自动) | `0` | `0` 表示自动按课程 `errorNumShow` 试错；也可手动指定 `1`–`6` 次 |

## 📝 支持题型

| 面板勾选项 | 对应新版题型 | 处理策略 |
|---|---|---|
| 单项选择 | `choice_single` | 自动试错获取标准答案并提交满分 |
| 多项选择 | `choice_multiple` | 自动试错获取标准答案并提交满分 |
| 判断题 | `judge_basic`、`judge_advanced` | 客观判断试错满分；主观判断自动作答 |
| 填空/选词 | `fill_base`、`fill_dialog`、`fill_word_selection`、`fill_mchoosen` | 优先解析后端判分候选集 `val`（含选项 ID 映射）提交满分 |
| 下拉选择 | `matching_imagedropdown`、`matching_paragraphdropdown` | 自动试错获取标准选项 ID 并提交满分 |
| 拖拽匹配 | `matching_onetoonedrag`、`matching_onetomanydrag`、`matching_dragfillblank` | 无需模拟鼠标拖拽，按接口结构试错并提交满分 |
| 改错题 | `correction_error` | 自动试错获取 `error / right` 映射后提交满分 |
| 图填/写作 | `fill_image`、`essay_writing`、`essay_translate`、`essay_questions_answers` | 客观图填试错满分；主观题自动作答并优先套用参考答案 |
| 跟读/口语 | `oral_follow_along`、`oral_vocabulary_learning`、`oral_simple_speak` | 免麦直连驰声语音评测，提交真实评测音频与高分 |
| 角色扮演 | `oral_roleplay` | 自动选择台词最少的角色，逐句免麦评测并提交 |
| 音视频/文本 | 文本、双语学习页、附件、音频、视频、音视频文章页 | 静音推进媒体进度并上报学习内容记录 |
| 复合/阅读理解 | `combined_basic`、`combined_read_comprehension` | 自动展平所有子题，统一支持客观 / 主观 / 口语混合题型 |

## 🧱 项目结构

```text
src/
  wk_v2.js                    入口文件、原生悬浮面板、SPA 路由监听与循环调度
  new_solver.js               新版 24 种题型求解器、媒体记录与翻页控制
  elt_api.js                  新版 API 客户端、防重复提交/429 重试、Chivox 语音引擎
  hook.js                     被动 XHR / WebSocket 捕获与旧版兼容 Hook
  config.js                   默认配置、延时策略与旧版配置自动迁移
  utils.js                    HTML 清洗、随机词库与通用工具
  topic_dom.js                旧版 Angular 页面 DOM 操作兼容模块
  assets/
    yun.css.txt               悬浮面板样式
    oral_fallback_b64.txt     口语简答无自带音频时的内置英语语音
dist/
  main.user.js                构建输出的可安装用户脚本
  main.meta.js                用户脚本元信息
webpack.config.js             Webpack 5 + webpack-userscript 构建配置
```

## 🔖 适配范围与机制说明

当前版本基于新版 **清华社英语在线**（`zhjyapi.tsinghuaelt.com/elt-user` + Vue 3 阅读器）实测验证通过，涵盖自由模式与闯关模式：

- **提交冷却与 429 限频**：平台接口存在约 3 秒的防重复提交锁（`请勿重复提交，请稍后重试`）以及高频提交的 1 分钟 `429` 限流。脚本默认提交间隔为 `3.3s–4.4s`，触发冷却自动等待 4 秒重试，触发 `429` 自动倒计时 65 秒恢复。
- **关于填空结果前的 `(1)`、`(11)` 序号**：这是新版网页渲染“已作答结果”时自带的题号标签（用于对应下方 `Key` 栏），脚本实际提交的只是纯答案文本，不会附带序号。

## ❓ 常见问题

**口语题需要插麦克风或授予录音权限吗？**
不需要。新版课程学习页已内置免麦克风 Chivox 直连评测引擎；仅在访问旧版视听说页面时才可能依赖本地音频设备。

**提示「触发限频(429)」或「防重复提交冷却」怎么办？**
无需手动刷新或停止，脚本会在状态栏倒计时并自动继续执行；日常全自动挂课建议保持「每页挂机」在 `5000ms` 以上。

**浏览器切后台后脚本停在某一页不动了？**
通常是浏览器省电/标签页休眠冻结了定时器。回到该标签页即可恢复，建议把 `www.tsinghuaelt.com` 加入浏览器「永不休眠的站点」。

**面板在“我的课程”页面为什么缩成了一小条？**
为了不遮挡选课列表，面板在非阅读器页面会自动折叠；点击「课程学习 → 继续学习」进入教材阅读器后会自动展开，也可以手动点 `+` 展开。

## 🛠️ 从源码构建

需要 **Node.js 18+**。由于 `webpack-userscript@2.x` 对 `webpack` 的 peerDependency 声明较旧，使用 `npm` 安装时请加上 `--legacy-peer-deps`：

```powershell
git clone https://github.com/Panda35064/TsingHuaELT-Workflow.git
cd TsingHuaELT-Workflow

npm install --legacy-peer-deps
npm run build
```

构建产物输出至 `dist/main.user.js` 与 `dist/main.meta.js`。

## 📋 更新记录

### v0.5.0
1. 全面适配最新版清华社英语在线（`/course_center/my_course` → `/course_center/reader/...` Vue 3 SPA）。
2. 移除失效的 `cdn.staticfile.org` jQuery 依赖，重写原生悬浮窗并支持 SPA 路由切换自动折叠/展开。
3. 接入 `zhjyapi.tsinghuaelt.com/elt-user` 接口，覆盖全部 24 种题型、混合组合题及自由 / 闯关双模式。
4. 新增免麦克风 Chivox WebSocket 语音评测引擎，覆盖跟读、单词、角色扮演与口语简答。
5. 默认 `loop = 0` 自动适配课程 `errorNumShow`，新增 3 秒防重复提交冷却与 `429` 限频 65 秒自动重试。
6. 保留旧版 Angular 视听说页面兼容逻辑。

<details>
<summary>查看上游历史版本（v0.4.3 – v0.4.8）</summary>

- **v0.4.8**：增加「重做已完成题目」功能，优化进度提示
- **v0.4.7**：增加进度显示
- **v0.4.6**：增加试错次数支持
- **v0.4.5**：同步 Atarsei 修改版代码，修复用户界面不弹出
- **v0.4.4**：解决语音获取跨域问题，提高托块题正确率，新增多选题支持
- **v0.4.3**：语音分块发送修复失败问题，支持窗口拖动

</details>

## 🙏 致谢

- **[lcandy2/TsingHuaELT-Workflow](https://github.com/lcandy2/TsingHuaELT-Workflow)** —— 本项目的上游仓库。本仓库在其基础上完成新版清华社英语在线（Vue 3 架构）的全面重构与适配。
- 早期原脚本与历史贡献者：[@hyun](https://greasyfork.org/zh-CN/users/718868-hyun)、[@Atarsei](https://greasyfork.org/zh-CN/users/885971-atarsei)、[@paleblue111](https://greasyfork.org/zh-CN/users/916139-paleblue111)、[@amitopia](https://greasyfork.org/zh-CN/users/918781-amitopia)、[@mfac](https://greasyfork.org/zh-CN/users/966066-mfac)。

> 本项目为**非官方**第三方脚本，与清华大学出版社及清华社英语在线官方无关。

## 📄 License

GPL-3.0，见 [LICENSE](LICENSE)。

<div align="center">

如果这个项目对你有帮助，欢迎点一个 Star ⭐

</div>
