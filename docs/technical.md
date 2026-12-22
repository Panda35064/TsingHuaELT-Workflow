# 技术细节与开发文档

> 返回主说明：[README.md](../README.md)

## 🧱 项目结构

```text
src/
  wk_v2.js                    入口文件、原生悬浮面板、SPA 路由监听与循环调度
  new_solver.js               新版 24 种题型求解器、整书导出、媒体记录与翻页控制
  question_bank.js            统一教程 ID 识别、GitHub 多源题库拉取、本地导入与指纹兜底匹配
  elt_api.js                  新版 API 客户端、冷却/限频重试与 Chivox 语音评测引擎
  hook.js                     被动 XHR / WebSocket 捕获与旧版兼容 Hook
  config.js                   默认配置、延时策略与旧版配置自动迁移
  utils.js                    HTML 清洗、随机词库与通用工具
  topic_dom.js                旧版 Angular 页面 DOM 操作兼容模块
  assets/
    yun.css.txt               悬浮面板样式
    oral_fallback_b64.txt     口语简答无自带音频时的内置英语朗读语音
dist/
  main.user.js                构建输出的可安装用户脚本
  main.meta.js                用户脚本元信息
webpack.config.js             Webpack 5 + webpack-userscript 构建配置
```

## 🔬 适配架构与核心原理

新版清华社英语在线已重构为 **Vue 3 + Vite + Ant Design Vue 4** 单页应用（`/course_center/reader/student_course/{courseId}`），后端接口迁移至 `https://zhjyapi.tsinghuaelt.com/elt-user`。

### 1. 接口与认证机制
- 鉴权请求头自动从 `localStorage`（`elt-user-token` / `eltUserToken` / `tsinghuaelt-client-trace`）及被动 XHR 拦截缓存中读取，不依赖旧版 `/tsenglish/*` 接口与外部 jQuery CDN。
- 监听 `history.pushState` / `replaceState` / `popstate` 与页面状态，实现 SPA 路由切换后的面板自动折叠/展开与课程信息刷新。

### 2. 客观题试错与判分候选解析
- 自动读取课程详情中的 `learnMode`（自由 / 闯关）与 `errorNumShow`（错 N 次显示答案）。
- 试错提交达到显答阈值后，自动从提交响应或回显接口提取标准答案；对于多候选填空题，优先解析后端判分字段 `val`（分号 `;` 分隔），避开仅用于前端展示的 `standardAnswer`（可能包含 `/` 拼接多个候选）导致的误判。

### 3. 免麦克风 Chivox 语音评测
- 通过 `/chivox/sign` 获取临时签名，直接建立到 `wss://cloud.chivox.com` 的 WebSocket 连接（脚本内部 WS 连接通过 `bypassWebSocket` 标记跳过旧版 Hook 拦截）。
- 支持 `en.word.score`、`en.sent.score`、`en.pred.score` 与 `en.asr.rec` 四种内核：
  - **跟读 / 单词 / 角色扮演**：下载题目官方示范音频，通过 `AudioContext` / `OfflineAudioContext` 解码重采样为 16kHz 16-bit 单声道 WAV 后一次性分块发送。
  - **口语简答**：优先使用题目附带音频；无附带音频时解码内置英语朗读语音（`src/assets/oral_fallback_b64.txt`）送评。

### 4. 智能防限频与实时进度同步
- **滑动窗口智能控速（彻底规避 429）**：平台对 `POST /question/submit/answer` 的限流阈值约为「单次间隔 3 秒」+「每 60 秒最多 10 次」。脚本内置持久化滑动窗口限速器（单次最小间隔 `4.2s–4.8s`、每 `63s` 最多 `8` 次提交），短时答题全速执行，长时连刷自动平滑控速不触发 `429`；同时保留 `429` 65 秒自动恢复与 `401` 令牌自动刷新兜底。
- **目录进度圆环实时刷新**：每页完成后自动拉取最新目录进度并就地同步 Vue 3 响应式 `treeData`（自底向上重算各单元百分比），无需刷新整页即可看到目录圆环由 `0%` 即时变为 `✓` / `100%`。

## 🛠️ 从源码构建

需要 **Node.js 18+**。由于 `webpack-userscript@2.x` 对 `webpack` 的 peerDependency 声明较旧，使用 `npm` 安装时需加上 `--legacy-peer-deps`：

```powershell
git clone https://github.com/Panda35064/TsingHuaELT-Workflow.git
cd TsingHuaELT-Workflow

npm install --legacy-peer-deps
npm run build
```

构建产物输出至 `dist/main.user.js` 与 `dist/main.meta.js`。

## 📋 更新记录

### v0.6.3
1. **客户端展示题库版本号**：支持解析云端 / 本地题库的 `bankVersion`（如 `v1.0.0`），在悬浮面板直接显示当前题库版本与题量（`云端题库 v1.0.0 · 505 题`）。
2. **疑点实测判错自动恢复原账号满分**：在「校验题库」阶段 2 提交实测疑点题时，若某题实测未判对或把原满分改错，脚本会自动从响应/原满分记录或补试错中取回真实标准答案，立即帮用户账号提交改回满分并刷新侧栏进度，确保校验过程绝不破坏原成绩。
3. **新增疑点/错题修复补丁导出与导入**：核查存在错题、脏数据或未实测疑点时，支持一键导出轻量修复补丁 `patch_<bookId>.json`（包含纠偏条目 `questions`、`removedQuestionIds` 与未决疑点清单），既可直接在脚本本地「导入JSON」立即生效，也可直接交给题库仓库 `merge_bank.mjs` 合并修复并自动递增题库版本号。
4. **导出/比对格式净化**：自动剔除平台回显 `userAnswer` 嵌套数组中的冗余 `answerStatus` 字段，避免校验阶段出现无意义字面差异误报。

### v0.6.2
1. **导出端强校验防脏数据**：导出整书题库改用严格提取模式（严禁开放题触发随机词兜底），逐题校验选项/空位 `idx` 完整性，并与当前账号服务端满分记录（`answerStatus === 1`）交叉实证并标记 `verified: true`。
2. **新增「校验题库」两阶段本地二次校验按钮**：
   - 阶段 1 纯只读 `GET` 扫描全书，对照服务端题目结构与满分记录，输出「实证通过 / 疑点 / 脏数据」清单；
   - 阶段 2 若存在疑点题，弹窗由用户自主确认是否仅对疑点题提交接口实测（支持自动纠偏），并可一键下载洁净实证版 `<bookId>.json` 同步到本地缓存。
3. **实刷端自动纠偏日志**：题库模式若遇个别未判对回退试错，纠偏成功后自动在控制台输出可合并的修正条目。

### v0.6.1
1. 精简润色悬浮面板中「答题模式」选项文案，并将题库状态与教程 ID 拆分为清晰双行展示（教程 ID 支持直接选中复制），解决窄面板文字溢出省略问题。

### v0.6.0
1. **新增「题库模式」与云端/本地题库系统**：
   - 自动识别全站统一教程 ID（`courseDetail.parentId`），进入课程后自动按 `bookId` 联网拉取配套独立仓库 [TsingHuaELT-QuestionBank](https://github.com/Panda35064/TsingHuaELT-QuestionBank) 题库（支持 `gh-proxy → jsDelivr → GitHub Raw` 三源容灾与 12 小时本地缓存）。
   - 默认启用 **题库模式（未命中自动回退试错）**：命中题库（主键 `questionId` + 内容指纹 `hash` 双保险）直接 1 次提交满分，省去试错请求、速度提升 3–4 倍；若该书暂无题库或个别题目未命中，自动无缝回退试错模式补答；口语题照常走免麦 Chivox。
   - 面板新增「**导出题库**」（纯只读 GET 扫描整书已作答答案并下载 `<bookId>.json`，零 POST 不限频、不含课文原文与隐私）、「**导入JSON**」（本地导入后立即合并生效，优先级高于云端）与「**刷新云端**」工具栏，同时为悬浮窗内容区增加自适应滚动条防止小屏溢出。

### v0.5.6
1. 优化免麦 Chivox 语音评测稳定性（针对多开浏览器并发与虚拟桌面挂机场景）：
   - 音频格式与发送逻辑全面对齐官方 Chivox SDK：改为发送 16kHz 16-bit 单声道纯 PCM 帧、异步分批流式发送与背压控制，服务端评测超时对齐官方 `60s`。
   - 新增最多 4 次自动重连与指数退避（失败时自动清空重签 `/chivox/sign`，并支持 `401` 令牌自动刷新），不再因单句瞬断（`1006`）或偶发超时导致全自动停止。
   - 放宽多开口语逐句间隔至随机 `0.8–1.5s`，并在控制台输出完整 `[Chivox]` 阶段诊断日志（`stage / closeCode / closeReason / wasClean / pcmBytes / audioSec / connectMs / sendMs / totalMs / visibility`）以便精准定位问题。

### v0.5.5
1. 新增脚本元数据 `@tag` 标签：`清华社`、`刷课工具`、`自动答题`、`学习辅助`。

### v0.5.4
1. 全自动模式默认支持「全局自动定位首个未学节点」：无论当前停留在课程任意页面（包括默认首屏或已完成页面），点击「开始全自动」即按目录严格顺序无刷新直跳至第一个未完成学习点（自动跳过无任务展示页与已完成页），后续亦按顺序直达下一未学节点；勾选「重做已完成题目」时保持从当前页逐页重做。

### v0.5.3
1. 面板新增三档「答题节奏」切换器并附直白说明，支持运行中实时生效：**均衡**（默认推荐，`6.8–8.5s` 匀速平滑 + `8s` 挂机）、**极速**（`4.2–4.8s` 爆发 + `5s` 挂机）、**稳健**（`9.2–12s` 近真人 + `15s` 挂机，适合多开）。

### v0.5.2
1. 悬浮面板标题栏新增脚本版本号标签（自动同步脚本元信息版本，折叠态亦可见）。

### v0.5.1
1. 新增滑动窗口智能控速限流器（单次间隔 `≥ 4.2s`、每 `63s` 最多 `8` 次提交），主动规避平台 10 次/分钟的 `429` 限频；同时加入 `401` 令牌自动刷新与内容上报 1 秒节流。
2. 新增目录进度实时同步：每页完成后自动拉取最新进度并更新 Vue 3 目录树（含父级单元聚合进度），无需手动刷新整页即可即时刷新圆环进度。
3. 移除冗余的手动学时 POST 上报，改为保持活跃由站点原生 10 秒定时器上报，避免额外 `516` 噪声请求。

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
