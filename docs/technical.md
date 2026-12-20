# 技术细节与开发文档

> 返回主说明：[README.md](../README.md)

## 🧱 项目结构

```text
src/
  wk_v2.js                    入口文件、原生悬浮面板、SPA 路由监听与循环调度
  new_solver.js               新版 24 种题型求解器、媒体记录与翻页控制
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

### 4. 冷却保护与限频恢复
- **3 秒防重复提交锁**：默认提交间隔设为 `3.3s–4.4s`；若仍触发「请勿重复提交，请稍后重试」，自动等待 4 秒重试。
- **429 频率限制**：检测到 HTTP `429` 或业务码 `429` 后自动倒计时 65 秒并无缝继续，期间保持状态可随时手动停止。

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
