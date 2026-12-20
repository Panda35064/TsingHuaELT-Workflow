# 清华社英语在线 - 自动答题与学习助手（v0.5.0 新版适配）

[![Version](https://img.shields.io/badge/version-0.5.0-blue.svg)](https://github.com/Panda35064/TsingHuaELT-Workflow)
[![Author](https://img.shields.io/badge/author-Panda君-orange.svg)](https://github.com/Panda35064)
[![License](https://img.shields.io/badge/license-GPL--3.0-green.svg)](./LICENSE)

[一键安装脚本（GitHub Raw）](https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js) | [项目仓库](https://github.com/Panda35064/TsingHuaELT-Workflow) | [上游原仓库](https://github.com/lcandy2/TsingHuaELT-Workflow)

> 适用于最新版 **清华社英语在线**（`https://www.tsinghuaelt.com/course_center/my_course` → 新版课程学习阅读器 `/course_center/reader/...`），同时保留旧版视听说页面兼容能力。
>
> 本仓库基于 [lcandy2/TsingHuaELT-Workflow](https://github.com/lcandy2/TsingHuaELT-Workflow) 深度重构与适配，解决原脚本在新版 Vue 3 课程学习页面完全失效、面板不显示及无法答题的问题。

---

## 核心特性

- **全面适配新版 Vue 3 架构**：直接对接新版 `zhjyapi.tsinghuaelt.com/elt-user` 接口与 SPA 路由切换，自动识别课程模式（自由模式 / 闯关模式）与当前章节页码。
- **零外部 CDN 依赖**：移除已失效的 `cdn.staticfile.org` jQuery `@require`，悬浮面板纯原生 JS/CSS 实现，开箱即用。
- **全题型覆盖（24 种题型 + 组合题）**：支持客观题、主观题、复合题 / 阅读理解混合子题，以及音视频 / 文本 / 双语学习页进度上报。
- **自适应试错拿满分**：默认试错次数 `0`（自动读取课程 `errorNumShow` 显答阈值），自动试错获取标准答案并解析后端判分字段（`val`）二次提交至 100% 正确率。
- **免麦克风自动口语评测**：内置驰声（Chivox）WebSocket 直连引擎，无需外接麦克风或浏览器录音授权：
  - **跟读 / 单词朗读 / 角色扮演**：自动拉取题目官方示范音频并解码为 16kHz WAV 送评（高分过关）。
  - **口语简答**：优先使用题目附带音频；无附带音频时自动使用内置英语朗读音频送评。
- **防风控与自动容错**：
  - 内置平台 **3 秒防重复提交冷却**保护，避免频繁提交报错。
  - 自动检测 **HTTP / 429 限频**，倒计时 65 秒后无缝恢复继续答题。
  - 自动维持页面活跃状态并上报学习时长。

---

## 安装与使用

### 1. 安装脚本管理器
在浏览器中安装 [Tampermonkey（篡改猴）](https://www.tampermonkey.net/) 或 [ScriptCat（脚本猫）](https://scriptcat.org/)。

### 2. 安装用户脚本
- **方式 A（在线安装）**：点击 [dist/main.user.js（Raw 直链）](https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js) 直接安装。
- **方式 B（本地导入）**：克隆或下载本仓库后，在脚本管理器中新建/导入本地的 [`dist/main.user.js`](./dist/main.user.js)。

### 3. 开始学习与答题
1. 登录 `https://www.tsinghuaelt.com/course_center/my_course`，进入目标课程并点击 **课程学习** → **继续学习**。
2. 在课程列表页，悬浮面板会自动折叠为右上角小胶囊以免遮挡页面；进入阅读器（`/course_center/reader/...`）后自动展开，并显示课程模式、显答阈值与页码（例如 `自由模式 · 错3次显答 · 页 3/210`）。
3. 勾选需要自动处理的题型与设置：
   - **做当前页**：完成当前章节的全部学习块与题目，完成后自动刷新视图显示绿色正确状态。
   - **开始全自动 / 停止**：自动切换为“翻页”阅读模式，按设定挂机延时逐页完成并自动翻页；随时可点击 **停止** 安全中止。

### 面板设置说明
| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| 自动试错获取答案 | 开启 | 客观题按课程显答次数先试错拿标准答案再提交满分；主观题若平台返回参考答案则自动二次填入 |
| 自动语音评测（免麦克风） | 开启 | 口语题自动走 Chivox 语音评测并上传评测音频与分数 |
| 未勾选题型停止 | 关闭 | 开启后，全自动模式下遇到未勾选的题型将暂停等待人工处理 |
| 重做已完成题目 | 关闭 | 开启后，对已提交且全对的题目也会重新作答 |
| 每页挂机 (ms) | `5000` | 全自动模式下每页完成后的停留时长（增加有效学时并降低触发限频概率） |
| 试错次数 (0=自动) | `0` | `0` 表示自动按课程 `errorNumShow` 试错；也可手动指定 `1~6` 次 |

---

## 支持题型一览

已完整适配新版平台全部 24 种题型与非习题学习块：

| 面板勾选项 | 对应新版题型 | 处理方式 |
| --- | --- | --- |
| 单项选择 | `choice_single` | 自动试错获取标准答案后提交满分 |
| 多项选择 | `choice_multiple` | 自动试错获取标准答案后提交满分 |
| 判断题 | `judge_basic`、`judge_advanced` | 客观题试错拿满分；主观判断自动提交 |
| 填空/选词 | `fill_base`、`fill_dialog`、`fill_word_selection`、`fill_mchoosen` | 自动解析标准答案候选集 `val`（含选项映射），精准提交满分 |
| 下拉选择 | `matching_imagedropdown`、`matching_paragraphdropdown` | 自动试错获取标准选项 ID 后提交满分 |
| 拖拽匹配 | `matching_onetoonedrag`、`matching_onetomanydrag`、`matching_dragfillblank` | 无需模拟鼠标拖拽，直接按接口结构试错并提交满分 |
| 改错题 | `correction_error` | 自动试错获取错误词与正确词映射后提交满分 |
| 图填/写作 | `fill_image`、`essay_writing`、`essay_translate`、`essay_questions_answers` | 客观图填试错拿满分；主观题自动作答并优先套用参考答案 |
| 跟读/口语 | `oral_follow_along`、`oral_vocabulary_learning`、`oral_simple_speak` | 免麦克风直连驰声语音评测并提交真实音频 URL 与高分成绩 |
| 角色扮演 | `oral_roleplay` | 自动选择台词最少的角色，逐句免麦评测并提交 |
| 音视频/文本 | 文本、双语学习页、附件、音频、视频、音视频文章页 | 自动静音推进媒体进度并上报学习内容记录 |
| 复合/阅读理解 | `combined_basic`、`combined_read_comprehension` | 自动展平全部子题，支持客观/主观/口语混合题型统一提交 |

---

## 本地开发与构建

```bash
# 克隆仓库
git clone https://github.com/Panda35064/TsingHuaELT-Workflow.git
cd TsingHuaELT-Workflow

# 安装依赖（webpack-userscript 2.x 与 webpack 5 需加 --legacy-peer-deps）
npm install --legacy-peer-deps

# 构建油猴脚本
npm run build
```

构建完成后会在 `dist/` 目录生成：
- [`dist/main.user.js`](./dist/main.user.js)：完整可安装用户脚本
- [`dist/main.meta.js`](./dist/main.meta.js)：脚本元信息

### 目录结构
```text
src/
├── wk_v2.js                    # 入口文件、悬浮面板 UI、SPA 路由感知与自动循环调度
├── new_solver.js               # 新版全部 24 种题型求解器、媒体处理与翻页控制
├── elt_api.js                  # 新版 API 客户端、429/防重提交重试、免麦 Chivox 语音引擎
├── hook.js                     # 被动 XHR/WebSocket 捕获与旧版兼容 Hook
├── config.js                   # 默认配置、延时策略与旧版配置自动迁移
├── utils.js                    # 文本清洗、随机词库与通用工具
├── topic_dom.js                # 旧版 Angular 页面 DOM 操作兼容模块
└── assets/
    ├── yun.css.txt             # 新版悬浮窗样式
    └── oral_fallback_b64.txt   # 口语简答无附带音频时的内置英语朗读音频
```

---

## 常见问题

**1. 口语题提示失败或没有麦克风怎么办？**
新版课程学习页已内置免麦克风 Chivox 直连评测引擎，**不需要**外接麦克风或授予浏览器录音权限。若访问的是极少数旧版课程页且遇到录音异常，请插入麦克风/耳机后重试。

**2. 运行时出现“触发限频(429)”或“防重复提交冷却”？**
这是清华社后端的正常保护机制（3 秒内防重复提交 + 每分钟高频限流）。脚本会自动倒计时等待并在冷却结束后继续运行，无需手动刷新；也可以适当调大面板中的 **每页挂机 (ms)**。

**3. 浏览器最小化或切到后台后，脚本变慢甚至暂停？**
Edge / Chrome 会在标签页处于后台或最小化数分钟后冻结定时器与网络回调。挂课时建议保持窗口不最小化，或在浏览器设置中将 `www.tsinghuaelt.com` 加入 **“永不休眠的站点”**。

**4. 闯关模式（Breakthrough）支持吗？**
支持。脚本会自动读取课程 `learnMode`；在闯关模式下，完成每页习题后会自动刷新闯关状态解锁下一关，若勾选重做也会先调用重闯接口。

**5. 使用脚本有风险吗？**
本项目仅供学习研究前端自动化与浏览器脚本开发技术使用，请合理设置每页挂机延时并遵守所在学校与平台规范，使用风险由使用者自行承担。

---

## 更新记录

### v0.5.0
1. 全面适配最新版清华社英语在线（`/course_center/my_course` → `/course_center/reader/...` Vue 3 SPA）。
2. 移除已失效的 `cdn.staticfile.org` jQuery 依赖，重写原生悬浮窗并支持 SPA 路由切换自动折叠/展开。
3. 接入 `zhjyapi.tsinghuaelt.com/elt-user` 新版接口，完整覆盖全部 24 种题型、组合题及自由/闯关双模式。
4. 新增免麦克风 Chivox WebSocket 语音评测引擎，自动完成跟读、单词、角色扮演与口语简答。
5. 试错次数默认设为 `0` 自动读取课程 `errorNumShow`，内置 3 秒防重复提交冷却与 429 限频 65 秒倒计时自动重试。
6. 保留旧版 Angular 视听说页面的兼容能力。

### 历史版本（上游）
- **v0.4.8**：增加“重做已完成题目”功能，优化进度提示
- **v0.4.7**：增加进度显示
- **v0.4.6**：增加试错次数支持
- **v0.4.5**：同步 Atarsei 修改版代码，修复用户界面不弹出
- **v0.4.4**：解决语音获取跨域问题，提高托块题正确率，新增多选题支持
- **v0.4.3**：语音分块发送修复失败问题，支持窗口拖动

---

## 鸣谢

感谢上游项目 [lcandy2/TsingHuaELT-Workflow](https://github.com/lcandy2/TsingHuaELT-Workflow) 及所有早期贡献者：
[@lcandy2](https://github.com/lcandy2) · [@hyun](https://greasyfork.org/zh-CN/users/718868-hyun) · [@Atarsei](https://greasyfork.org/zh-CN/users/885971-atarsei) · [@paleblue111](https://greasyfork.org/zh-CN/users/916139-paleblue111) · [@amitopia](https://greasyfork.org/zh-CN/users/918781-amitopia) · [@mfac](https://greasyfork.org/zh-CN/users/966066-mfac)
