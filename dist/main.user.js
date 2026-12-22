// ==UserScript==
// @name        清华社英语在线 - 自动答题 (新版适配)
// @version     0.6.6
// @author      Panda君
// @description 适配最新 Vue3 版清华社英语在线课程学习与全题型自动答题/免麦口语评测
// @homepage    https://github.com/Panda35064/TsingHuaELT-Workflow
// @supportURL  https://github.com/Panda35064/TsingHuaELT-Workflow/issues
// @match       *://www.tsinghuaelt.com/*
// @namespace   https://github.com/Panda35064/TsingHuaELT-Workflow
// @updateURL   https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.meta.js
// @downloadURL https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js
// @include     *://www.tsinghuaelt.com/*
// @run-at      document-start
// @grant       GM.addStyle
// @grant       GM.setValue
// @grant       GM.getValue
// @grant       GM.deleteValue
// @grant       GM_xmlhttpRequest
// @grant       unsafeWindow
// @license     GPL3.0
// @tag         清华社
// @tag         刷课工具
// @tag         自动答题
// @tag         学习辅助
// @icon        https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/docs/logo.png
// @connect     zhjyapi.tsinghuaelt.com
// @connect     vodbj.wqketang.com
// @connect     eltfile.tsinghuaelt.com
// @connect     cloud.chivox.com
// @connect     open.izhixue.cn
// @connect     v4.gh-proxy.org
// @connect     cdn.jsdelivr.net
// @connect     raw.githubusercontent.com
// @connect     *
// ==/UserScript==

/******/ (() => { // webpackBootstrap
/******/ 	"use strict";
var __webpack_exports__ = {};

;// CONCATENATED MODULE: ./src/utils.js
function input_in(e, txt) {
    if (!e) return;
    if (e.type === 'textarea' || e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') {
        e.value = txt;
    } else {
        e.innerText = txt;
    }

    ['input', 'keyup', 'change'].forEach((type) => {
        try {
            e.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
        } catch {
            const ev = document.createEvent('HTMLEvents');
            ev.initEvent(type, true, true);
            e.dispatchEvent(ev);
        }
    });
}

function mouseEvent(div, type, pos) {
    if (!div) return;
    const mousedown = document.createEvent('MouseEvents');
    let x = 0;
    let y = 0;
    if (pos === undefined) {
        const rect = div.getBoundingClientRect();
        x = (rect.x * 2 + rect.width) / 2;
        y = (rect.y * 2 + rect.height) / 2;
    } else {
        x = pos.x;
        y = pos.y;
    }
    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    mousedown.initMouseEvent(type, true, true, win, 0, x, y, x, y, false, false, false, false, 0, null);
    div.dispatchEvent(mousedown);
}

async function dragTo(from, to) {
    const dragBlock = document.querySelector('.lib-drag-block');
    await sleep(200);
    mouseEvent(from, 'mousedown');
    await sleep(100);
    mouseEvent(to, 'mousemove');
    await sleep(10);
    mouseEvent(to, 'mousemove');
    mouseEvent(to, 'mouseup');
    await sleep(400);
    if (dragBlock) {
        document.documentElement.scrollTop = dragBlock.offsetTop;
        const offset = to.offsetTop + to.clientHeight - dragBlock.offsetTop;
        dragBlock.scrollTop = offset;
    }
    await sleep(200);
}

function stripHtml(html) {
    if (!html) return '';
    try {
        const doc = new DOMParser().parseFromString(String(html), 'text/html');
        return (doc.body.textContent || '').replace(/\u00a0/g, ' ').replace(/\u200b/g, '').trim();
    } catch {
        return String(html).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    }
}

function safeJsonParse(val, fallback = null) {
    if (val == null || val === '') return fallback;
    if (typeof val !== 'string') return val;
    try {
        return JSON.parse(val);
    } catch {
        return fallback;
    }
}

function extendConsole(consoleObj, isDebug) {
    'use strict';
    if (!consoleObj) return;

    function typeColor(type) {
        switch (type || '') {
            case 'primary': return '#2d8cf0';
            case 'success': return '#19be6b';
            case 'warning': return '#ff9900';
            case 'error': return '#ed4014';
            case 'text': return '#000000';
            default: return '#515a6e';
        }
    }

    consoleObj.capsule = function (title, info, type = 'primary', ...args) {
        consoleObj.log(
            `%c ${title} %c ${info} %c`,
            'background:#35495E; padding: 1px; border-radius: 3px 0 0 3px; color: #fff;',
            `background:${typeColor(type)}; padding: 1px; border-radius: 0 3px 3px 0; color: #fff;`,
            'background:transparent',
            ...args
        );
    };
    consoleObj.colorful = function (value, style, ...args) {
        consoleObj.log(`%c ${value || ''}`, `${style || ''}`, ...args);
    };
    consoleObj.default = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('default')};`, ...args);
    };
    consoleObj.primary = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('primary')};`, ...args);
    };
    consoleObj.success = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('success')};`, ...args);
    };
    consoleObj.warning = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('warning')};`, ...args);
    };

    if (!isDebug) {
        for (const key in consoleObj) {
            if (typeof consoleObj[key] === 'function') consoleObj[key] = function () {};
        }
    }
}

const vocabulary = [
    'fantastic', 'error', 'whatsoever', 'arouse', 'magnificent', 'remarkable', 'schoolwork', 'ease',
    'devil', 'factor', 'outstanding', 'infinite', 'infinitely', 'accomplish', 'accomplished',
    'mission', 'investigate', 'mysterious', 'analysis', 'peak', 'excellence', 'credit',
    'responsibility', 'amount', 'entertain', 'alternative', 'irregular', 'grant', 'cease',
    'concentration', 'adapt', 'weird', 'profit', 'alter', 'performance', 'echo', 'hallway',
    'await', 'database', 'available', 'indecision', 'ban', 'predict', 'breakthrough', 'fate',
    'host', 'pose', 'instance', 'expert', 'surgery', 'naval', 'aircraft', 'target', 'spoonful',
    'navigation', 'numerous', 'fluent', 'mechanic', 'advertise', 'advertising', 'waken', 'enormous',
    'enormously', 'oversleep', 'survey', 'best-selling', 'filmmaker', 'prosperous', 'involve'
];
const phrases = [
    'Yes, I agree with this point of view.',
    'This is very helpful and interesting.',
    'Yes, it is.',
    'No, it is not.'
];

const RANDOM_VOCABULARY_SET = new Set(vocabulary);
const RANDOM_PHRASE_SET = new Set(phrases);

const getRanWord = () => vocabulary[Math.floor(Math.random() * vocabulary.length)];
const getRanPhrase = () => phrases[Math.floor(Math.random() * phrases.length)];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 兼容旧版 Angular 页面提交/重试按钮
const click_btn = async () => {
    const retryBtns = Array.from(document.querySelectorAll('button.wy-btn.ng-star-inserted'));
    const retry = retryBtns.find((b) => (b.textContent || '').includes('Retry'));
    if (retry) {
        console.log('[Yun] Legacy Retry');
        retry.click();
        return;
    }
    console.log('[Yun] Legacy Submit');
    document.querySelectorAll('button.wy-btn.mg-l.ng-star-inserted').forEach((e) => {
        if ((e.innerText || '').includes('Submit')) e.click();
    });
    const smBtn = document.getElementById('SM_TXT_1');
    if (smBtn) smBtn.click();
    await sleep(2000);
};



;// CONCATENATED MODULE: ./src/config.js
// 下方时间你可以根据你的网络情况酌情调整（旧版 Angular 兼容模式使用）
const submitDelayBase = 3600;       // Submit 之后的等待时间（平台有约 3 秒防重复提交锁）
const pageNextDelayBase = 3500;     // 换页 之后的等待时间
const inputDelayBase = 500;         // 输入 之后的等待时间

// 随机 Submit 之后的等待时间（保证 >= 3300ms 避开平台 3 秒重复提交校验）
function submitDelay(MAX = submitDelayBase + 800, MIN = submitDelayBase - 300) {
    return Math.floor(Math.random() * (MAX - MIN) + MIN);
}

// 随机 换页 之后的等待时间
function pageNextDelay(MAX = pageNextDelayBase + 1000, MIN = pageNextDelayBase - 500) {
    return Math.floor(Math.random() * (MAX - MIN) + MIN);
}

// 随机 输入 之后的等待时间
function inputDelay(MAX = inputDelayBase + 100, MIN = inputDelayBase - 100) {
    return Math.floor(Math.random() * (MAX - MIN) + MIN);
}

// 两档答题模式（默认 bank 题库优先，未命中自动回退试错）
const ANSWER_MODES = {
    bank: {
        id: 'bank',
        label: '题库模式',
        desc: '查库直答，缺题自动试错'
    },
    trial: {
        id: 'trial',
        label: '试错模式',
        desc: '自动试错拿答案再交满分'
    }
};

// 三档答题节奏配置（默认 balanced 甜品均衡档）
const SPEED_PROFILES = {
    fast: {
        id: 'fast',
        label: '极速',
        desc: '单页爆发快，连刷间歇冷却',
        minGapMs: 4200,
        jitterMs: 600,
        windowMs: 63000,
        maxPerWindow: 8,
        defaultDelay: 5000
    },
    balanced: {
        id: 'balanced',
        label: '均衡',
        desc: '匀速防限频，默认推荐',
        minGapMs: 6800,
        jitterMs: 1700,
        windowMs: 65000,
        maxPerWindow: 8,
        defaultDelay: 8000
    },
    steady: {
        id: 'steady',
        label: '稳健',
        desc: '慢速近真人，适合多开挂机',
        minGapMs: 9200,
        jitterMs: 2800,
        windowMs: 65000,
        maxPerWindow: 6,
        defaultDelay: 15000
    }
};

const allauto = [
    'auto_tiankong',   // 填空（基础/对话/选词/M选N）
    'auto_luyin',      // 录音/口语（跟读/单词/口语简答）
    'auto_lytk',       // 图片填空/写作/翻译/问答
    'auto_roleplay',   // 角色扮演
    'auto_danxuan',    // 单选
    'auto_duoxuan',    // 多选
    'auto_panduan',    // 判断（基础/高级）
    'auto_dropchoose', // 下拉选择（图片/段落）
    'auto_drag',       // 拖拽匹配（一对一/一对多/拖拽填空）
    'auto_gaicuo',     // 改错
    'auto_video'       // 音视频/学习页
];

const DEFAULT_CONFIG = {
    autodo: [...allauto],
    autotryerr: true,
    autostop: false,
    autorecord: true,
    redo: false,
    answerMode: 'bank',
    speedMode: 'balanced',
    delay: SPEED_PROFILES.balanced.defaultDelay,
    loop: 0 // 0 表示自动按课程 errorNumShow 试错
};

const user_config = {
    ...DEFAULT_CONFIG,
    autodo: [...allauto]
};

function getSpeedProfile(mode = user_config.speedMode) {
    return SPEED_PROFILES[mode] || SPEED_PROFILES.balanced;
}

function updateUserConfig(saved) {
    if (!saved || typeof saved !== 'object') return user_config;
    Object.assign(user_config, DEFAULT_CONFIG, saved);
    if (!Array.isArray(user_config.autodo)) {
        user_config.autodo = [...allauto];
    } else {
        // 自动补全新版本新增题型勾选项（若用户是旧版 v0.4.x 升级而来，默认勾选新增类型）
        const newlyAdded = ['auto_panduan', 'auto_gaicuo'];
        if (!saved._v5Migrated) {
            for (const id of newlyAdded) {
                if (!user_config.autodo.includes(id)) user_config.autodo.push(id);
            }
            // 旧版默认 loop=1 在新版 errorNumShow=3 课程下会自动按课程配置自适应
            if (Number(saved.loop) === 1) {
                user_config.loop = 0;
            }
            user_config._v5Migrated = true;
        }
    }
    if (!ANSWER_MODES[user_config.answerMode]) {
        user_config.answerMode = DEFAULT_CONFIG.answerMode;
    }
    if (!SPEED_PROFILES[user_config.speedMode]) {
        user_config.speedMode = DEFAULT_CONFIG.speedMode;
    }
    // 从无 speedMode 的旧版升级且仍为旧默认 5000ms 时，平滑切到均衡档默认 8000ms
    if (!saved.speedMode && Number(saved.delay) === 5000) {
        user_config.delay = SPEED_PROFILES.balanced.defaultDelay;
    }
    user_config.delay = Math.max(1000, Number(user_config.delay) || DEFAULT_CONFIG.delay);
    user_config.loop = Math.max(0, Number(user_config.loop) || 0);
    return user_config;
}



;// CONCATENATED MODULE: ./src/hook.js



const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

// 共享运行时缓存（供新版 API 与旧版兼容模式使用）
const runtimeCache = {
    authHeaders: {},
    courseDetailMap: new Map(),     // courseId -> detail
    catalogListMap: new Map(),      // courseId -> catalogTree
    contentListMap: new Map(),      // `${bizId}:${catalogId}` -> contentList
    exerciseEchoMap: new Map(),     // contentId -> echoData
    sentAudioByText: new Map(),     // normalizedText -> { audioFileId, text }
    bypassWebSocket: false,         // 本脚本主动建立的 Chivox WS 不被 Hook 拦截
    originalWebSocket: pageWin.WebSocket,
    // 旧版兼容字段
    uploadToken: '',
    recordDetail: null
};

function normalizeRefText(text) {
    return String(text || '')
        .replace(/<[^>]*>/g, '')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toLowerCase();
}

function indexOralItems(questionList) {
    if (!Array.isArray(questionList)) return;
    for (const q of questionList) {
        if (q?.children?.length) indexOralItems(q.children);
        if (!q?.extension) continue;
        let ext = q.extension;
        if (typeof ext === 'string') {
            try { ext = JSON.parse(ext); } catch { continue; }
        }
        if (Array.isArray(ext?.sentItems)) {
            for (const item of ext.sentItems) {
                if (item?.text && item?.audio) {
                    runtimeCache.sentAudioByText.set(normalizeRefText(item.text), {
                        audioFileId: item.audio,
                        text: item.text
                    });
                }
            }
        }
        if (Array.isArray(ext)) {
            for (const item of ext) {
                if (item?.word && item?.audio) {
                    runtimeCache.sentAudioByText.set(normalizeRefText(item.word), {
                        audioFileId: item.audio,
                        text: item.word
                    });
                }
            }
        }
    }
}

function handleNewApiResponse(url, responseText) {
    if (!url || !responseText) return;
    let json;
    try {
        json = JSON.parse(responseText);
    } catch {
        return;
    }
    if (!json || json.code !== 200) return;

    // 课程详情
    const detailMatch = url.match(/\/elt-user\/(?:student\/)?course\/(\d+)\/detail/);
    if (detailMatch && json.data) {
        runtimeCache.courseDetailMap.set(detailMatch[1], json.data);
        return;
    }

    // 课程目录
    const catMatch = url.match(/\/elt-user\/course\/(\d+)\/catalog\/list/);
    if (catMatch && Array.isArray(json.data)) {
        runtimeCache.catalogListMap.set(catMatch[1], json.data);
        return;
    }

    // 章节内容列表
    const contentMatch = url.match(/\/elt-user\/textbook\/course\/(\d+)\/content\/(\d+)\/list/);
    if (contentMatch && Array.isArray(json.data)) {
        runtimeCache.contentListMap.set(`${contentMatch[1]}:${contentMatch[2]}`, json.data);
        return;
    }

    // 习题详情回显
    const echoMatch = url.match(/\/elt-user\/question\/echo\/content\/(\d+)\/answer/);
    if (echoMatch && json.data) {
        runtimeCache.exerciseEchoMap.set(Number(echoMatch[1]), json.data);
        indexOralItems(json.data.questionVOList);
    }
}

function initHook() {
    if (pageWin.__YUN_HOOK_INITED__) return;
    pageWin.__YUN_HOOK_INITED__ = true;

    // 1. Hook 旧版 Aliplayer（安全兼容）
    try {
        let oriCreatePlayer = pageWin['Aliplayer'];
        Object.defineProperty(pageWin, 'Aliplayer', {
            configurable: true,
            set: (v) => { oriCreatePlayer = v; },
            get: () => {
                if (typeof oriCreatePlayer !== 'function') return oriCreatePlayer;
                return function (config) {
                    pageWin['yunPlayer'] = oriCreatePlayer(config);
                    console.log('[Yun] getPlayer:', pageWin['yunPlayer']);
                    return pageWin['yunPlayer'];
                };
            }
        });
    } catch (e) {
        console.warn('[Yun] Aliplayer hook skipped:', e);
    }

    // 2. Hook 旧版 Chivox（仅在旧页面存在 window.chivox 时生效）
    try {
        let oriChivox = {
            get AiPanel() { return this.$AiPanel; },
            get AiRecorder() { return this.$AiRecorder; },
            set AiPanel(n) {
                this.$AiPanel = class myAiPanel extends n {
                    constructor(config) {
                        const ret = super(config);
                        console.log('[Yun] init AiPanel:', config, ret);
                        return ret;
                    }
                };
            },
            set AiRecorder(n) {
                this.$AiRecorder = class myAiRecorder extends n {
                    constructor(config) {
                        const ret = super(config);
                        console.log('[Yun] init AiRecorder:', config, ret);
                        pageWin['yunAiRecorder'] = ret;
                        return ret;
                    }
                };
            }
        };
        if (!pageWin.chivox) {
            Object.defineProperty(pageWin, 'chivox', {
                configurable: true,
                get: () => oriChivox,
                set: (v) => { oriChivox = v; }
            });
        }
    } catch (e) {
        console.warn('[Yun] Legacy chivox hook skipped:', e);
    }

    // 3. 被动 Hook XMLHttpRequest（绝不破坏原站点 axios/XHR 行为）
    try {
        const OriXHR = pageWin.XMLHttpRequest;
        class YunXMLHttpRequest extends OriXHR {
            open(method, url, async, username, password) {
                this._yunMethod = method;
                this._yunUrl = String(url || '');
                const uriReg = /^(\/[a-zA-Z0-9].*$)/.exec(this._yunUrl);
                const uriHostReg = /tsinghuaelt\.com(\/.*$)/.exec(this._yunUrl);
                this._yunUri = uriReg ? uriReg[1] : (uriHostReg ? uriHostReg[1] : '');

                this.addEventListener('load', () => {
                    try {
                        if (this.status !== 200) return;
                        if (this.responseType && this.responseType !== 'text') return;
                        const text = this.responseText;
                        if (!text) return;

                        // 新版接口被动捕获
                        if (this._yunUrl.includes('zhjyapi.tsinghuaelt.com/elt-user/')) {
                            handleNewApiResponse(this._yunUrl, text);
                            return;
                        }
                        // 旧版接口兼容捕获
                        if (this._yunUri.startsWith('/tsenglish/resource/getUploadToken')) {
                            const data = JSON.parse(text);
                            runtimeCache.uploadToken = data?.object?.token || '';
                        } else if (this._yunUri.startsWith('/tsenglish/exercise/recordDetail')) {
                            const data = JSON.parse(text);
                            runtimeCache.recordDetail = data?.object?.exercise || null;
                        }
                    } catch {
                        // 忽略解析异常，确保不影响业务请求
                    }
                });

                if (async === undefined) async = true;
                return super.open(method, url, async, username, password);
            }

            setRequestHeader(name, value) {
                try {
                    if (this._yunUrl && this._yunUrl.includes('zhjyapi.tsinghuaelt.com')) {
                        const lower = String(name || '').toLowerCase();
                        if (lower.includes('token') || lower === 'x-client-trace-id' || lower === 'authorization') {
                            runtimeCache.authHeaders[name] = value;
                        }
                    }
                } catch {}
                return super.setRequestHeader(name, value);
            }
        }

        Object.defineProperty(pageWin, 'XMLHttpRequest', {
            configurable: true,
            get: () => YunXMLHttpRequest,
            set: () => {}
        });
    } catch (e) {
        console.warn('[Yun] XHR hook failed:', e);
    }

    // 4. Hook WebSocket（保留旧版自动回传标准语音，并跳过本脚本自己的直接 WS）
    try {
        const OriWS = pageWin.WebSocket;
        runtimeCache.originalWebSocket = OriWS;

        class YunWebSocket extends OriWS {
            constructor(url, protocols) {
                if (protocols !== undefined) super(url, protocols);
                else super(url);
                this._yunBypass = runtimeCache.bypassWebSocket;
                this._yunIsLegacyChivox = typeof url === 'string' &&
                    url.startsWith('wss://cloud.chivox.com/en.sent.score') &&
                    !url.includes('eng.snt.G4');
            }

            send(data) {
                if (this._yunBypass || !this._yunIsLegacyChivox) {
                    return super.send(data);
                }
                // 旧版清华社 Chivox 语音回放兼容
                try {
                    if (typeof data === 'object' && user_config.autorecord) {
                        if (!this._doingTopic) return;
                        const topic = this._doingTopic;
                        this._doingTopic = undefined;
                        fetch(`https://open.izhixue.cn/resource/web/url?token=${encodeURIComponent(runtimeCache.uploadToken)}&resourceId=${encodeURIComponent(topic.audio)}`)
                            .then((r) => r.json())
                            .then((response) => {
                                const audioUrl = response?.data?.PlayAuth;
                                if (!audioUrl) return;
                                const onBuf = async (buf) => {
                                    for (let i = 0; i < buf.byteLength; i += 3840) {
                                        super.send(buf.slice(i, i + 3840));
                                        await sleep(40);
                                    }
                                    super.send(new ArrayBuffer(0));
                                };
                                if (typeof GM_xmlhttpRequest === 'function') {
                                    GM_xmlhttpRequest({
                                        method: 'GET',
                                        url: audioUrl,
                                        responseType: 'arraybuffer',
                                        onload: (e) => { if (e.status === 200) onBuf(e.response); },
                                        onerror: () => super.send(new ArrayBuffer(0))
                                    });
                                } else {
                                    fetch(audioUrl).then((r) => r.arrayBuffer()).then(onBuf).catch(() => super.send(new ArrayBuffer(0)));
                                }
                            })
                            .catch(() => super.send(new ArrayBuffer(0)));
                        return;
                    }
                    if (typeof data === 'string') {
                        const json = JSON.parse(data);
                        if (json && 'request' in json && json.request?.refText) {
                            if (user_config.autorecord && json.audio) json.audio.audioType = 'mp3';
                            const rd = runtimeCache.recordDetail;
                            if (rd) {
                                if (!rd.sentItems && rd.exerciseList?.[0]?.sentItems) {
                                    rd.sentItems = rd.exerciseList.flatMap((ex) => ex.sentItems || []);
                                }
                                const target = normalizeRefText(json.request.refText);
                                for (const item of rd.sentItems || []) {
                                    if (normalizeRefText(item.text) === target) {
                                        this._doingTopic = item;
                                        break;
                                    }
                                }
                            }
                            data = JSON.stringify(json);
                        }
                    }
                } catch {}
                return super.send(data);
            }
        }

        Object.defineProperty(pageWin, 'WebSocket', {
            configurable: true,
            get: () => YunWebSocket,
            set: () => {}
        });
    } catch (e) {
        console.warn('[Yun] WebSocket hook failed:', e);
    }
}

;// CONCATENATED MODULE: ./src/assets/oral_fallback_b64.txt
const oral_fallback_b64_namespaceObject = "SUQzBAAAAAAAIlRTU0UAAAAOAAADTGF2ZjYyLjMuMTAwAAAAAAAAAAAAAAD/81jAAAAAAAAAAAAASW5mbwAAAA8AAABKAAAVhAALDxISFRkcHB8jJiYpLTAwMzc6Oj1BRERHS0tOUVVVWFxfX2JmaWlscHNzdnp9fYCEh4eKjo6RlJiYm56ioqWorKyvs7a2ub3AwMPHx8rN0dHU19vb3uHl5ejr7+/y9fn5/P8AAAAATGF2YzYyLjExAAAAAAAAAAAAAAAAJAKLAAAAAAAAFYRWmzpnAAAAAAAAAAAAAAD/8yjEAAqIAr0ZQBABhbl2/ADw8f8MPDw89wAAfmH/mPAAAAAAMPDw8eACAAAAw8PDx4AAO9GHqvt0AfED7PcxkSY5ZAv14CD/8yjEEBDSasDLjygAOYCyuTgwV+RXVtO1W+3/////////1k/0a1txgY51TPoyXaRRqUY1Lox3dJknF0Bz+V/mKmjE5JIBG4D/8yjEBw6R4v5dzRACBbJdJQvzylPC3AsG7DtC9n2fDABPRP0b////oQlPO+x3O8EDBCKIpldGa6jHO9TCDkAKKoJY7bba0CD/8yjEBw5JTwpcfASuD7//8omF7PYmKpxA2+cJgASEbnjd5GCbBJPWXCIfi3+wj5AD8Ifz1fqgg+CvFP////XVdTTEltZABL//8yjECA6RKuZYQ9Dg2BwGvtNwDcTX8uLGtMvgWQcqz8ni4KxdflxhK+iLa1u7pf+kszuXZCHG8Jf/7EN///pVZEMDACBSQfj/8yjECA6JHs4SasQcIoNRLYNiwHRcjyga038lkAHkyPaCIYU+RSl7G0qlNu7pcpbCTYau//0BMYEt///g1fQqr1v23ttEsAD/8yjECA7RFwJeWkQ+Q0n9AWiId30oBprziKwSRb+mJAkZkryKJM35rBk9XMbzff7Gbhgobeh3//7UX///5oQGKq9+P9/xxff/8yjEBw5quxZeCAVjAHFJjA2RqXD3Efywmiff/+IEis3vb/////omWqf/1Xt/19HspyP5A8phkYd7b+KOHx0FAFFu22tDGyv/8yjECAwBHupcAEZOz+zSX9QkYnqMe7nD//NoSRvyQta7kHWGz8in//vad///+utCFr/skwALt7tprAFBELcXb7ILAqWsIjD/8yjEEw0Amu5eAAYKAQDQLPeZTUJXAftYfAwuFZsC17f+gFT4If///wgiz/4cAckkkkci1yemQMDqH0qaCfDETk0NHYstvX//8yjEGgyhJtpcAMQ+t/qw8yC4zhIGxXUP//WQcSFu71f/zP/+hYfhzEBE/FpssbLOlG21gCX7PNNNLUv/1b6hRIKjAaJXEsr/8yjEIgzRCpRUCMQ4+R/ywlFAKAQ0z//ET/ERUqdVikTbFCoGgFJwzC62mldj/JNlEnsfW//KhsrIDARoiEv//wEKnRKRCYb/8yjEKQxZCkAASAUEf/p9ueBXkaEqDSsVZ/4qKirP////8VFRUVFhYWFvxX///WKioqK1OEt13QXGbHAol4fX0Ybxn6GMYwD/8yjEMgdYAQAKAAAAuVH/8wyxpY8l/M+RDQoNGT//tX//MMZutKlnO/+/QtKJd3iXaJt0owAK+NTcivDrj4x5CQPPulDDbrX/8yjETwAAA0gAAAAAP9G5aYpgFoUw2dmF4aeoiBZbqW9D28oPyz8qTnJDJ/XqO1h7///31Y5Hkj9QCA8AKK9JoYZ4Goq4HiL/8yjEigCwBAABXAAAkHWmrwtsZsrOt40qxi16AuFzzDWBynMAcb6ifOA6n4NHZrblfz2SuJf//7iR5SYCDaEBSRhgIBIUJIj/8yjEwgw51tQBhVAAAtAlc4cgFCQlvpEsiztZEzXO2crfz2XUR9NpArq2rmT5AI63KESxQq4gDJNPbQ4KXCltP/ovbdUoYsP/8yjEzBCJIwMfz1AACAS3JLbkmAFB+R8BqAkZffz/8s88rFxVZtmzMsr26m08/pZJWMQkWk9tbI9J0xF0frTGOsDCaZI3Omn/8yjExBEw6tZeecToc//7Pq0oC7RggVGoGf+QLFv+rsiKbxe3ADuR1StH+LssXI2ZBOzdGc44xptAIj+z4s4YyxrMA5irncv/8yjEuhFAtqx8C8wE8BuWy+3gRsgIxkjGCuAC/f+a6Eak7nQAGdsgG6L7+p/yCFM8GBGNpu/5cuFxAZIC74BVZVZ4iHdtpZb/8yjEsBJCrq5eGEesAAiCnpvPLcyKFRyDorbnoiICzySXS9MrlMsQaNcg9BnklfZhJIoPKvmAYr+hX/b9n+Z/1+hh4YL2RGH/8yjEoheR2rZQyEUMIUVCMWT7rPspR5wBGwyCARFkf+kmWWpSCv3EARAAc3ZM1TQKwEwCqLEzbzBYTw1b2a0JYjJY4mswWBz/8yjEfhZZzxseywriytOuN/3z4GLP5c0L4qzfmurmdC5f/Gy8o0b/ZmYKh7MwEFCWnhhzIKgsR/U88+lWsFqj3klmWehDatr/8yjEXxcBwsmei8Za22juAAT19/OGARwIaJ4eaH315jTQDMW6XWaF2GdpaKkzAdwjS/k8JqMRmUqioiodFReHES7JOpzEukz/8yjEPhdZts2/T2gCN9GjMTRtJSST/79kmW3ZIxTCXj6G/5FoOgsbkgqNbTVKKdi0R7ka/CShQL3Wbs/DOOUbo2pV1ZN/qe7/8yjEGxPC+qwBmFAB3/oyM3/7OhIpP//siqhn/8xm554wJCEFIX43Lf/7b/kRo0Uw5GLD9x5////+xIYSGAeGpwAvugQh/Oz/8yjEBw7RwsWTzBAA+cA0WwNRPCATLsNsEAAi17Z/KI1SCG9V+/1+v//6E8gAI1qI1vIuqNTdkFLXlTH//ViFGlWVtVzb+uP/8yjEBg6w6wJeQs4mAgAEu0cMCdkzCoRNkx4RAS9Aqxz4WHfURnfio5uVEZ30FOo7U3DmI9aag1sxMHQ2K////71yJyXbZtr/8yjEBg3JUuZYeYrmW82iv0CGsmpvpfGi/tSCpyVGNXFLvlFm1e6O3Pcjc5RrdRq+4b/9PlHN1Hvs0fXUxKpkpxSSSJBSdTf/8yjECQ3xzs5YwsSI9duirKve0L1AaE/m/G0Bw3+oHyuEG9Q/7+d/k9Tv4QbmAC6w4l/J9n9X+vWHFa5MoS22AA1tY8gfh4v/8yjEDAzAts24ekqITXEMmAiUKfIAuJpf6sITOcBnfsbyCz1uqBWkFagdYsGj0l//0hUWoCAGDSmj0VgdRaV9bAmHbeworI7/8yjEFAzQTrjkewQoGv//+2///1yS//98heKlHB8iIwwFgjUELQGw2PJvB+qJu2222yuJQDI5QhNgshjZT12eM2Awa0/6f/P/8yjEGwxpEvZeCEQ+piBVAQWv+l6vp3Exln//zohVyj//sJVu227a6UQgAnfY0BDD4MAZfuAeFO+GFkmim5D83o/RXSgrbSf/8yjEJAxY6uZcOkQKAESA/Ev/1Fo87Z//qWpp8216ABNk04MU5PgjXgTDcdNsKCIYb+mCx+aTwnr9AQJDhTIZNAXPqAYWJqH/8yjELQygirWwQwwUO3/op6rqHV+P4lCWoTUH9dcd4cst5iS6fZN/T+r/K/7V36ggDP2UDDyQGHxIET4wFw9///9Qgrf//2D/8yjENQwxQtAAaAdAaf/mqVp84aykjfN4J8EntT9SriImUIRtSH+32O+iv1RCNUIp6cHBSNp78Rs+p8RVSFg4T2mAB3ps9B3/8yjEPwzZTumQeIzwSAvZqbEUP9zeUvgRifdcojtDSvglGJvfDkpf8Qf/C73Iz1STjoL+sLpZpbb0AwAFN+6N6JJp9wNdSmP/8yjERgy4pu7wU9YNoe+r4RvIeEd+zCp94N4idPci6dBZylhAx/////+qcpqh53XbAO4UABm+sTUtLo6pURiiumykTA3GM3r/8yjETgygfxZWa9AWRkWt0ak/Ukk3/1ifiVgJzz7ZoLIFDP6osXHWAh///yKDlUMEZbYAAwEzfpVnAeDbYVnWbosN2/5Rg///8yjEVg8ZmxZeaBFGEQX9B/5v0L/L+v8z/cOo/Vh5W9RB+7///2N2UIW079uP5BeAES/yAqHIxBaVUVHHbq2IQRLX1b9P5W//8yjEVA05nsm8W8os/9P5fqQ3QLH8lrAXDv///p5HfBVN19dZWZlIlfoYBItnmkkWr80TTL6Ji7fUx8xSNWJFmfUyZsYDkHP/8yjEWgzpVu5fSBACGojBkgMgBnDqMKv8zP2QZYmJ5L/+qhY0oP2SW5r//p9tlKq3Wqp2Wr//qZSFM2M2s/SWpy8dLxsmtkr/8yjEYRgbDrQBhmgBvXO46z+fTVqwJaic7P2orgDALhdfKp+Mb7rLLugHdvM3qL/Of5G9BBxEpYKAke/+k5PhuMV///4gldX/8yjEOw5BBsWJ2CgAXbJ2YgAEVuibhWrQRmysBpxPQRYgFr7hUlDqd+wOX0E/Oj+c32FPl5Q///AgUFATPu//79RhBpIX1XT/8yjEPQ7A+wJWasRWQtf+Gf5lT/tZ3Cwq2nxHQs6XH/M72LzIT7Cvl8nry5CETmFhgaWz///+iN2ccM///qrAQp2xEAsA0hD/8yjEPQzhvtDKeETw23glDaAks0FCkk9tCjZrBUHFPyLlPyNQA9Z1aw7Uz//ESpv//+U/wxE9UgiufTwYsqUQp9RXK45iYqz/8yjERAyoUsW8SZJASyDSAf9SN9/////9PopaIZxm+/3/L+VEdCiANn/7//33kiLAM2//KHwA2k7ocDYkKITxaibnQEB06d//8yjETAz5zrAqeYSE1f40oD5BOsP/P4Ps5MMPhCU5D/D+Q//6BAA8hSALVN/4CbAPO97UKlBzN8pC3PrYqGs5rodEnZqEQJ//8yjEUwzogt28SNgUAz9RX1J8S7sM57PZL//JLs1//uTFlQBm3JI2zAEi7uoPocSDZJEHycDEcKkQnXXEELXUM3o3kb5fv6P/8yjEWg0Q4tpcewo0uuYSlZqoh//oT//+IkMpC+/glq2isQqCnZfULFjuNCPKiB+gG3U3/p///6fFsj1AH6N9vT/5+dTaMEb/8yjEYA0BJtW8asSqTv//+2p3sRQiChtmlQ/owOqOwFMSzcGN4o/hE78BgI6I6v+Uy59AkcC4gOEt//W8cJw8SNrOd3+PEBz/8yjEZw4idrzKecRQGOQqzW2tO1IAEvunyxGUcGqQJihHGz/1oc6jj+iQQAAXvadGH9zD9PTyVkyZOmtiBBPSQApoaHqXZY//8yjEaQwIfsTKaIpIgAZ/MECD5N2XOJF6OtocoAozzAHgSNeiVv8OEpWYniTiSN5SLddQoxsBSooWtgRKPYnqxiW+LMeD8LD/8yjEcwxg3uJYeszB4+YC7H8SaL8dsNVyr84OgeWv/BP1U/OsXYZwkPcJUEZ4JgIeWt//87aZDdab2K7b1fu0CpaAFAAMtyn/8yjEfAr43z8YW9qiEBcAJHuRNBy5NUYIC1f9Em3X6Tr/gbhMdieTVrIK5bX////+3/CUsWBlpsASuACNbdW0fIsMCNjRKJ3/8yjEixFQ3s3wax4IfL80Kh+PcvEgUyNxnRFLdJPeS///Vz2JYdELixuuArBjf8TKDclgALqjtACI+9V8Mdnp/YlNO/Tmf///8yjEgAzwwum+YZaGn/nThcz68VzjnEK8Qt3hPCAOzAARPwsEYY73HJRFWqFSnD8XFAuO+4T+Ob/6m0i5FMhYSYlK4reEvQb/8yjEhw0YjqheewxOvepA8wqhw9K0nISiKeKh/v5aout/bxrmBG0htxi/cZCPJiYoTwApz39E0gM0z0cDhPIIW8RQMxEQr7f/8yjEjQ0CAoAeWAaYZYCDqgP//8KURE0MT3Puu9UyiiiIuc5BEQak8iO7qn2Z3c+0jvOgUHMVFhc4oqCsnlwdSIu188mK+cf/8yjElBcSqoAAQYfAxYM3JhYwWQRu+YO4qKDjxvtW9pwhGqqmoBfgOF1h4AGA6bmBE35AY8hDg6ybYYhd6wWIS5+pxMhFXiz/8yjEchL6qqRUAUcYJAiuROu2f/0mfV//2tAqT1222sAAD31C8PjJf5ZCG6ttzC/VPlXA2h1TrlnG6E1uycFkJbFnOwIYPpn/8yjEYQ0olr2QEYwA5mtPt1/rx3Z1Da2xOWmu4QdzNbFDQVW+py3M1pR9inCxOasG4fKNopAoF2MmY7mu629UKBH/////jXf/8yjEZw0Yvt5YOx4F+lVOBfAtwLOAFr1sNxaVWIwJz+Q7I6QBGedMIs1yI9X5rYGCfKP3vQd5Kv////UabO/+sFgMBCwMwCP/8yjEbQzQtrwAU9gc9YegFSstgqSKn1oiW4NwPL+yBWll3DzHa4SljlpdAis4sFZLzv////LOLP//mr4wjVUnmEmlu2p97oT/8yjEdAz41s4+ekQ4r87QSu70wHnOxKBm9oHxRazLIV32QhnbpY1vqT/J7v/////R/HJRwrQCmYY5yEOITRFIVnyq1l/ywsv/8yjEewzAoqFUethor0L8ZU7kTk59HJfscS38SSlTsl/////5H/4K51V0yOVxJFQDhAmiiTGZdWh6xjUMCcmXIMTKiIChksL/8yjEgwz4zoQqyxI4Vtbv1nXf9rPtyTP9l9XpIkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqr/8yjEigwQumQCS8wYqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqr/8yjElAt4jhAAYkYkqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqr/8yjEoQAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqkxBTUUzLjEwMKqqqqqqqqqqqqr/8yjExAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/8yjExAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/8yjExAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/8yjExAAAA0gAAAAAqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqo=";
;// CONCATENATED MODULE: ./src/elt_api.js





const API_BASE = 'https://zhjyapi.tsinghuaelt.com/elt-user';
const CHIVOX_SERVER = 'wss://cloud.chivox.com';
const CHIVOX_DEFAULT_APP_ID = '1559186300000010';
const CHIVOX_SDK = { version: '0x07020000', source: '4', protocol: '1' };
const CHIVOX_CONNECT_TIMEOUT_MS = 20000;
const CHIVOX_EVAL_TIMEOUT_MS = 60000; // 对齐官方 Chivox SDK 默认 serverTimeout=60s
const CHIVOX_MAX_ATTEMPTS = 4;

let chivoxSignCache = null; // { app, expireAt }
let cachedFallbackPcm = null;

// 智能防限频滑动窗口参数（动态读取当前速度档位：fast / balanced / steady）
const SUBMIT_TS_STORAGE_KEY = '__yun_submit_timestamps__';
const MAX_TRACK_WINDOW_MS = 70000;    // 持久化保留窗口时长（覆盖各档位）
const CONTENT_REPORT_GAP_MS = 1050;   // 学习内容上报最小间隔（对齐站点 1000ms 节流）
let lastContentReportAt = 0;

function loadSubmitTimestamps(windowMs = MAX_TRACK_WINDOW_MS) {
    const cutoff = Date.now() - windowMs;
    try {
        const raw = sessionStorage.getItem(SUBMIT_TS_STORAGE_KEY);
        const arr = raw ? JSON.parse(raw) : [];
        if (Array.isArray(arr)) {
            return arr.map(Number).filter((t) => Number.isFinite(t) && t > cutoff).sort((a, b) => a - b);
        }
    } catch {}
    return [];
}

function saveSubmitTimestamps(arr) {
    try {
        const cutoff = Date.now() - MAX_TRACK_WINDOW_MS;
        const clean = arr.filter((t) => t > cutoff).slice(-20);
        sessionStorage.setItem(SUBMIT_TS_STORAGE_KEY, JSON.stringify(clean));
    } catch {}
}

function recordSubmitTimestamp() {
    const list = loadSubmitTimestamps(MAX_TRACK_WINDOW_MS);
    list.push(Date.now());
    saveSubmitTimestamps(list);
}

function pokePageActivity() {
    try {
        window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 120, clientY: 120 }));
    } catch {}
}

async function waitForSubmitSlot({ shouldStop = null, onStatus = null } = {}) {
    const prof = getSpeedProfile();
    const now = Date.now();
    const list = loadSubmitTimestamps(prof.windowMs);
    const lastTs = list.length ? list[list.length - 1] : 0;
    const jitter = Math.floor(Math.random() * prof.jitterMs);
    const waitGap = lastTs ? (lastTs + prof.minGapMs + jitter) - now : 0;
    const waitWindow = list.length >= prof.maxPerWindow
        ? (list[list.length - prof.maxPerWindow] + prof.windowMs + jitter) - now
        : 0;
    const waitMs = Math.max(waitGap, waitWindow);
    if (waitMs <= 0) return;

    const isWindowThrottle = waitWindow > waitGap;
    const ok = await waitWithStop(waitMs, shouldStop, (sec) => {
        pokePageActivity();
        if (onStatus) {
            onStatus(isWindowThrottle
                ? `控速防限频(${prof.label})，${sec}s 后提交...`
                : `平滑控速(${prof.label})，${sec}s 后继续...`);
        }
    });
    if (!ok) throw new Error('STOPPED');
}

async function refreshAuthToken() {
    try {
        const tokenHeaderName = localStorage.getItem('elt-user-token') || 'elt-user-token';
        const token = localStorage.getItem('eltUserToken') || '';
        const refreshToken = localStorage.getItem('eltsUserRefreshToken') || '';
        if (!token || !refreshToken) return false;
        const res = await fetch(`${API_BASE}/user/refresh/token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                [tokenHeaderName]: token,
                'elt-user-refresh-token': refreshToken
            },
            body: '{}'
        });
        const json = await res.json();
        if (json?.code === 200 && json?.data?.token) {
            localStorage.setItem('eltUserToken', json.data.token);
            if (json.data.refreshToken) {
                localStorage.setItem('eltsUserRefreshToken', json.data.refreshToken);
            }
            runtimeCache.authHeaders[tokenHeaderName] = json.data.token;
            return true;
        }
    } catch {}
    return false;
}

const CHIVOX_CORE = {
    WORD: 'en.word.score',
    SENT: 'en.sent.score',
    EXAM: 'en.pred.score',
    ORAL_ANSWER: 'en.asr.rec'
};

function getAuthHeaders(extra = {}) {
    const headers = {
        'Accept-Language': localStorage.getItem('locale') || 'zh-CN',
        ...runtimeCache.authHeaders,
        ...extra
    };
    try {
        const tokenHeaderName = localStorage.getItem('elt-user-token') || 'elt-user-token';
        const tokenValue = localStorage.getItem('eltUserToken');
        if (tokenValue) {
            headers[tokenHeaderName] = tokenValue;
        }
        const traceId = localStorage.getItem('tsinghuaelt-client-trace');
        if (traceId && !headers['X-Client-Trace-Id']) {
            headers['X-Client-Trace-Id'] = traceId;
        }
    } catch {}
    return headers;
}

function getCurrUserId() {
    try {
        const raw = localStorage.getItem('tsinghuayingyu-front.currUser');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.id) return parsed.id;
        }
    } catch {}
    return 0;
}

async function waitWithStop(ms, shouldStop, onTick) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (shouldStop && shouldStop()) return false;
        if (onTick) onTick(Math.ceil((end - Date.now()) / 1000));
        await sleep(Math.min(500, Math.max(50, end - Date.now())));
    }
    return true;
}

async function apiRequest(method, path, body = undefined, opts = {}) {
    const {
        retries = 3,
        ignoreCodes = [],
        shouldStop = null,
        onStatus = null
    } = opts;

    const url = path.startsWith('http') ? path : `${API_BASE}${path.startsWith('/') ? '' : '/'}${path}`;

    for (let attempt = 0; attempt <= retries; attempt++) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');

        const headers = getAuthHeaders(body !== undefined ? { 'Content-Type': 'application/json' } : {});
        const fetchOpts = { method, headers };
        if (body !== undefined) {
            fetchOpts.body = typeof body === 'string' ? body : JSON.stringify(body);
        }

        const res = await fetch(url, fetchOpts);
        let json = null;
        try {
            json = await res.json();
        } catch {
            json = null;
        }

        const msgText = String(json?.message || '');

        // 处理 429 频率限制（1分钟冷静期，同时清空窗口重新计数）
        if (res.status === 429 || json?.code === 429 || /1\s*分钟|过于频繁/.test(msgText)) {
            console.warning('[Yun] 触发平台 429 限频，自动等待 65 秒后重试...');
            const ok = await waitWithStop(65000, shouldStop, (sec) => {
                pokePageActivity();
                if (onStatus) onStatus(`触发限频(429)，${sec}s 后自动继续...`);
            });
            saveSubmitTimestamps([]);
            if (!ok) throw new Error('STOPPED');
            continue;
        }

        // 处理令牌过期（401 自动刷新一次后重试）
        if ((res.status === 401 || json?.code === 401) && attempt === 0) {
            const refreshed = await refreshAuthToken();
            if (refreshed) continue;
        }

        // 处理平台 3 秒防重复提交锁（请勿重复提交，请稍后重试）
        if (/重复提交|请勿重复|操作过于频繁|稍后重试/.test(msgText) && attempt < retries) {
            console.warning('[Yun] 触发防重复提交冷却，等待 4.5 秒后自动重试...');
            const ok = await waitWithStop(4500, shouldStop, (sec) => {
                pokePageActivity();
                if (onStatus) onStatus(`防重复提交冷却，${sec}s 后自动重试...`);
            });
            if (!ok) throw new Error('STOPPED');
            continue;
        }

        if (ignoreCodes.includes(res.status) || (json && (json.code === 200 || ignoreCodes.includes(json.code)))) {
            return json ? json.data : null;
        }

        const errMsg = msgText || `HTTP ${res.status}`;
        if (attempt < retries && (res.status >= 500 || res.status === 0)) {
            await waitWithStop(1500 * (attempt + 1), shouldStop);
            continue;
        }
        throw new Error(`API ${method} ${path} 失败: ${errMsg}`);
    }
    throw new Error(`API ${method} ${path} 超过重试次数`);
}

// ===========================================
// 新版清华社英语在线 API 封装
// ===========================================

async function getCourseDetail(courseId, opts = {}) {
    if (runtimeCache.courseDetailMap.has(String(courseId))) {
        return runtimeCache.courseDetailMap.get(String(courseId));
    }
    const data = await apiRequest('GET', `/course/${courseId}/detail`, undefined, opts);
    if (data) runtimeCache.courseDetailMap.set(String(courseId), data);
    return data;
}

async function getTextbookDetail(textbookId, opts = {}) {
    const key = `tb:${textbookId}`;
    if (runtimeCache.courseDetailMap.has(key)) {
        return runtimeCache.courseDetailMap.get(key);
    }
    const data = await apiRequest('GET', `/textbook/${textbookId}/detail`, undefined, opts);
    if (data) runtimeCache.courseDetailMap.set(key, data);
    return data;
}

async function getCatalogList(courseId, opts = {}) {
    const data = await apiRequest('GET', `/course/${courseId}/catalog/list/with/progress?user_id=0&type=0`, undefined, opts);
    if (Array.isArray(data)) runtimeCache.catalogListMap.set(String(courseId), data);
    return data || [];
}

async function getChapterContent(bizId, catalogId, contentType = 2, opts = {}) {
    const data = await apiRequest('GET', `/textbook/course/${bizId}/content/${catalogId}/list?content_type=${contentType}`, undefined, opts);
    const list = (data || []).map((item) => {
        let parsed = item.content;
        if (typeof parsed === 'string') {
            try { parsed = JSON.parse(parsed); } catch {}
        }
        return { ...item, parsedContent: parsed };
    });
    runtimeCache.contentListMap.set(`${bizId}:${catalogId}`, list);
    return list;
}

async function getExerciseEcho(contentId, bizId, contentType = 2, opts = {}) {
    const data = await apiRequest(
        'GET',
        `/question/echo/content/${contentId}/answer?content_type=${contentType}&biz_id=${bizId}`,
        undefined,
        opts
    );
    if (data) runtimeCache.exerciseEchoMap.set(Number(contentId), data);
    return data;
}

async function submitExerciseAnswer(payload, opts = {}) {
    await waitForSubmitSlot(opts);
    recordSubmitTimestamp();
    return apiRequest('POST', '/question/submit/answer', payload, opts);
}

async function submitLearningContent({ courseId, catalogId, contentId }, opts = {}) {
    const gap = CONTENT_REPORT_GAP_MS - (Date.now() - lastContentReportAt);
    if (gap > 0) {
        const ok = await waitWithStop(gap, opts.shouldStop);
        if (!ok) throw new Error('STOPPED');
    }
    lastContentReportAt = Date.now();
    return apiRequest(
        'POST',
        '/user/study/course/content/record',
        { courseId: String(courseId), catalogId: Number(catalogId), contentId: Number(contentId) },
        { ...opts, ignoreCodes: [516] }
    );
}

async function loadChallengeResult(courseId, catalogId, opts = {}) {
    return apiRequest('GET', `/user/study/course/${courseId}?catalog_id=${catalogId}`, undefined, opts);
}

async function startRechallenge(courseId, catalogId, opts = {}) {
    return apiRequest('GET', `/question/rechallenge?course_id=${courseId}&catalog_id=${catalogId}`, undefined, opts);
}

async function saveStudyTime({ bizId, contentType = 2, catalogId }, opts = {}) {
    return apiRequest(
        'POST',
        '/user/study/time/record',
        { bizId: String(bizId), contentType: Number(contentType), catalogId: Number(catalogId) },
        { ...opts, ignoreCodes: [516] }
    );
}

async function getFileDetail(fileId, opts = {}) {
    return apiRequest('GET', `/file/${fileId}`, undefined, opts);
}

// ===========================================
// Chivox 语音评测免麦直连引擎
// ===========================================

async function getChivoxSign(forceRefresh = false) {
    if (!forceRefresh && chivoxSignCache && chivoxSignCache.expireAt > Date.now()) {
        return chivoxSignCache.app;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
        const headers = getAuthHeaders({ 'Content-Type': 'application/json' });
        const res = await fetch(`${API_BASE}/chivox/sign`, {
            method: 'POST',
            headers,
            body: '{}'
        });
        if (res.status === 401 && attempt === 0) {
            const refreshed = await refreshAuthToken();
            if (refreshed) continue;
        }
        if (!res.ok) throw new Error(`Chivox sign HTTP ${res.status}`);
        const data = await res.json();
        const payload = data?.sig ? data : (data?.data || {});
        if (!payload?.sig || payload.timestamp === undefined || payload.timestamp === null) {
            throw new Error('Chivox sign 响应无效');
        }
        const app = {
            applicationId: payload.applicationId || CHIVOX_DEFAULT_APP_ID,
            sig: payload.sig,
            alg: payload.alg || 'sha1',
            timestamp: String(payload.timestamp),
            userId: String(getCurrUserId())
        };
        chivoxSignCache = { app, expireAt: Date.now() + 2100000 };
        return app;
    }
    throw new Error('Chivox sign 获取失败');
}

function fetchBinaryWithFallback(url) {
    return fetch(url)
        .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.arrayBuffer();
        })
        .catch(() => {
            if (typeof GM_xmlhttpRequest !== 'function') {
                throw new Error(`无法下载音频: ${url}`);
            }
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: 'GET',
                    url,
                    responseType: 'arraybuffer',
                    onload: (e) => {
                        if (e.status === 200 && e.response) resolve(e.response);
                        else reject(new Error(`GM_xmlhttpRequest status ${e.status}`));
                    },
                    onerror: (err) => reject(err || new Error('GM_xmlhttpRequest error'))
                });
            });
        });
}

// 解码并重采样为 16kHz 16-bit 单声道纯 PCM（不含 44 字节 WAV 头，与官方 Chivox SDK 一致）
async function decodeTo16kPcm(arrayBuffer) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('浏览器不支持 AudioContext');
    const ac = new AudioCtx();
    try {
        const decoded = await ac.decodeAudioData(arrayBuffer.slice(0));
        const targetRate = 16000;
        const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
        const offline = new OfflineAudioContext(1, frameCount, targetRate);
        const src = offline.createBufferSource();
        src.buffer = decoded;
        src.connect(offline.destination);
        src.start(0);
        const rendered = await offline.startRendering();
        const samples = rendered.getChannelData(0);

        const pcmBuf = new ArrayBuffer(samples.length * 2);
        const view = new DataView(pcmBuf);
        for (let i = 0; i < samples.length; i++) {
            const s = Math.max(-1, Math.min(1, samples[i]));
            view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        }
        return pcmBuf;
    } finally {
        try { await ac.close(); } catch {}
    }
}

async function getFallbackSpeechPcm() {
    if (cachedFallbackPcm) return cachedFallbackPcm;
    const raw = atob(oral_fallback_b64_namespaceObject.trim());
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    cachedFallbackPcm = await decodeTo16kPcm(bytes.buffer);
    return cachedFallbackPcm;
}

function sliceUtf8(text, start, end) {
    const enc = new TextEncoder().encode(text);
    if (start < 0 || end > enc.length || start > end) return '';
    return new TextDecoder('utf-8', { fatal: false }).decode(enc.slice(start, end)).replace(/\uFFFD/g, '');
}

function buildWordHighlights(refText, details) {
    const out = [];
    const totalBytes = new TextEncoder().encode(refText).length;
    (details || []).forEach((item, idx) => {
        const next = details[idx + 1];
        if (idx === 0 && item.beginindex !== 0) {
            out.push({ word: sliceUtf8(refText, 0, item.beginindex), type: 2 });
        }
        out.push({ word: sliceUtf8(refText, item.beginindex, item.endindex + 1), score: item.score, type: 1 });
        if (next && next.beginindex - 1 !== item.endindex) {
            out.push({ word: sliceUtf8(refText, item.endindex + 1, next.beginindex), type: 2 });
        }
        if (!next && totalBytes - 1 !== item.endindex) {
            out.push({ word: sliceUtf8(refText, item.endindex + 1, totalBytes), type: 2 });
        }
    });
    return out;
}

function formatAudioUrl(rawAudioUrl) {
    if (!rawAudioUrl) return '';
    if (rawAudioUrl.startsWith('http://') || rawAudioUrl.startsWith('https://')) return rawAudioUrl;
    return `https://${rawAudioUrl.replace(/:\d+/g, '')}.mp3`;
}

function formatChivoxResult(raw, refText, coreType) {
    const r = raw?.result || {};
    const ccode = raw?.ccode || {};
    const resultStr = JSON.stringify(r);
    const audio = formatAudioUrl(raw?.audioUrl);

    if (!raw?.audioUrl || (r.info && r.info.tipId === 10000)) {
        throw new Error(`Chivox 未识别到有效发音 (errId=${raw?.errId || 'none'})`);
    }

    if (coreType === CHIVOX_CORE.WORD) {
        return {
            score: r.overall ?? 0,
            accuracy: r.accuracy ?? 0,
            fluency: r.fluency?.overall ?? 0,
            integrity: r.integrity ?? 0,
            pron: r.pron ?? 0,
            audio,
            ccode,
            result: resultStr
        };
    }

    if (coreType === CHIVOX_CORE.SENT) {
        return {
            score: r.overall ?? 0,
            accuracy: r.accuracy ?? 0,
            fluency: r.fluency?.overall ?? 0,
            senseGroup: r.rhythm?.sense ?? 0,
            speed: r.fluency?.speed ?? 0,
            stress: r.rhythm?.stress ?? 0,
            integrity: r.integrity ?? 0,
            rhythm: r.rhythm?.overall ?? 0,
            pron: r.pron ?? 0,
            audio,
            words: buildWordHighlights(refText, r.details || []),
            ccode,
            result: resultStr
        };
    }

    if (coreType === CHIVOX_CORE.ORAL_ANSWER) {
        return {
            wavetime: r.wavetime ?? 0,
            rec: r.rec ?? '',
            score: r.overall ?? 0,
            pron: r.pron ?? 0,
            align: Array.isArray(r.align) ? r.align : [],
            fluency: r.fluency?.overall ?? 0,
            audio,
            speed: r.fluency?.speed ?? 0,
            pause: r.fluency?.pause ?? 0,
            ccode,
            result: resultStr
        };
    }

    if (coreType === CHIVOX_CORE.EXAM) {
        const fl = typeof r.fluency === 'object' ? r.fluency : null;
        const flatWords = (r.details || []).flatMap((d) => d.words || []);
        return {
            score: r.overall ?? 0,
            pron: r.pron ?? 0,
            wavetime: r.wavetime ?? 0,
            fluency: fl?.overall ?? (typeof r.fluency === 'number' ? r.fluency : 0),
            pause: fl?.pause ?? 0,
            speed: fl?.speed ?? 0,
            audio,
            words: buildWordHighlights(refText, flatWords),
            ccode,
            result: resultStr
        };
    }

    return { score: r.overall ?? 0, audio, ccode, result: resultStr };
}

function genUuid() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 3) | 8).toString(16);
    });
}

function runChivoxWs(wsUrl, app, requestParams, pcmBuf, meta = {}) {
    const RawWS = runtimeCache.originalWebSocket || window.WebSocket;
    const { shouldStop = null, attempt = 1, coreType = '', resName = '', refText = '' } = meta;

    return new Promise((resolve, reject) => {
        const startedAt = Date.now();
        const tokenId = genUuid();
        const chunkSize = 16384; // 每片 0.5 秒 16kHz 单声道 PCM，兼顾平滑发包与后台桌面节流
        const totalChunks = Math.max(1, Math.ceil(pcmBuf.byteLength / chunkSize));
        const diag = {
            attempt,
            coreType,
            resName,
            tokenId,
            pcmBytes: pcmBuf.byteLength,
            audioSec: Number((pcmBuf.byteLength / 32000).toFixed(2)),
            totalChunks,
            chunksSent: 0,
            stage: 'connecting',
            connectMs: 0,
            sendMs: 0,
            totalMs: 0,
            wsErrorOccurred: false,
            closeCode: null,
            closeReason: '',
            wasClean: null,
            visibility: typeof document !== 'undefined' ? document.visibilityState : 'unknown',
            refText: String(refText || '').slice(0, 50)
        };

        if (shouldStop && shouldStop()) {
            reject(new Error('STOPPED'));
            return;
        }

        runtimeCache.bypassWebSocket = true;
        let ws;
        try {
            ws = new RawWS(wsUrl);
        } catch (err) {
            runtimeCache.bypassWebSocket = false;
            diag.totalMs = Date.now() - startedAt;
            console.warn('[Chivox] WebSocket 构造失败:', diag, err);
            reject(err);
            return;
        }
        runtimeCache.bypassWebSocket = false;

        let settled = false;
        let connectTimer = null;
        let sendGuardTimer = null;
        let evalTimer = null;
        let stopPollTimer = null;
        let feedTimer = null;
        let feedChannel = typeof MessageChannel !== 'undefined' ? new MessageChannel() : null;

        const clearAllTimers = () => {
            if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
            if (sendGuardTimer) { clearTimeout(sendGuardTimer); sendGuardTimer = null; }
            if (evalTimer) { clearTimeout(evalTimer); evalTimer = null; }
            if (stopPollTimer) { clearInterval(stopPollTimer); stopPollTimer = null; }
            if (feedTimer) { clearTimeout(feedTimer); feedTimer = null; }
            if (feedChannel) {
                try { feedChannel.port1.onmessage = null; } catch {}
                try { feedChannel.port1.close(); } catch {}
                try { feedChannel.port2.close(); } catch {}
                feedChannel = null;
            }
        };

        // 使用 MessageChannel 宏任务调度分批发送：免疫虚拟桌面 / visibility=hidden 下的 1s/60s 定时器深度节流
        const scheduleFeed = (fn) => {
            if (settled) return;
            if (feedChannel) {
                feedChannel.port1.onmessage = () => {
                    if (!settled) fn();
                };
                feedChannel.port2.postMessage(0);
            } else {
                feedTimer = setTimeout(fn, 10);
            }
        };

        const done = (fn, val, isErr = false) => {
            if (settled) return;
            settled = true;
            clearAllTimers();
            diag.totalMs = Date.now() - startedAt;
            diag.visibility = typeof document !== 'undefined' ? document.visibilityState : 'unknown';
            if (isErr && val?.message !== 'STOPPED') {
                val.chivoxDiag = { ...diag };
                console.warn(`[Chivox] 评测失败 (${val?.message || val}):`, diag);
            }
            try { ws.close(); } catch {}
            fn(val);
        };

        connectTimer = setTimeout(() => {
            done(reject, new Error(`Chivox WebSocket 连接超时 (${Math.round(CHIVOX_CONNECT_TIMEOUT_MS / 1000)}s)`), true);
        }, CHIVOX_CONNECT_TIMEOUT_MS);

        stopPollTimer = setInterval(() => {
            if (shouldStop && shouldStop()) {
                done(reject, new Error('STOPPED'), false);
            }
        }, 500);

        ws.binaryType = 'arraybuffer';

        ws.onopen = () => {
            if (settled) return;
            if (connectTimer) { clearTimeout(connectTimer); connectTimer = null; }
            diag.connectMs = Date.now() - startedAt;
            diag.stage = 'sending';
            sendGuardTimer = setTimeout(() => {
                done(reject, new Error('Chivox WebSocket 发送音频超时 (45s)'), true);
            }, 45000);

            try {
                ws.send(JSON.stringify({ cmd: 'connect', param: { app, sdk: CHIVOX_SDK } }));
                ws.send(JSON.stringify({
                    cmd: 'start',
                    param: {
                        tokenId,
                        audio: { audioType: 'wav', channel: 1, sampleBytes: 2, sampleRate: 16000 },
                        request: requestParams,
                        app,
                        sdk: CHIVOX_SDK
                    }
                }));

                // 异步分批流式发送 PCM（使用 MessageChannel 免疫后台/虚拟桌面 setTimeout 60s 节流，同时保留真实拥塞背压控制）
                let offset = 0;
                const sendStartAt = Date.now();
                const sendStopCmd = () => {
                    if (settled || ws.readyState !== RawWS.OPEN) return;
                    try {
                        ws.send(JSON.stringify({ cmd: 'stop' }));
                        if (sendGuardTimer) { clearTimeout(sendGuardTimer); sendGuardTimer = null; }
                        diag.sendMs = Date.now() - sendStartAt;
                        diag.stage = 'waiting-result';
                        evalTimer = setTimeout(() => {
                            done(reject, new Error(`Chivox WebSocket 评测超时 (${Math.round(CHIVOX_EVAL_TIMEOUT_MS / 1000)}s)`), true);
                        }, CHIVOX_EVAL_TIMEOUT_MS);
                    } catch (err) {
                        done(reject, err, true);
                    }
                };
                const feedBatch = () => {
                    if (settled) return;
                    if (shouldStop && shouldStop()) {
                        done(reject, new Error('STOPPED'), false);
                        return;
                    }
                    if (ws.readyState !== RawWS.OPEN) return;

                    let sentInBatch = 0;
                    while (offset < pcmBuf.byteLength && sentInBatch < 4) {
                        if (ws.bufferedAmount > 262144 && sentInBatch > 0) break;
                        ws.send(pcmBuf.slice(offset, offset + chunkSize));
                        offset += chunkSize;
                        diag.chunksSent += 1;
                        sentInBatch += 1;
                    }

                    if (offset < pcmBuf.byteLength) {
                        if (ws.bufferedAmount > 262144) {
                            feedTimer = setTimeout(feedBatch, 50);
                        } else {
                            scheduleFeed(feedBatch);
                        }
                    } else {
                        scheduleFeed(sendStopCmd);
                    }
                };
                scheduleFeed(feedBatch);
            } catch (err) {
                done(reject, err, true);
            }
        };

        ws.onmessage = (ev) => {
            if (typeof ev.data !== 'string') return;
            try {
                const msg = JSON.parse(ev.data);
                if (msg.eof === 0 && !msg.errId) return;
                if (msg.errId && msg.errId !== 0) {
                    diag.errId = msg.errId;
                    diag.errMsg = msg.error || '';
                    done(reject, new Error(`Chivox errId=${msg.errId}: ${msg.error || ''}`), true);
                } else {
                    diag.stage = 'done';
                    done(resolve, msg, false);
                }
            } catch (err) {
                done(reject, err, true);
            }
        };

        // 对齐官方 SDK：仅记录发生过 error，让紧随其后的 onclose 上报真实 code / reason / wasClean
        ws.onerror = () => {
            diag.wsErrorOccurred = true;
        };

        ws.onclose = (ev) => {
            if (settled) return;
            diag.closeCode = ev?.code ?? null;
            diag.closeReason = ev?.reason || '';
            diag.wasClean = typeof ev?.wasClean === 'boolean' ? ev.wasClean : null;
            const reasonPart = diag.closeReason ? `, reason=${diag.closeReason}` : '';
            done(
                reject,
                new Error(`Chivox WebSocket 提前关闭 (${diag.closeCode}, stage=${diag.stage}${reasonPart})`),
                true
            );
        };
    });
}

async function evaluateSpeech({ audioFileId = '', refText = '', mode = 'sent', shouldStop = null, onStatus = null }) {
    const cleanText = stripHtml(refText);
    const wordCount = cleanText ? cleanText.split(/\s+/).length : 0;

    let coreType = CHIVOX_CORE.SENT;
    let resName = 'eng.snt.G4.A6.N1';
    const userId = getCurrUserId();
    let requestParams;

    if (mode === 'word') {
        coreType = CHIVOX_CORE.WORD;
        resName = 'eng.wrd.G4.A6.N1';
        requestParams = { coreType, res: resName, refText: cleanText, userId, attachAudioUrl: 1 };
    } else if (mode === 'oral_answer') {
        coreType = CHIVOX_CORE.ORAL_ANSWER;
        resName = 'en.asr.G4';
        requestParams = {
            coreType,
            res: resName,
            result: { details: { ext_cur_wrd: 1, gop_adjust: 0.8 } },
            userId,
            attachAudioUrl: 1
        };
    } else if (mode === 'exam' || wordCount > 20) {
        coreType = CHIVOX_CORE.EXAM;
        resName = '';
        requestParams = {
            coreType,
            refText: cleanText,
            userId,
            attachAudioUrl: 1,
            result: { details: { word: 1 } }
        };
    } else {
        coreType = CHIVOX_CORE.SENT;
        resName = 'eng.snt.G4.A6.N1';
        requestParams = { coreType, res: resName, refText: cleanText, userId, attachAudioUrl: 1 };
    }

    // 准备 16kHz 16-bit 单声道纯 PCM 音频（仅下载解码一次，重试时复用）
    let pcmBuf;
    if (audioFileId) {
        let audioUrl = audioFileId;
        if (!/^https?:\/\//i.test(audioFileId)) {
            const detail = await getFileDetail(audioFileId, { shouldStop, onStatus });
            audioUrl = detail?.url || '';
        }
        if (audioUrl) {
            const mp3Buf = await fetchBinaryWithFallback(audioUrl);
            pcmBuf = await decodeTo16kPcm(mp3Buf);
        }
    }
    if (!pcmBuf) {
        pcmBuf = await getFallbackSpeechPcm();
    }
    // 口语简答（en.asr.G4）若题干附带超长对话原音，截断前 15s（480KB）送评即可，提速并防触发时长上限
    const MAX_ORAL_ANSWER_PCM_BYTES = 15 * 32000;
    if (mode === 'oral_answer' && pcmBuf.byteLength > MAX_ORAL_ANSWER_PCM_BYTES) {
        console.log(`[Chivox] 口语简答音频较长 (${(pcmBuf.byteLength / 32000).toFixed(1)}s)，截取前 15s 送评`);
        pcmBuf = pcmBuf.slice(0, MAX_ORAL_ANSWER_PCM_BYTES);
    }

    let lastErr = null;
    for (let attempt = 1; attempt <= CHIVOX_MAX_ATTEMPTS; attempt++) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        try {
            // 首次用缓存签名，重试时强制重新向后端申请签名
            const app = await getChivoxSign(attempt > 1);
            const wsUrl = resName
                ? `${CHIVOX_SERVER}/${encodeURIComponent(coreType)}/${encodeURIComponent(resName)}?e=0&t=0&appKey=${encodeURIComponent(app.applicationId)}`
                : `${CHIVOX_SERVER}/${encodeURIComponent(coreType)}?e=0&t=0&appKey=${encodeURIComponent(app.applicationId)}`;

            const raw = await runChivoxWs(wsUrl, app, requestParams, pcmBuf, {
                shouldStop,
                attempt,
                coreType,
                resName,
                refText: cleanText
            });
            const formatted = formatChivoxResult(raw, cleanText, coreType);
            if (attempt > 1) {
                console.log(`[Chivox] 第 ${attempt} 次重试评测成功 (core=${coreType}, score=${formatted?.score ?? '-'})`);
            }
            return formatted;
        } catch (err) {
            if (err?.message === 'STOPPED') throw err;
            lastErr = err;
            chivoxSignCache = null; // 失败后清掉签名缓存，确保下次重签

            if (attempt >= CHIVOX_MAX_ATTEMPTS) {
                console.error(`[Chivox] 连续 ${CHIVOX_MAX_ATTEMPTS} 次评测失败，放弃:`, {
                    message: err?.message || String(err),
                    coreType,
                    resName,
                    pcmBytes: pcmBuf.byteLength,
                    audioSec: Number((pcmBuf.byteLength / 32000).toFixed(2)),
                    visibility: typeof document !== 'undefined' ? document.visibilityState : 'unknown',
                    refText: cleanText.slice(0, 50),
                    diag: err?.chivoxDiag || null
                });
                throw err;
            }

            const backoffMs = Math.min(2000 * attempt + Math.floor(Math.random() * 1500), 10000);
            console.warn(
                `[Chivox] 第 ${attempt}/${CHIVOX_MAX_ATTEMPTS} 次失败 (${err?.message || err})，${(backoffMs / 1000).toFixed(1)}s 后自动重连...`
            );
            const ok = await waitWithStop(backoffMs, shouldStop, (sec) => {
                pokePageActivity();
                if (onStatus) onStatus(`语音评测重试(${attempt + 1}/${CHIVOX_MAX_ATTEMPTS})，${sec}s 后重连...`);
            });
            if (!ok) throw new Error('STOPPED');
        }
    }
    throw lastErr || new Error('Chivox 语音评测失败');
}

;// CONCATENATED MODULE: ./src/topic_dom.js



// 填空题
async function doTianKone() {
    let inputs = $('.lib-fill-blank-do-input-left');

    for (let i = 0; i < user_config.loop; i++) {
        await setStatus(`第 ${i + 1} 次试错：填写答案`);

        // 先填写随机单词，获得答案
        $.each(inputs, function(i,item){
            input_in(item, getRanWord());
        });
        
        await setStatus(`第 ${i + 1} 次试错：等待提交`);
        await sleep(inputDelay());
        await setStatus(`第 ${i + 1} 次试错：提交答案`);
        await click_btn(); // Submit
        await setStatus(`第 ${i + 1} 次试错：等待继续`);
        await sleep(submitDelay());

        if (i < user_config.loop - 1) {
            await setStatus(`第 ${i + 2} 次试错：准备开始`);

            inputs = $('.lib-fill-blank-do-input-left');

            await click_btn(); // Retry
            await sleep(submitDelay());
        }

        console.log('[~] 试错:', `结束第 ${i + 1} 次试错`)
    }

    await setStatus(`答题：获取答案`);
    let answer = [], anyAnswer = false;
    $('.lib-edit-score span[data-type="1"]').each((i,item)=>{
        if(item.innerText.toLowerCase().indexOf('vary')!=-1) {
            // 任意填空
            anyAnswer = true;
            return false;
        }
        answer.push(item.innerText)
    });
    
    if(anyAnswer) {
        return;
    }

    await setStatus(`答题：准备提交答案`);
    await click_btn(); // Retry
    await sleep(submitDelay());

    // 提交正确答案
    await setStatus(`答题：填写答案`);
    inputs = $('.lib-fill-blank-do-input-left');
    $(inputs).each((i,item)=>{
        input_in(item, answer[i]);
    });
    
    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

// 录音题
async function doReadRepeat() {
    let sum_record = 0;

    if($('.lib-oral-container-top').length!=0) {
        var rec_div = $('.lib-oral-container-top')
    } else {
        var rec_div = $('.lib-listen-item-right-img')
    }
    
    rec_div.each((i,div)=>{
        if($(div).find('img[title="播放"]').length!=0){
            return true;
        };
    
        let click_record = (e) => {
            console.log('click:', e);
            $(e).find('img[title="录音"],img[title="停止"]').click();
        }
        
        setTimeout(()=>{click_record(div);}, sum_record*7000);
        setTimeout(()=>{click_record(div);}, 5000 + sum_record*7000);
        sum_record ++;
    });
    await sleep(2000 + sum_record*7000)
}

// 单选题
async function doSingleChoose() {
    let answer_map = {'A':0, 'B':1, 'C':2, 'D':3, 'E':4, 'F':5}

    for (let i = 0; i < user_config.loop; i++) {
        await setStatus(`第 ${i + 1} 次试错：填写答案`);
        // 随机选择以获得正确答案
        $('.lib-single-item-img img').click()
        
        await setStatus(`第 ${i + 1} 次试错：等待提交`);
        await sleep(inputDelay());
        await setStatus(`第 ${i + 1} 次试错：提交答案`);
        await click_btn(); // Submit
        await setStatus(`第 ${i + 1} 次试错：等待继续`);
        await sleep(submitDelay());

        if (i < user_config.loop - 1) {
            await setStatus(`第 ${i + 2} 次试错：准备开始`);

            await click_btn(); // Retry
            await sleep(submitDelay());
        }

        console.log('[~] 试错:', `结束第 ${i + 1} 次试错`)
    }

    await setStatus(`答题：获取答案`);
    let answer = []
    $('.lib-single-cs-answer').each((i,item)=>{
        answer.push(item.innerText)
    });

    await setStatus(`答题：准备提交答案`);
    await click_btn(); // Retry
    await sleep(submitDelay());

    await setStatus(`答题：填写答案`);
    $('.lib-single-box').each((i,item)=>{
        $($(item).find('.lib-single-item')[answer_map[answer[i]]]).find('img').click()
    });

    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

// 下拉选择题
async function doDropChoose() {

    for (let i = 0; i < user_config.loop; i++) {
        await setStatus(`第 ${i + 1} 次试错：填写答案`);
        // 随机选择以获得正确答案
        $('.ant-select-dropdown-menu-item').click();
        
        await setStatus(`第 ${i + 1} 次试错：等待提交`);
        await sleep(inputDelay());
        await setStatus(`第 ${i + 1} 次试错：提交答案`);
        await click_btn(); // Submit
        await setStatus(`第 ${i + 1} 次试错：等待继续`);
        await sleep(submitDelay());

        if (i < user_config.loop - 1) {
            await setStatus(`第 ${i + 2} 次试错：准备开始`);

            await click_btn(); // Retry
            await sleep(submitDelay());
        }

        console.log('[~] 试错:', `结束第 ${i + 1} 次试错`)
    }

    await setStatus(`答题：获取答案`);
    let answer = [];
    $('.wy-lib-cs-key + span').each((i,item)=>{
        answer.push(item.innerText)
    });
    
    await setStatus(`答题：准备提交答案`);
    await click_btn(); // Retry
    await sleep(submitDelay());

    await setStatus(`答题：填写答案`);
    $('.ant-select-dropdown-menu').each((i,div)=>{
        $(div).find('li').each((index, item)=>{
            if($.trim(item.innerText) == answer[i]) {
                $(item).click();
                return false;
            }
        });
    });

    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

// 角色扮演
async function doRolePlay() {
    $('.lib-role-select-item img')[0].click()
    $('.lib-role-select-start button').click()

    await sleep(120000);
}

// 听力/图片填空
async function doListenImgAnswer() {
    let inputs = $('.lib-textarea-container, .img-blank-answer');
    $.each(inputs, function(i,item){
        input_in(item, getRanPhrase());
    });
    
    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

// 托块
async function doDrag() {
    let answerbox = $('.lib-drag-answer-list');
    let boxes = $('.lib-drag-box');

    for (let i = 0; i < user_config.loop; i++) {
        await setStatus(`第 ${i + 1} 次试错：填写答案`);

        for(let i=0;i<answerbox.length;i++) {
            await dragTo(boxes[i], answerbox[i]);
        };

        await setStatus(`第 ${i + 1} 次试错：等待提交`);
        await sleep(inputDelay());
        await setStatus(`第 ${i + 1} 次试错：提交答案`);
        await click_btn(); // Submit
        await setStatus(`第 ${i + 1} 次试错：等待继续`);
        await sleep(submitDelay());
        
        if (i < user_config.loop - 1) {
            await setStatus(`第 ${i + 2} 次试错：准备开始`);

            await click_btn(); // Retry
            await sleep(submitDelay());

            answerbox = $('.lib-drag-answer-list');
            boxes = $('.lib-drag-box');
        }

        console.log('[~] 试错:', `结束第 ${i + 1} 次试错`)
    }

    await setStatus(`答题：获取答案`);
    let answer = [];
    $('.lib-drag-stu-info-answer').each((i,item)=>{
        let temp = [];
        $(item).find('span').each((j, answer)=> {
            temp.push(answer.innerText)
        });
        answer.push(temp)
    });
    
    await setStatus(`答题：准备提交答案`);
    await click_btn(); // Retry
    await sleep(submitDelay());

    await setStatus(`答题：填写答案`);
    let flag = []; // 保证每个托快只被托一次
    answerbox = $('.lib-drag-answer-list');
    boxes = $('.lib-drag-box');
    for(let i=0; i<answerbox.length; i++) {
        let dict = {}; // 保证每个 answerbox 不会有重复
        for (let j = 0; j < boxes.length; j++) {
            const text = $(boxes[j]).find('span')[0].innerText;
            if(flag[j] || dict[text]) continue;

            if(answer[i]!=undefined && answer[i].includes(text)) {
                dict[text] = true, flag[j] = true;
                await dragTo(boxes[j], answerbox[i]);
            }
        }
    };

    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

// 视频
async function doVideo() {
    await sleep(2000);

    let player = unsafeWindow['yunPlayer'];
    if(player == undefined) {
        console.error('yunPlayer is undefined!');
        return;
    }
    player.play();
    await sleep(1000);
    player.seek(player.getDuration() - 5);
    await sleep(8000);
}

// 多选
async function doMutiChoose() {
    let answer_map = {'A':0, 'B':1, 'C':2, 'D':3, 'E':4, 'F':5, 'G':6, 'H':7, 'I':8, 'J':9}

    for (let i = 0; i < user_config.loop; i++) {
        await setStatus(`第 ${i + 1} 次试错：填写答案`);

        // 随机选择以获得正确答案
        $('.lib-single-item-img img').click()
        
        await setStatus(`第 ${i + 1} 次试错：等待提交`);
        await sleep(inputDelay());
        await setStatus(`第 ${i + 1} 次试错：提交答案`);
        await click_btn(); // Submit
        await setStatus(`第 ${i + 1} 次试错：等待继续`);
        await sleep(submitDelay());

        if (i < user_config.loop - 1) {
            await setStatus(`第 ${i + 2} 次试错：准备开始`);
            await click_btn(); // Retry
            await sleep(submitDelay());
        }

        console.log('[~] 试错:', `结束第 ${i + 1} 次试错`)
    }

    await setStatus(`答题：获取答案`);
    let answer = []
    $('.lib-single-cs-answer').each((i,item)=>{
        answer.push(item.innerText)
    });

    await setStatus(`答题：准备提交答案`);
    await click_btn(); // Retry
    await sleep(submitDelay());

    await setStatus(`答题：填写答案`);
    $('.lib-single-box').each((i,item)=>{
        for(const answer_single of answer[i])
            $($(item).find('.lib-single-item')[answer_map[answer_single]]).find('img').click()
    });

    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

// 不支持体型
async function unSupposedOrSkip(params) {
    console.log('[!]', '遇到不支持体型或未选择，自动跳过。。。');
}


// EX-

async function doTF() {
    const columns = {}
    let columnsNum = 0
    $(".lib-judge-right-frist .lib-judge-right-item-text").each((i,item)=>{
        columns[item.innerText]=i;
        columnsNum++;
    })

    for (let i = 0; i < user_config.loop; i++) {
        await setStatus(`第 ${i + 1} 次试错：填写答案`);
        // 随机选择以获得正确答案
        $('.lib-judge-radio').each((i,item)=>{
            if((i+1)%columnsNum==1) item.click();
        })

        await setStatus(`第 ${i + 1} 次试错：等待提交`);
        await sleep(inputDelay());
        await setStatus(`第 ${i + 1} 次试错：提交答案`);
        await click_btn(); // Submit
        await setStatus(`第 ${i + 1} 次试错：等待继续`);
        await sleep(submitDelay());
        
        if (i < user_config.loop - 1) {
            await setStatus(`第 ${i + 2} 次试错：准备开始`);
            await click_btn(); // Retry
            await sleep(submitDelay());
        }

        console.log('[~] 试错:', `结束第 ${i + 1} 次试错`)
    }

    await setStatus(`答题：获取答案`);
    let answer = []
    $(".lib-judge-info .lib-judge-info-text").each((i,item)=>{
        answer.push(item.innerText);
    })
    //console.log(columns)
    // console.log(answer)
    await setStatus(`答题：准备提交答案`);
    await click_btn(); // Retry
    await sleep(submitDelay());

    await setStatus(`答题：填写答案`);
    let loop = 0
    let order = 0
    $('.lib-judge-radio').each((i,item)=>{
        const rightAnswer = answer[loop];
        const soTheOrder = columns[rightAnswer];

        if(order == soTheOrder){
            item.click();
        }
        if(order==columnsNum-1){
            loop++;
            order=0;
        }else{
            order++;
        }
    })

    await setStatus(`答题：等待提交`);
    await sleep(inputDelay());
}

let setStatus = async (t)=> {
    console.log('[~] 答题:', t);
    const el = document.getElementById('dom_status');
    if (el) el.textContent = '' + t;
};
;// CONCATENATED MODULE: ./src/question_bank.js


const BANK_REPO = 'Panda35064/TsingHuaELT-QuestionBank';
const REMOTE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;   // 云端题库本地缓存 12 小时
const REMOTE_404_TTL_MS = 60 * 60 * 1000;          // 未收录教程负缓存 1 小时（可手动点刷新跳过）

const memoryBankCache = new Map(); // bookId -> compiled bank
let sessionRemoteIndexCache = null; // 当前页面会话内缓存一次 index.json，刷新页面自动重新检查
let sessionRemoteIndexPromise = null;

async function gmGet(key, defVal = null) {
    try {
        if (typeof GM !== 'undefined' && typeof GM.getValue === 'function') {
            return await GM.getValue(key, defVal);
        }
        if (typeof GM_getValue === 'function') {
            return GM_getValue(key, defVal);
        }
    } catch {}
    return defVal;
}

async function gmSet(key, val) {
    try {
        if (typeof GM !== 'undefined' && typeof GM.setValue === 'function') {
            return await GM.setValue(key, val);
        }
        if (typeof GM_setValue === 'function') {
            return GM_setValue(key, val);
        }
    } catch {}
}

async function gmDelete(key) {
    try {
        if (typeof GM !== 'undefined' && typeof GM.deleteValue === 'function') {
            return await GM.deleteValue(key);
        }
        if (typeof GM_deleteValue === 'function') {
            return GM_deleteValue(key);
        }
    } catch {}
}

// 从课程详情提取全站统一的教程标识（班级课程统一指向 parentId，公共标准课指向自身 id）
function getBookMeta(courseDetail, route = null) {
    const parentId = courseDetail?.parentId !== undefined && courseDetail?.parentId !== null
        ? String(courseDetail.parentId).trim()
        : '';
    const selfId = courseDetail?.id !== undefined && courseDetail?.id !== null
        ? String(courseDetail.id).trim()
        : (route?.bizId ? String(route.bizId).trim() : '');
    const bookId = (parentId && parentId !== '0') ? parentId : selfId;
    const bookTitle = String(
        courseDetail?.parentTitle || courseDetail?.title || courseDetail?.name || ''
    ).trim();
    const questionBankId = Number(courseDetail?.questionBankId) || 0;
    return { bookId, bookTitle, questionBankId };
}

function normalizeTextForHash(text) {
    return stripHtml(String(text || ''))
        .toLowerCase()
        .replace(/[\s\p{P}\p{S}]+/gu, '');
}

// 轻量无依赖 FNV-1a 32 位哈希（8 位小写十六进制）
function fnv1aHex(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
}

// 计算题目内容指纹（用于在跨班修改/克隆导致 questionId 变更时兜底匹配）
function computeQuestionHash(q) {
    if (!q) return '';
    const parts = [String(q.type || '')];
    const stem = normalizeTextForHash(q.stemNoLabel || q.stem || '');
    if (stem) parts.push(stem);
    const inst = normalizeTextForHash(q.instructionNoLabel || q.instruction || '');
    if (!stem && inst) parts.push(inst);

    const ext = safeJsonParse(q.extension, q.extension);
    if (Array.isArray(ext)) {
        const vals = ext.map((x) => normalizeTextForHash(x?.val || x?.text || '')).filter(Boolean);
        if (vals.length) parts.push(vals.join('|'));
    } else if (ext && typeof ext === 'object') {
        if (Array.isArray(ext.dialog)) {
            parts.push(ext.dialog.map((d) => normalizeTextForHash(d?.text || '')).filter(Boolean).join('|'));
        }
        if (Array.isArray(ext.topic)) {
            parts.push(ext.topic.map((t) => normalizeTextForHash(t?.text || '')).filter(Boolean).join('|'));
        }
        if (Array.isArray(ext.option)) {
            parts.push(ext.option.map((o) => normalizeTextForHash(o?.val || o?.text || '')).filter(Boolean).join('|'));
        }
        if (Array.isArray(ext.drag)) {
            parts.push(ext.drag.map((d) => normalizeTextForHash(d?.text || '')).filter(Boolean).join('|'));
        }
    }
    return fnv1aHex(parts.join('::'));
}

function getMirrorUrlsForPath(rel, { bustCache = false } = {}) {
    const qs = bustCache ? `?t=${Date.now()}` : '';
    return [
        {
            name: 'gh-proxy',
            url: `https://v4.gh-proxy.org/https://raw.githubusercontent.com/${BANK_REPO}/main/${rel}${qs}`
        },
        {
            name: 'jsdelivr',
            url: `https://cdn.jsdelivr.net/gh/${BANK_REPO}@main/${rel}`
        },
        {
            name: 'github-raw',
            url: `https://raw.githubusercontent.com/${BANK_REPO}/main/${rel}${qs}`
        }
    ];
}

function getMirrorUrls(bookId, opts = {}) {
    const rel = `banks/${encodeURIComponent(bookId)}.json`;
    return getMirrorUrlsForPath(rel, opts);
}

function fetchJsonUrl(url, timeoutMs = 10000) {
    if (typeof GM_xmlhttpRequest === 'function') {
        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url,
                timeout: timeoutMs,
                headers: { Accept: 'application/json' },
                onload: (res) => {
                    if (res.status === 200) {
                        try {
                            resolve({ status: 200, data: JSON.parse(res.responseText) });
                        } catch (err) {
                            reject(new Error(`JSON 解析失败: ${err.message}`));
                        }
                    } else {
                        resolve({ status: res.status || 0, data: null });
                    }
                },
                onerror: () => reject(new Error('网络错误')),
                ontimeout: () => reject(new Error('请求超时'))
            });
        });
    }
    return fetch(url).then(async (r) => {
        if (r.status === 200) return { status: 200, data: await r.json() };
        return { status: r.status, data: null };
    });
}

async function fetchRemoteBankJson(bookId, { bustCache = false } = {}) {
    const mirrors = getMirrorUrls(bookId, { bustCache });
    let notFoundCount = 0;
    let lastError = '';

    for (const m of mirrors) {
        try {
            const res = await fetchJsonUrl(m.url, 10000);
            if (res.status === 200 && res.data && typeof res.data.questions === 'object') {
                console.log(`[QuestionBank] 云端题库拉取成功 (${m.name}): bookId=${bookId}, ver=${res.data.bankVersion || '-'}, count=${Object.keys(res.data.questions).length}`);
                return { ok: true, data: res.data, mirror: m.name };
            }
            if (res.status === 404) {
                notFoundCount += 1;
                // 连续两个源确认 404 即可判定仓库尚未收录该教程，避免白等第三个源
                if (notFoundCount >= 2) {
                    return { ok: false, notFound: true };
                }
            } else {
                lastError = `${m.name} HTTP ${res.status}`;
            }
        } catch (err) {
            lastError = `${m.name} ${err?.message || err}`;
        }
    }
    return {
        ok: false,
        notFound: notFoundCount > 0 && notFoundCount === mirrors.length,
        error: lastError || '云端题库拉取失败'
    };
}

// 轻量拉取题库仓库 index.json（<1KB），用于打开/刷新页面时自动检测云端是否有新版本
async function fetchRemoteIndexJson({ force = false } = {}) {
    if (!force && sessionRemoteIndexCache) return sessionRemoteIndexCache;
    if (!force && sessionRemoteIndexPromise) return sessionRemoteIndexPromise;

    sessionRemoteIndexPromise = (async () => {
        const mirrors = getMirrorUrlsForPath('index.json', { bustCache: true });
        for (const m of mirrors) {
            try {
                const res = await fetchJsonUrl(m.url, 8000);
                if (res.status === 200 && res.data && typeof res.data.books === 'object') {
                    sessionRemoteIndexCache = res.data;
                    return res.data;
                }
            } catch {}
        }
        return null;
    })();

    try {
        return await sessionRemoteIndexPromise;
    } finally {
        sessionRemoteIndexPromise = null;
    }
}

function isRemoteMetaNewer(remoteMeta, cachedData) {
    if (!remoteMeta || typeof remoteMeta !== 'object') return false;
    if (!cachedData || typeof cachedData.questions !== 'object') return true;
    const remoteVer = String(remoteMeta.bankVersion || '').trim();
    const cachedVer = String(cachedData.bankVersion || '').trim();
    if (remoteVer && remoteVer !== cachedVer) return true;
    const remoteCount = Number(remoteMeta.questionCount) || 0;
    const cachedCount = Number(cachedData.questionCount) || Object.keys(cachedData.questions).length;
    if (remoteCount > 0 && remoteCount !== cachedCount) return true;
    const remoteDate = String(remoteMeta.updatedAt || '').trim();
    const cachedDate = String(cachedData.updatedAt || '').trim();
    if (remoteDate && remoteDate !== cachedDate) return true;
    return false;
}

function compileBank(bookId, remoteData, localData) {
    const byId = new Map();
    const byHash = new Map();
    const putEntry = (qid, entry, origin) => {
        if (!entry || entry.answer === undefined || entry.answer === null || entry.answer === '') return;
        const normalized = {
            type: entry.type || '',
            answer: entry.answer,
            hash: entry.hash || '',
            verified: !!entry.verified,
            sub: !!entry.sub,
            origin
        };
        byId.set(String(qid), normalized);
        if (normalized.hash && !byHash.has(normalized.hash)) {
            byHash.set(normalized.hash, normalized);
        }
    };

    const hasRemote = !!(remoteData && typeof remoteData.questions === 'object' && Object.keys(remoteData.questions).length > 0);
    const localQCount = (localData && typeof localData.questions === 'object') ? Object.keys(localData.questions).length : 0;
    const localRemovedIds = Array.isArray(localData?.removedQuestionIds) ? localData.removedQuestionIds.map(String) : [];
    const hasLocal = localQCount > 0 || localRemovedIds.length > 0;

    if (hasRemote) {
        const removedSet = new Set(localRemovedIds);
        for (const [qid, entry] of Object.entries(remoteData.questions)) {
            if (removedSet.has(String(qid))) continue;
            putEntry(qid, entry, 'remote');
        }
    }
    // 本地导入的题库/修复补丁优先级更高（覆盖同题或补充新题）
    if (localQCount > 0) {
        for (const [qid, entry] of Object.entries(localData.questions)) {
            putEntry(qid, entry, 'local');
        }
    }

    let source = 'none';
    if (hasLocal && hasRemote) source = 'merged';
    else if (hasLocal) source = 'local';
    else if (hasRemote) source = 'remote';

    const remoteVersion = String(remoteData?.bankVersion || '').trim();
    const localVersion = String(localData?.bankVersion || '').trim();
    const bankVersion = source === 'local'
        ? localVersion
        : (remoteVersion || localVersion);

    return {
        bookId: String(bookId),
        bookTitle: localData?.bookTitle || remoteData?.bookTitle || '',
        bankVersion,
        remoteVersion,
        localVersion,
        updatedAt: localData?.updatedAt || remoteData?.updatedAt || '',
        source,
        count: byId.size,
        remoteCount: hasRemote ? Object.keys(remoteData.questions).length : 0,
        localCount: localQCount + localRemovedIds.length,
        byId,
        byHash
    };
}

// 加载指定教程的题库（自动合并本地导入 + 云端 GitHub 缓存/拉取）
async function loadBookBank(bookId, { forceRemote = false } = {}) {
    const id = String(bookId || '').trim();
    if (!id) {
        return compileBank('', null, null);
    }

    if (!forceRemote && memoryBankCache.has(id)) {
        return memoryBankCache.get(id);
    }

    const localData = await gmGet(`bank_local_${id}`, null);
    const cachedRemote = await gmGet(`bank_remote_${id}`, null);
    let remoteData = null;

    const now = Date.now();
    const cacheValid = !forceRemote && cachedRemote && (
        (cachedRemote.data && (now - Number(cachedRemote.fetchedAt || 0)) < REMOTE_CACHE_TTL_MS) ||
        (cachedRemote.notFound && (now - Number(cachedRemote.fetchedAt || 0)) < REMOTE_404_TTL_MS)
    );

    if (cacheValid) {
        remoteData = cachedRemote.data || null;
    } else {
        const fetched = await fetchRemoteBankJson(id, { bustCache: forceRemote });
        if (fetched.ok && fetched.data) {
            remoteData = fetched.data;
            await gmSet(`bank_remote_${id}`, { fetchedAt: now, notFound: false, data: fetched.data });
        } else if (fetched.notFound) {
            remoteData = null;
            await gmSet(`bank_remote_${id}`, { fetchedAt: now, notFound: true, data: null });
        } else if (cachedRemote?.data) {
            // 网络波动时降级复用旧云端缓存
            remoteData = cachedRemote.data;
        }
    }

    const compiled = compileBank(id, remoteData, localData);
    memoryBankCache.set(id, compiled);
    return compiled;
}

// 打开/刷新页面时轻量比对 index.json，发现云端新版本或新收录教程时自动拉取更新
async function checkRemoteBankUpdate(bookId, { forceIndex = false } = {}) {
    const id = String(bookId || '').trim();
    if (!id) return { checked: false, updated: false, bank: null };

    const indexData = await fetchRemoteIndexJson({ force: forceIndex });
    if (!indexData || typeof indexData.books !== 'object') {
        return { checked: false, updated: false, bank: memoryBankCache.get(id) || null };
    }

    const remoteMeta = indexData.books[id];
    const localData = await gmGet(`bank_local_${id}`, null);
    const cachedRemote = await gmGet(`bank_remote_${id}`, null);
    const now = Date.now();

    if (!remoteMeta) {
        if (!cachedRemote?.data) {
            await gmSet(`bank_remote_${id}`, { fetchedAt: now, notFound: true, data: null });
        }
        return { checked: true, updated: false, notFound: true, bank: memoryBankCache.get(id) || compileBank(id, cachedRemote?.data || null, localData) };
    }

    if (!isRemoteMetaNewer(remoteMeta, cachedRemote?.data)) {
        // 云端已是最新版，顺手续期缓存时间戳
        if (cachedRemote?.data) {
            await gmSet(`bank_remote_${id}`, { ...cachedRemote, fetchedAt: now });
        }
        return { checked: true, updated: false, bank: memoryBankCache.get(id) || compileBank(id, cachedRemote?.data || null, localData) };
    }

    const prevVersion = String(cachedRemote?.data?.bankVersion || '').trim();
    const targetVersion = String(remoteMeta.bankVersion || '').trim();
    console.log(`[QuestionBank] 检测到云端题库有更新 (${id}): ${prevVersion || '无/旧版'} → ${targetVersion || '新版'}，正在自动拉取...`);

    const fetched = await fetchRemoteBankJson(id, { bustCache: true });
    if (fetched.ok && fetched.data) {
        await gmSet(`bank_remote_${id}`, { fetchedAt: now, notFound: false, data: fetched.data });
        const compiled = compileBank(id, fetched.data, localData);
        memoryBankCache.set(id, compiled);
        const newVersion = String(fetched.data.bankVersion || targetVersion || '').trim();
        console.log(`[QuestionBank] 云端题库自动更新完成 (${id}): ${newVersion || '已更新'} (${compiled.remoteCount} 题)`);
        return {
            checked: true,
            updated: true,
            prevVersion,
            newVersion,
            bank: compiled
        };
    }

    return { checked: true, updated: false, bank: memoryBankCache.get(id) || compileBank(id, cachedRemote?.data || null, localData) };
}

function getCachedBookBank(bookId) {
    return memoryBankCache.get(String(bookId || '').trim()) || null;
}

function invalidateBookBankMemory(bookId) {
    if (bookId) memoryBankCache.delete(String(bookId).trim());
    else memoryBankCache.clear();
}

function serializeBankAnswer(ans) {
    if (ans === undefined || ans === null) return null;
    if (typeof ans === 'string') return ans || null;
    return JSON.stringify(ans);
}

// 验证仅靠内容 Hash 命中时的 idx 兼容性，防止克隆题更换选项 ID 后误交
function isAnswerCompatibleWithQuestion(q, ans) {
    const ext = safeJsonParse(q.extension, q.extension);
    switch (q.type) {
        case 'choice_single': {
            if (typeof ans !== 'string' || !Array.isArray(ext)) return false;
            return ext.some((o) => String(o.idx) === ans);
        }
        case 'choice_multiple': {
            const arr = Array.isArray(ans) ? ans : safeJsonParse(ans, null);
            if (!Array.isArray(arr) || !arr.length || !Array.isArray(ext)) return false;
            const validIds = new Set(ext.map((o) => String(o.idx)));
            return arr.every((id) => validIds.has(String(id)));
        }
        case 'judge_basic':
            return ans === '0' || ans === '1';
        case 'essay_writing':
        case 'essay_translate':
        case 'essay_questions_answers': {
            const obj = typeof ans === 'object' ? ans : safeJsonParse(ans, null);
            return !!(obj && typeof obj.answer === 'string' && obj.answer.trim());
        }
        default: {
            // 其他结构化题型（填空/下拉/拖拽/改错）只在 idx 与当前题完全匹配时才接受 Hash 兜底
            const arr = Array.isArray(ans) ? ans : safeJsonParse(ans, null);
            if (!Array.isArray(arr) || !arr.length) return false;
            const rawStr = JSON.stringify({ stem: q.stem || '', ext: q.extension || '' });
            return arr.every((item) => item && item.idx && rawStr.includes(String(item.idx)));
        }
    }
}

// 查询单道叶子题在题库中的可直接提交答案字符串（null 表示未命中）
function lookupQuestionAnswer(bank, q) {
    if (!bank || !bank.count || !q) return null;

    // 1. 主键：questionId 精确命中
    const byId = bank.byId.get(String(q.id));
    if (byId && (!byId.type || byId.type === q.type)) {
        const serialized = serializeBankAnswer(byId.answer);
        if (serialized) return { answer: serialized, matchBy: 'id', origin: byId.origin };
    }

    // 2. 兜底：题干与选项内容指纹匹配（严格校验 idx 兼容性）
    const hash = computeQuestionHash(q);
    if (hash) {
        const byHash = bank.byHash.get(hash);
        if (byHash && byHash.type === q.type && isAnswerCompatibleWithQuestion(q, byHash.answer)) {
            const serialized = serializeBankAnswer(byHash.answer);
            if (serialized) return { answer: serialized, matchBy: 'hash', origin: byHash.origin };
        }
    }

    return null;
}

// 导入本地 JSON 题库文件（自动合并到对应 bookId 的本地存储中，立即可用）
async function importLocalBankJson(jsonText, currentBookId = '') {
    let parsed;
    try {
        parsed = JSON.parse(String(jsonText || ''));
    } catch (err) {
        throw new Error(`JSON 格式错误: ${err.message}`);
    }

    const bookId = String(parsed?.bookId || '').trim();
    if (!bookId) throw new Error('题库文件缺少有效的 bookId 字段');
    const hasQuestionsObj = parsed?.questions && typeof parsed.questions === 'object' && !Array.isArray(parsed.questions);
    const hasRemovedArr = Array.isArray(parsed?.removedQuestionIds);
    if (!hasQuestionsObj && !hasRemovedArr) {
        throw new Error('题库文件缺少有效的 questions 对象');
    }

    const existing = await gmGet(`bank_local_${bookId}`, null);
    const mergedQuestions = { ...(existing?.questions || {}) };
    const removedSet = new Set(Array.isArray(existing?.removedQuestionIds) ? existing.removedQuestionIds.map(String) : []);
    let importedCount = 0;
    let addedCount = 0;
    let removedCount = 0;

    if (hasRemovedArr) {
        for (const rid of parsed.removedQuestionIds) {
            const k = String(rid);
            if (mergedQuestions[k]) {
                delete mergedQuestions[k];
            }
            if (!removedSet.has(k)) {
                removedSet.add(k);
                removedCount += 1;
            }
        }
    }

    for (const [qid, entry] of Object.entries(parsed.questions || {})) {
        if (!entry || entry.answer === undefined || entry.answer === null || entry.answer === '') continue;
        removedSet.delete(String(qid));
        if (!mergedQuestions[qid]) addedCount += 1;
        mergedQuestions[qid] = {
            type: entry.type || '',
            answer: entry.answer,
            ...(entry.hash ? { hash: entry.hash } : {}),
            ...(entry.verified ? { verified: true } : {}),
            ...(entry.sub ? { sub: true } : {})
        };
        importedCount += 1;
    }

    if (importedCount === 0 && removedCount === 0) {
        throw new Error('该题库文件中没有可用的答案条目');
    }

    const resolvedVersion = String(parsed.bankVersion || parsed.baseBankVersion || existing?.bankVersion || '').trim();
    const removedList = Array.from(removedSet).sort((a, b) => Number(a) - Number(b));
    const saved = {
        schemaVersion: 1,
        bookId,
        bookTitle: String(parsed.bookTitle || existing?.bookTitle || '').trim(),
        questionBankId: Number(parsed.questionBankId || existing?.questionBankId) || 0,
        ...(resolvedVersion ? { bankVersion: resolvedVersion } : {}),
        ...(removedList.length ? { removedQuestionIds: removedList } : {}),
        updatedAt: new Date().toISOString().slice(0, 10),
        questionCount: Object.keys(mergedQuestions).length,
        questions: mergedQuestions
    };

    await gmSet(`bank_local_${bookId}`, saved);
    memoryBankCache.delete(bookId);

    return {
        ok: true,
        bookId,
        bookTitle: saved.bookTitle,
        bankVersion: saved.bankVersion || '',
        importedCount,
        addedCount,
        removedCount,
        totalCount: saved.questionCount,
        matchesCurrentBook: !currentBookId || String(currentBookId) === bookId
    };
}

async function clearLocalBank(bookId) {
    const id = String(bookId || '').trim();
    if (!id) return;
    await gmDelete(`bank_local_${id}`);
    memoryBankCache.delete(id);
}

// 触发浏览器下载 JSON 文件
function downloadJsonFile(filename, dataObj) {
    const text = JSON.stringify(dataObj, null, 2) + '\n';
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        try { document.body.removeChild(a); } catch {}
        URL.revokeObjectURL(url);
    }, 1000);
}

;// CONCATENATED MODULE: ./src/new_solver.js





// 新版全部 24 种题型枚举（与站点 src-*.js 保持 1:1 一致）
const Q_TYPE = {
    SingleChoice: 'choice_single',
    MultipleChoice: 'choice_multiple',
    FillBlank: 'fill_base',
    FillBlankDialogue: 'fill_dialog',
    FillBlankImg: 'fill_image',
    FillBlankCloze: 'fill_word_selection',
    FillBlankClozeMN: 'fill_mchoosen',
    Judge: 'judge_basic',
    JudgeHigh: 'judge_advanced',
    Writing: 'essay_writing',
    Translate: 'essay_translate',
    QuestionsAndAnswers: 'essay_questions_answers',
    CorrectWrong: 'correction_error',
    DragDropOne: 'matching_onetoonedrag',
    DragDropMany: 'matching_onetomanydrag',
    DragDropFillBlank: 'matching_dragfillblank',
    DropDownImg: 'matching_imagedropdown',
    DropDownParagraph: 'matching_paragraphdropdown',
    CombinationQuestion: 'combined_basic',
    ReadingComprehension: 'combined_read_comprehension',
    OralBrief: 'oral_simple_speak',
    ListenAndRepeat: 'oral_follow_along',
    RolePlay: 'oral_roleplay',
    Words: 'oral_vocabulary_learning'
};

// 章节内容块类型枚举（GY）
const CONTENT_TYPE_ENUM = {
    Content: 5,
    Audio: 8,
    Video: 9,
    AudioPage: 11,
    VideoPage: 12,
    DoubleLanguagePage: 13,
    Exercise: 14,
    Annex: 15
};

const ORAL_TYPES = new Set([
    Q_TYPE.OralBrief,
    Q_TYPE.ListenAndRepeat,
    Q_TYPE.RolePlay,
    Q_TYPE.Words
]);

const ESSAY_TYPES = new Set([
    Q_TYPE.Writing,
    Q_TYPE.Translate,
    Q_TYPE.QuestionsAndAnswers
]);

function parseReaderRoute() {
    const m = location.pathname.match(/\/course_center\/reader\/(student_course|public_course|textbook)\/(\d+)/);
    if (!m) return null;
    return {
        readerType: m[1],
        bizId: m[2],
        contentType: m[1] === 'textbook' ? 1 : 2
    };
}

function isNewReaderPage() {
    return !!parseReaderRoute() || !!document.querySelector('.textbook-preview-layout');
}

// 获取当前可见章节的 catalogId
function getActiveCatalogId() {
    const sections = Array.from(document.querySelectorAll('.chapter-section[data-catalog-id]'));
    // 翻页模式下只有一个可见的 chapter-section
    const visible = sections.filter((el) => {
        const style = getComputedStyle(el);
        return style.display !== 'none' && style.visibility !== 'hidden' && el.getBoundingClientRect().height > 0;
    });

    if (visible.length === 1) {
        return Number(visible[0].getAttribute('data-catalog-id')) || 0;
    }
    if (visible.length > 1) {
        // 流式模式下找距离阅读区顶部最近的章节
        const container = document.querySelector('.textbook-preview-content');
        const topEdge = container ? container.getBoundingClientRect().top : 0;
        let best = visible[0];
        let bestDist = Infinity;
        for (const el of visible) {
            const rect = el.getBoundingClientRect();
            if (rect.bottom > topEdge + 10) {
                const dist = Math.abs(rect.top - topEdge);
                if (dist < bestDist) {
                    bestDist = dist;
                    best = el;
                }
            }
        }
        return Number(best.getAttribute('data-catalog-id')) || 0;
    }

    // 兜底：读第一个 data-catalog-id
    const anyEl = document.querySelector('[data-catalog-id]');
    return anyEl ? (Number(anyEl.getAttribute('data-catalog-id')) || 0) : 0;
}

function getPaginationInfo() {
    const textEl = document.querySelector('.preview-pagination .pagination-text');
    const btns = Array.from(document.querySelectorAll('.preview-pagination button.pagination-btn'));
    const prevBtn = btns[0] || null;
    const nextBtn = btns[1] || null;
    let current = 0;
    let total = 0;
    if (textEl) {
        const m = (textEl.textContent || '').trim().match(/(\d+)\s*\/\s*(\d+)/);
        if (m) {
            current = Number(m[1]);
            total = Number(m[2]);
        }
    }
    return {
        isPagination: btns.length >= 2,
        prevBtn,
        nextBtn,
        prevDisabled: !prevBtn || prevBtn.disabled,
        nextDisabled: !nextBtn || nextBtn.disabled,
        current,
        total,
        label: total > 0 ? `${current}/${total}` : ''
    };
}

// 确保处于翻页模式（便于逐页自动推进）
async function ensurePaginationMode() {
    if (getPaginationInfo().isPagination) return true;
    const modeBtns = Array.from(document.querySelectorAll('.read-mode-button'));
    const pageBtn = modeBtns.find((el) => (el.textContent || '').includes('翻页'));
    if (pageBtn) {
        pageBtn.click();
        for (let i = 0; i < 20; i++) {
            await sleep(250);
            if (getPaginationInfo().isPagination) return true;
        }
    }
    return getPaginationInfo().isPagination;
}

// 刷新当前页 UI（通过轻微切换前后页触发 Vue 重新加载，不整页刷新）
async function refreshCurrentPageView() {
    const info = getPaginationInfo();
    if (!info.isPagination) return;
    if (!info.prevDisabled && info.prevBtn) {
        info.prevBtn.click();
        await sleep(450);
        const info2 = getPaginationInfo();
        if (info2.nextBtn && !info2.nextBtn.disabled) info2.nextBtn.click();
        await sleep(600);
    } else if (!info.nextDisabled && info.nextBtn) {
        info.nextBtn.click();
        await sleep(450);
        const info2 = getPaginationInfo();
        if (info2.prevBtn && !info2.prevBtn.disabled) info2.prevBtn.click();
        await sleep(600);
    }
}

// 翻到下一页并等待新章节 DOM 加载完成
async function goToNextPage(prevCatalogId, shouldStop) {
    const info = getPaginationInfo();
    if (!info.isPagination) return { ok: false, reason: 'not-pagination' };
    if (info.nextDisabled) {
        if (info.total > 0 && info.current >= info.total) {
            return { ok: false, reason: 'last-page' };
        }
        return { ok: false, reason: 'locked' };
    }
    info.nextBtn.click();
    for (let i = 0; i < 40; i++) {
        if (shouldStop && shouldStop()) return { ok: false, reason: 'stopped' };
        await sleep(300);
        const nowId = getActiveCatalogId();
        const loading = document.querySelector('.chapter-loading, .exercise-loading');
        if (nowId && nowId !== prevCatalogId && !loading) {
            await sleep(400);
            return { ok: true, catalogId: nowId };
        }
    }
    return { ok: true, catalogId: getActiveCatalogId() };
}

// 保持页面活跃（避免 10 分钟无操作被停止计时上报）
function pokeActivity() {
    try {
        window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 120, clientY: 120 }));
    } catch {}
}

// 查找 Vue 3 阅读器组件树中的响应式目录、节点跳转与进度刷新回调（兼容生产构建）
function findReaderVueContext() {
    const appEl = document.getElementById('app');
    const roots = [
        appEl?._vnode,
        appEl?.__vue_app__?._container?._vnode,
        appEl?.__vue_app__?._instance?.subTree
    ].filter(Boolean);
    if (!roots.length) return null;

    const visited = new Set();
    const ctx = {
        treeData: null,
        onSelectNode: null,
        onSelectNodePreferred: false,
        onSubmitCourseLearningContent: null,
        onLoadChallengeResult: null
    };

    function walk(vnode) {
        if (!vnode || typeof vnode !== 'object' || visited.has(vnode)) return;
        visited.add(vnode);
        const comp = vnode.component;
        if (comp) {
            const p = comp.props || {};
            const vp = vnode.props || comp.vnode?.props || {};
            const hasTree = Array.isArray(p.treeData) && p.treeData.length > 0;
            const hasVpTree = Array.isArray(vp.treeData) && vp.treeData.length > 0;
            if (!ctx.treeData && (hasTree || hasVpTree)) {
                ctx.treeData = hasTree ? p.treeData : vp.treeData;
            }
            // Vue 3 中 emits 回调（如 onSelectNode）挂载在 vnode.props 而非 comp.props
            const selectFn = typeof vp.onSelectNode === 'function'
                ? vp.onSelectNode
                : (typeof p.onSelectNode === 'function' ? p.onSelectNode : null);
            if (selectFn) {
                if ((hasTree || hasVpTree) && !ctx.onSelectNodePreferred) {
                    ctx.onSelectNode = selectFn;
                    ctx.onSelectNodePreferred = true;
                } else if (!ctx.onSelectNode) {
                    ctx.onSelectNode = selectFn;
                }
            }
            const submitContentFn = typeof p.onSubmitCourseLearningContent === 'function'
                ? p.onSubmitCourseLearningContent
                : (typeof vp.onSubmitCourseLearningContent === 'function' ? vp.onSubmitCourseLearningContent : null);
            if (!ctx.onSubmitCourseLearningContent && submitContentFn) {
                ctx.onSubmitCourseLearningContent = submitContentFn;
            }
            const challengeFn = typeof p.onLoadChallengeResult === 'function'
                ? p.onLoadChallengeResult
                : (typeof vp.onLoadChallengeResult === 'function' ? vp.onLoadChallengeResult : null);
            if (!ctx.onLoadChallengeResult && challengeFn) {
                ctx.onLoadChallengeResult = challengeFn;
            }
            if (comp.subTree) walk(comp.subTree);
        }
        if (Array.isArray(vnode.children)) {
            for (const c of vnode.children) walk(c);
        }
        if (Array.isArray(vnode.dynamicChildren)) {
            for (const c of vnode.dynamicChildren) walk(c);
        }
        if (vnode.suspense?.activeBranch) walk(vnode.suspense.activeBranch);
    }

    for (const r of roots) walk(r);
    return (ctx.treeData || ctx.onSelectNode || ctx.onSubmitCourseLearningContent || ctx.onLoadChallengeResult) ? ctx : null;
}

// 复刻站点 catalog-progress 聚合逻辑：自底向上重算各父级节点进度百分比
function recalcCatalogTreeProgress(tree) {
    const clamp = (v) => {
        const n = Number(v);
        return Number.isFinite(n) ? Math.min(Math.max(n, 0), 100) : 0;
    };
    const walk = (node) => {
        let sum = 0;
        let count = 0;
        if (Number(node.currentStudyItemNum || 0) > 0) {
            sum += clamp(node.currentProgress ?? node.progress);
            count += 1;
        }
        if (Array.isArray(node.children)) {
            for (const child of node.children) {
                const r = walk(child);
                sum += r.sum;
                count += r.count;
            }
        }
        if (count > 0) {
            node.progress = Math.round(sum / count);
        }
        return { sum, count };
    };
    for (const root of tree || []) walk(root);
}

// 就地将最新目录进度同步到 Vue 响应式 treeData
function syncSidebarTreeData(latestTree, vueCtx) {
    if (!vueCtx?.treeData || !Array.isArray(latestTree) || !latestTree.length) return false;
    const byId = new Map();
    const indexNodes = (nodes) => {
        for (const n of nodes || []) {
            if (n && n.id !== undefined) byId.set(Number(n.id), n);
            if (Array.isArray(n?.children) && n.children.length) indexNodes(n.children);
        }
    };
    indexNodes(latestTree);

    const applyNodes = (nodes) => {
        for (const n of nodes || []) {
            const fresh = byId.get(Number(n.id));
            if (fresh) {
                if (fresh.progress !== undefined) n.progress = fresh.progress;
                if (fresh.currentProgress !== undefined) n.currentProgress = fresh.currentProgress;
                if (fresh.lock !== undefined) n.lock = fresh.lock;
                if (fresh.currentStudyItemNum !== undefined) n.currentStudyItemNum = fresh.currentStudyItemNum;
            }
            if (Array.isArray(n?.children) && n.children.length) applyNodes(n.children);
        }
    };
    applyNodes(vueCtx.treeData);
    recalcCatalogTreeProgress(vueCtx.treeData);
    return true;
}

// 按与站点翻页完全一致的深度优先先序展平目录页节点
function flattenCatalogPages(treeData, courseDetail) {
    const raw = [];
    const dfs = (nodes) => {
        for (const n of nodes || []) {
            if (!n || n.id === undefined || n.id === null) continue;
            raw.push(n);
            if (Array.isArray(n.children) && n.children.length) dfs(n.children);
        }
    };
    dfs(Array.isArray(treeData) ? treeData : []);

    let order = 0;
    const pages = [];
    for (const n of raw) {
        if (Number(n.contentFlag) !== 0) {
            order += 1;
            pages.push({
                id: Number(n.id),
                title: String(n.title || n.name || '').trim(),
                order,
                auth: n.auth,
                preview: n.preview,
                lock: Number(n.lock || 0),
                progress: n.progress,
                currentProgress: n.currentProgress,
                currentStudyItemNum: n.currentStudyItemNum
            });
        }
    }

    const isAuthedCourse = courseDetail?.auth === undefined || Number(courseDetail?.auth) === 1;
    if (isAuthedCourse) {
        return pages.filter((p) => p.auth !== 0);
    }
    const previewPages = pages.filter((p) => Number(p.preview) === 1);
    return previewPages.length ? previewPages : pages.slice(0, 1);
}

// 判断目录节点是否为“有学习任务且尚未 100% 完成”的学习点（自动排除侧栏显示 -- 的纯静态展示页）
function isCatalogNodeUnfinished(node) {
    if (!node) return false;
    if (node.currentStudyItemNum !== undefined && node.currentStudyItemNum !== null) {
        if (Number(node.currentStudyItemNum) <= 0) return false;
    }
    const rawProg = node.currentProgress !== undefined && node.currentProgress !== null
        ? node.currentProgress
        : node.progress;
    const prog = Number(rawProg);
    return !Number.isFinite(prog) || Math.round(prog) < 100;
}

// 按课程目录顺序查找第一个未完成的学习节点（可选从某节点之后继续顺序查找）
async function findFirstUnfinishedCatalogNode({
    bizId,
    readerType,
    courseDetail,
    excludeIds = null,
    afterCatalogId = 0,
    apiOpts = {}
}) {
    if (readerType === 'textbook') return null;
    const latestTree = await getCatalogList(bizId, apiOpts);
    if (!Array.isArray(latestTree) || !latestTree.length) return null;

    // 顺手同步侧栏进度与闯关解锁状态，确保跳转前 Vue 内部 we/be 已最新
    const vueCtx = findReaderVueContext();
    if (vueCtx?.treeData) {
        syncSidebarTreeData(latestTree, vueCtx);
    }

    const pages = flattenCatalogPages(latestTree, courseDetail);
    if (!pages.length) return null;

    let startIdx = 0;
    if (afterCatalogId) {
        const curIdx = pages.findIndex((p) => p.id === Number(afterCatalogId));
        if (curIdx !== -1) startIdx = curIdx + 1;
    }

    let hasLockedUnfinished = false;
    let hasExcludedUnfinished = false;

    for (let i = startIdx; i < pages.length; i++) {
        const page = pages[i];
        if (!isCatalogNodeUnfinished(page)) continue;
        if (page.lock) {
            hasLockedUnfinished = true;
            continue;
        }
        if (excludeIds && excludeIds.has(page.id)) {
            hasExcludedUnfinished = true;
            continue;
        }
        return {
            node: page,
            index: i,
            total: pages.length,
            allDone: false,
            hasLockedUnfinished,
            hasExcludedUnfinished
        };
    }

    return {
        node: null,
        index: -1,
        total: pages.length,
        allDone: !hasLockedUnfinished && !hasExcludedUnfinished,
        hasLockedUnfinished,
        hasExcludedUnfinished
    };
}

// 无刷新直跳到指定目录节点，并等待对应章节 DOM 加载完成
async function jumpToCatalogNode(targetCatalogId, shouldStop) {
    const targetId = Number(targetCatalogId);
    if (!targetId) return { ok: false, reason: 'invalid-target' };
    if (getActiveCatalogId() === targetId && !document.querySelector('.chapter-loading, .exercise-loading')) {
        return { ok: true, catalogId: targetId, alreadyHere: true };
    }

    const vueCtx = findReaderVueContext();
    if (!vueCtx?.onSelectNode) {
        return { ok: false, reason: 'no-vue-jump' };
    }

    try {
        await vueCtx.onSelectNode(targetId);
    } catch (e) {
        console.warn('[Yun] Vue onSelectNode 跳转异常:', e);
        return { ok: false, reason: 'jump-error' };
    }

    await sleep(250);
    for (let i = 0; i < 40; i++) {
        if (shouldStop && shouldStop()) return { ok: false, reason: 'stopped' };
        const nowId = getActiveCatalogId();
        const loading = document.querySelector('.chapter-loading, .exercise-loading');
        if (nowId === targetId && !loading) {
            await sleep(350);
            return { ok: true, catalogId: targetId };
        }
        await sleep(250);
    }

    const finalId = getActiveCatalogId();
    return finalId === targetId
        ? { ok: true, catalogId: targetId }
        : { ok: false, reason: 'jump-timeout', catalogId: finalId };
}

// 实时同步目录侧栏的进度圆环（0% → ✓ / 100%）与闯关解锁状态，无需刷新整页
async function refreshSidebarProgress({ bizId, readerType, catalogId, lastContentId, apiOpts }) {
    if (readerType === 'textbook') return false;
    try {
        const vueCtx = findReaderVueContext();
        // 1. 拉取后端最新目录进度并就地更新 Vue 响应式 treeData（零额外 POST 请求）
        if (vueCtx?.treeData) {
            const latestTree = await getCatalogList(bizId, apiOpts);
            if (syncSidebarTreeData(latestTree, vueCtx)) {
                return true;
            }
        }
        // 2. 兜底：若未定位到响应式 treeData，尝试调用站点原生学习记录回调触发目录刷新
        if (vueCtx?.onSubmitCourseLearningContent && lastContentId) {
            await vueCtx.onSubmitCourseLearningContent({
                catalogId: Number(catalogId),
                contentId: Number(lastContentId)
            });
            return true;
        }
    } catch (e) {
        console.warn('[Yun] 刷新目录进度失败:', e);
    }
    return false;
}

// 题型映射到用户面板勾选项
function mapQuestionTypeToConfigKey(qType) {
    switch (qType) {
        case Q_TYPE.SingleChoice:
            return 'auto_danxuan';
        case Q_TYPE.MultipleChoice:
            return 'auto_duoxuan';
        case Q_TYPE.Judge:
        case Q_TYPE.JudgeHigh:
            return 'auto_panduan';
        case Q_TYPE.FillBlank:
        case Q_TYPE.FillBlankDialogue:
        case Q_TYPE.FillBlankCloze:
        case Q_TYPE.FillBlankClozeMN:
            return 'auto_tiankong';
        case Q_TYPE.FillBlankImg:
        case Q_TYPE.Writing:
        case Q_TYPE.Translate:
        case Q_TYPE.QuestionsAndAnswers:
            return 'auto_lytk';
        case Q_TYPE.DropDownImg:
        case Q_TYPE.DropDownParagraph:
            return 'auto_dropchoose';
        case Q_TYPE.DragDropOne:
        case Q_TYPE.DragDropMany:
        case Q_TYPE.DragDropFillBlank:
            return 'auto_drag';
        case Q_TYPE.CorrectWrong:
            return 'auto_gaicuo';
        case Q_TYPE.OralBrief:
        case Q_TYPE.ListenAndRepeat:
        case Q_TYPE.Words:
            return 'auto_luyin';
        case Q_TYPE.RolePlay:
            return 'auto_roleplay';
        default:
            return null;
    }
}

function isQuestionTypeEnabled(qType) {
    const key = mapQuestionTypeToConfigKey(qType);
    if (!key) return false;
    return Array.isArray(user_config.autodo) && user_config.autodo.includes(key);
}

function flattenLeafQuestions(questionList) {
    const out = [];
    for (const q of questionList || []) {
        if (Array.isArray(q.children) && q.children.length > 0) {
            out.push(...flattenLeafQuestions(q.children));
        } else {
            out.push(q);
        }
    }
    return out;
}

function extractFillBlankIds(html) {
    if (!html) return [];
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    const spans = doc.querySelectorAll('span.zty-exercise-item-fill-blank, span[id^="zty_fb_"]');
    const ids = [];
    spans.forEach((s) => {
        const id = s.getAttribute('id');
        if (id) ids.push(id);
    });
    return ids;
}

function extractDragFillBlankGroupIds(html) {
    if (!html) return [];
    const doc = new DOMParser().parseFromString(String(html), 'text/html');
    const spans = doc.querySelectorAll('span[data-group-id]');
    const ids = [];
    spans.forEach((s) => {
        const gid = s.getAttribute('data-group-id');
        if (gid) ids.push(gid);
    });
    return ids;
}

function pickFillAnswer(ansItem, ext, strict = false) {
    if (!ansItem) return strict ? null : getRanWord();
    const optionMap = Array.isArray(ext?.option)
        ? new Map(ext.option.map((o) => [o.idx, stripHtml(o.text)]))
        : null;
    if (optionMap && ansItem.answer && optionMap.has(ansItem.answer)) {
        return optionMap.get(ansItem.answer);
    }
    // val 为后端判分候选集合（分号分隔）；standardAnswer 仅作界面展示（常含 "/" 拼接多个候选）
    const valClean = stripHtml(ansItem.val || '');
    if (valClean && !/answers?\s+will\s+vary/i.test(valClean)) {
        const firstVal = valClean.split(/[;；]/).map((s) => s.trim()).find(Boolean);
        if (firstVal) return firstVal;
    }
    const raw = ansItem.standardAnswer || ansItem.answer || '';
    const clean = stripHtml(raw);
    if (!clean || /answers?\s+will\s+vary/i.test(clean)) {
        return strict ? null : getRanWord();
    }
    const first = clean.split(/[;；/]/).map((s) => s.trim()).find(Boolean);
    return first || clean;
}

function serializeAnswer(val) {
    if (val == null) return '';
    if (typeof val === 'string') return val;
    return JSON.stringify(val);
}

// 构造某道题的试错答案（用于获取标准答案）
function buildTrialAnswer(q, attemptIdx = 0) {
    const ext = safeJsonParse(q.extension, q.extension);
    switch (q.type) {
        case Q_TYPE.SingleChoice: {
            const opts = Array.isArray(ext) ? ext : [];
            if (!opts.length) return '';
            return String(opts[attemptIdx % opts.length].idx || '');
        }
        case Q_TYPE.MultipleChoice: {
            const opts = Array.isArray(ext) ? ext : [];
            if (!opts.length) return '[]';
            return JSON.stringify([opts[attemptIdx % opts.length].idx]);
        }
        case Q_TYPE.Judge:
            return attemptIdx % 2 === 0 ? '1' : '0';

        case Q_TYPE.JudgeHigh: {
            const topics = ext?.topic || [];
            const opts = ext?.option || [];
            if (!topics.length || !opts.length) return '[]';
            return JSON.stringify(topics.map((t) => ({
                idx: t.idx,
                answer: opts[attemptIdx % opts.length].idx
            })));
        }

        case Q_TYPE.FillBlank:
        case Q_TYPE.FillBlankCloze:
        case Q_TYPE.FillBlankClozeMN: {
            const ids = extractFillBlankIds(q.stem);
            const optWords = Array.isArray(ext?.option) ? ext.option.map((o) => stripHtml(o.text)).filter(Boolean) : [];
            return JSON.stringify(ids.map((id, idx) => ({
                idx: id,
                answer: optWords.length ? optWords[(idx + attemptIdx) % optWords.length] : getRanWord()
            })));
        }

        case Q_TYPE.FillBlankDialogue: {
            const ids = [];
            for (const line of ext?.dialog || []) {
                ids.push(...extractFillBlankIds(line.text));
            }
            return JSON.stringify(ids.map((id) => ({ idx: id, answer: getRanWord() })));
        }

        case Q_TYPE.FillBlankImg: {
            const list = Array.isArray(ext) ? ext : [];
            return JSON.stringify(list.map((item) => ({ idx: item.idx, answer: getRanWord() })));
        }

        case Q_TYPE.DropDownImg:
        case Q_TYPE.DropDownParagraph: {
            const topics = ext?.topic || [];
            const opts = ext?.option || [];
            if (!topics.length || !opts.length) return '[]';
            return JSON.stringify(topics.map((t, i) => ({
                idx: t.idx,
                answer: opts[(i + attemptIdx) % opts.length].idx
            })));
        }

        case Q_TYPE.DragDropOne:
        case Q_TYPE.DragDropMany: {
            const drags = ext?.drag || [];
            const dragged = ext?.dragged || [];
            if (!drags.length || !dragged.length) return '[]';
            return JSON.stringify(drags.map((d, i) => ({
                idx: d.idx,
                answer: [dragged[(i + attemptIdx) % dragged.length].idx]
            })));
        }

        case Q_TYPE.DragDropFillBlank: {
            const drags = ext?.drag || [];
            const dragged = ext?.dragged || [];
            const groupIds = [];
            for (const d of drags) groupIds.push(...extractDragFillBlankGroupIds(d.text));
            if (!groupIds.length || !dragged.length) return '[]';
            return JSON.stringify(groupIds.map((gid, i) => ({
                idx: gid,
                answer: dragged[(i + attemptIdx) % dragged.length].idx
            })));
        }

        case Q_TYPE.CorrectWrong: {
            const list = Array.isArray(ext) ? ext : [];
            return JSON.stringify(list.map((item) => ({
                idx: item.idx,
                val: Array.from({ length: Math.max(1, Number(item.correctionCount) || 1) }, () => ({
                    error: getRanWord(),
                    right: getRanWord()
                }))
            })));
        }

        case Q_TYPE.Writing:
        case Q_TYPE.Translate:
        case Q_TYPE.QuestionsAndAnswers:
            return JSON.stringify({ answer: getRanPhrase(), annex: [] });

        default:
            return '';
    }
}

// 根据服务端返回的 answer 构造标准正确答案提交字符串（strict=true 时禁止随机词兜底，供导出/校验使用）
function buildCorrectAnswer(q, answerRaw, { strict = false } = {}) {
    if (answerRaw === undefined || answerRaw === null || answerRaw === '') return null;
    const ext = safeJsonParse(q.extension, q.extension);

    switch (q.type) {
        case Q_TYPE.SingleChoice:
        case Q_TYPE.Judge:
            return String(answerRaw).trim() || null;

        case Q_TYPE.MultipleChoice: {
            const arr = safeJsonParse(answerRaw, null);
            return Array.isArray(arr) && arr.length ? JSON.stringify(arr) : null;
        }

        case Q_TYPE.FillBlank:
        case Q_TYPE.FillBlankDialogue:
        case Q_TYPE.FillBlankImg:
        case Q_TYPE.FillBlankCloze:
        case Q_TYPE.FillBlankClozeMN: {
            const arr = safeJsonParse(answerRaw, null);
            if (!Array.isArray(arr) || !arr.length) return null;
            const out = [];
            for (const item of arr) {
                if (!item || !item.idx) continue;
                const picked = pickFillAnswer(item, ext, strict);
                if (strict && !picked) return null;
                out.push({ idx: item.idx, answer: picked || '' });
            }
            return out.length ? JSON.stringify(out) : null;
        }

        case Q_TYPE.JudgeHigh:
        case Q_TYPE.DropDownImg:
        case Q_TYPE.DropDownParagraph: {
            const arr = safeJsonParse(answerRaw, null);
            if (!Array.isArray(arr) || !arr.length) return null;
            const out = arr
                .filter((item) => item && item.idx && item.answer !== undefined)
                .map((item) => ({ idx: item.idx, answer: item.answer }));
            return out.length ? JSON.stringify(out) : null;
        }

        case Q_TYPE.DragDropOne:
        case Q_TYPE.DragDropMany: {
            const arr = safeJsonParse(answerRaw, null);
            if (!Array.isArray(arr) || !arr.length) return null;
            const out = arr
                .filter((item) => item && item.idx)
                .map((item) => ({
                    idx: item.idx,
                    answer: Array.isArray(item.answer) ? item.answer : (item.answer ? [item.answer] : [])
                }))
                .filter((item) => item.answer.length > 0);
            return out.length ? JSON.stringify(out) : null;
        }

        case Q_TYPE.DragDropFillBlank: {
            const arr = safeJsonParse(answerRaw, null);
            if (!Array.isArray(arr) || !arr.length) return null;
            const out = arr
                .filter((item) => item && item.idx)
                .map((item) => ({
                    idx: item.idx,
                    answer: Array.isArray(item.answer) ? item.answer[0] : item.answer
                }))
                .filter((item) => !!item.answer);
            return out.length ? JSON.stringify(out) : null;
        }

        case Q_TYPE.CorrectWrong: {
            const arr = safeJsonParse(answerRaw, null);
            if (!Array.isArray(arr) || !arr.length) return null;
            const out = arr
                .filter((item) => item && item.idx)
                .map((item) => ({
                    idx: item.idx,
                    val: (item.val || []).map((v) => ({
                        error: stripHtml(v.error || '').split(/[;；]/)[0].trim(),
                        right: stripHtml(v.right || '').split(/[;；]/)[0].trim()
                    }))
                }));
            return out.length ? JSON.stringify(out) : null;
        }

        case Q_TYPE.Writing:
        case Q_TYPE.Translate:
        case Q_TYPE.QuestionsAndAnswers: {
            const obj = safeJsonParse(answerRaw, null);
            const text = stripHtml(typeof obj === 'object' ? obj?.answer : answerRaw);
            if (!text || /answers?\s+will\s+vary/i.test(text)) return null;
            return JSON.stringify({ answer: text, annex: [] });
        }

        default:
            return null;
    }
}

// 剔除平台回显 userAnswer 嵌套对象中的多余字段（如 answerStatus），保持题库格式洁净统一
function sanitizeStoredAnswer(type, ans) {
    if (Array.isArray(ans)) {
        if (type === Q_TYPE.CorrectWrong) {
            return ans.map((item) => {
                if (!item || typeof item !== 'object') return item;
                return {
                    idx: item.idx,
                    val: Array.isArray(item.val)
                        ? item.val.map((v) => ({
                            error: String(v?.error ?? ''),
                            right: String(v?.right ?? '')
                        }))
                        : []
                };
            });
        }
        if (ans.every((item) => item && typeof item === 'object' && !Array.isArray(item) && 'idx' in item)) {
            return ans.map((item) => ({ idx: item.idx, answer: item.answer }));
        }
    }
    return ans;
}

function toStoredBankAnswer(val, type = '') {
    let parsed = val;
    if (typeof val === 'string' && (val.startsWith('[') || val.startsWith('{'))) {
        const p = safeJsonParse(val, null);
        if (p !== null) parsed = p;
    }
    return sanitizeStoredAnswer(type, parsed);
}

// 结合真实题目结构校验答案的完整性与反脏数据（杜绝错 idx、漏空、随机词污染）
function validateAnswerAgainstQuestion(q, storedAnswer) {
    if (!q || storedAnswer === undefined || storedAnswer === null || storedAnswer === '') {
        return { ok: false, reason: '答案为空' };
    }
    const rawStr = typeof storedAnswer === 'string' ? storedAnswer : JSON.stringify(storedAnswer);
    if (/answers?\s+will\s+vary/i.test(rawStr)) {
        return { ok: false, reason: '包含开放题占位文案 (Answers will vary)' };
    }
    const ext = safeJsonParse(q.extension, q.extension);

    switch (q.type) {
        case Q_TYPE.SingleChoice: {
            if (typeof storedAnswer !== 'string' || !storedAnswer.trim()) {
                return { ok: false, reason: '单选答案格式无效' };
            }
            if (Array.isArray(ext) && ext.length && !ext.some((o) => String(o.idx) === storedAnswer)) {
                return { ok: false, reason: `选项 idx (${storedAnswer}) 不在当前题选项中` };
            }
            return { ok: true };
        }
        case Q_TYPE.MultipleChoice: {
            const arr = Array.isArray(storedAnswer) ? storedAnswer : safeJsonParse(storedAnswer, null);
            if (!Array.isArray(arr) || !arr.length) return { ok: false, reason: '多选答案为空数组' };
            if (Array.isArray(ext) && ext.length) {
                const validIds = new Set(ext.map((o) => String(o.idx)));
                if (!arr.every((id) => validIds.has(String(id)))) {
                    return { ok: false, reason: '多选包含不在当前题中的选项 idx' };
                }
            }
            return { ok: true };
        }
        case Q_TYPE.Judge:
            return (storedAnswer === '0' || storedAnswer === '1')
                ? { ok: true }
                : { ok: false, reason: `基础判断值非法: ${storedAnswer}` };

        case Q_TYPE.FillBlank:
        case Q_TYPE.FillBlankDialogue:
        case Q_TYPE.FillBlankImg:
        case Q_TYPE.FillBlankCloze:
        case Q_TYPE.FillBlankClozeMN: {
            const arr = Array.isArray(storedAnswer) ? storedAnswer : safeJsonParse(storedAnswer, null);
            if (!Array.isArray(arr) || !arr.length) return { ok: false, reason: '填空答案为空' };
            let expectedIds = [];
            if (q.type === Q_TYPE.FillBlankDialogue) {
                for (const line of ext?.dialog || []) expectedIds.push(...extractFillBlankIds(line.text));
            } else if (q.type === Q_TYPE.FillBlankImg) {
                expectedIds = Array.isArray(ext) ? ext.map((x) => String(x.idx)).filter(Boolean) : [];
            } else {
                expectedIds = extractFillBlankIds(q.stem);
            }
            const ansMap = new Map();
            const texts = [];
            for (const item of arr) {
                if (!item || !item.idx) return { ok: false, reason: '填空子项缺少 idx' };
                const t = String(item.answer ?? '').trim();
                if (!t) return { ok: false, reason: `空位 ${item.idx} 答案为空` };
                ansMap.set(String(item.idx), t);
                texts.push(t);
            }
            if (expectedIds.length > 0) {
                for (const id of expectedIds) {
                    if (!ansMap.has(String(id))) {
                        return { ok: false, reason: `缺少空位 ${id}` };
                    }
                }
            }
            // 随机词污染检测（排除选词填空里本身选项词恰好与词表重合的情况）
            const optWords = new Set(
                Array.isArray(ext?.option) ? ext.option.map((o) => stripHtml(o.text).trim()).filter(Boolean) : []
            );
            const allRandom = texts.length > 0 && texts.every((t) => RANDOM_VOCABULARY_SET.has(t) && !optWords.has(t));
            if (allRandom) {
                return { ok: false, reason: `疑似开放题混入脚本随机词: [${texts.join(', ')}]` };
            }
            return { ok: true };
        }

        case Q_TYPE.JudgeHigh:
        case Q_TYPE.DropDownImg:
        case Q_TYPE.DropDownParagraph: {
            const arr = Array.isArray(storedAnswer) ? storedAnswer : safeJsonParse(storedAnswer, null);
            if (!Array.isArray(arr) || !arr.length) return { ok: false, reason: '下拉/高级判断答案为空' };
            const validOpts = new Set((ext?.option || []).map((o) => String(o.idx)));
            const ansMap = new Map(arr.map((x) => [String(x?.idx), String(x?.answer ?? '')]));
            for (const t of ext?.topic || []) {
                const v = ansMap.get(String(t.idx));
                if (!v) return { ok: false, reason: `缺少子项 ${t.idx}` };
                if (validOpts.size && !validOpts.has(v)) return { ok: false, reason: `选项 ${v} 不存在` };
            }
            return { ok: true };
        }

        case Q_TYPE.DragDropOne:
        case Q_TYPE.DragDropMany: {
            const arr = Array.isArray(storedAnswer) ? storedAnswer : safeJsonParse(storedAnswer, null);
            if (!Array.isArray(arr) || !arr.length) return { ok: false, reason: '拖拽答案为空' };
            const validDragged = new Set((ext?.dragged || []).map((o) => String(o.idx)));
            const ansMap = new Map(arr.map((x) => [String(x?.idx), Array.isArray(x?.answer) ? x.answer : []]));
            for (const d of ext?.drag || []) {
                const vals = ansMap.get(String(d.idx));
                if (!vals || !vals.length) return { ok: false, reason: `拖拽缺少目标 ${d.idx}` };
                if (validDragged.size && !vals.every((v) => validDragged.has(String(v)))) {
                    return { ok: false, reason: `拖拽选项 idx 不存在` };
                }
            }
            return { ok: true };
        }

        case Q_TYPE.DragDropFillBlank: {
            const arr = Array.isArray(storedAnswer) ? storedAnswer : safeJsonParse(storedAnswer, null);
            if (!Array.isArray(arr) || !arr.length) return { ok: false, reason: '拖拽填空答案为空' };
            const validDragged = new Set((ext?.dragged || []).map((o) => String(o.idx)));
            const groupIds = [];
            for (const d of ext?.drag || []) groupIds.push(...extractDragFillBlankGroupIds(d.text));
            const ansMap = new Map(arr.map((x) => [String(x?.idx), String(x?.answer ?? '')]));
            for (const gid of groupIds) {
                const v = ansMap.get(String(gid));
                if (!v) return { ok: false, reason: `拖拽填空缺少 ${gid}` };
                if (validDragged.size && !validDragged.has(v)) return { ok: false, reason: `拖拽选项 ${v} 不存在` };
            }
            return { ok: true };
        }

        case Q_TYPE.CorrectWrong: {
            const arr = Array.isArray(storedAnswer) ? storedAnswer : safeJsonParse(storedAnswer, null);
            if (!Array.isArray(arr) || !arr.length) return { ok: false, reason: '改错答案为空' };
            for (const item of arr) {
                if (!item?.idx || !Array.isArray(item.val) || !item.val.length) {
                    return { ok: false, reason: '改错子项格式无效' };
                }
            }
            return { ok: true };
        }

        case Q_TYPE.Writing:
        case Q_TYPE.Translate:
        case Q_TYPE.QuestionsAndAnswers: {
            const obj = typeof storedAnswer === 'object' ? storedAnswer : safeJsonParse(storedAnswer, null);
            const text = String(obj?.answer || '').trim();
            if (!text) return { ok: false, reason: '主观题参考答案为空' };
            if (RANDOM_PHRASE_SET.has(text)) return { ok: false, reason: '疑似混入脚本随机短语' };
            return { ok: true };
        }

        default:
            return { ok: false, reason: `不支持的题型: ${q.type}` };
    }
}

// 对比题库答案是否与服务端官方 answer（含分号多候选 val）或已判满分的 userAnswer 一致
function matchesOfficialOrVerifiedAnswer(q, bankStoredAnswer, rec) {
    if (!rec) return { matched: false, reason: '该账号尚未作答，无法只读核验' };
    const bankStr = serializeAnswer(sanitizeStoredAnswer(q.type, bankStoredAnswer));

    // 1. 直接匹配该账号已被平台判 100% 满分的 userAnswer（自动忽略回显中的 answerStatus 字段差异）
    const userAnsStr = rec.overWriteUserAnswer || rec.userAnswer || '';
    if (rec.answerStatus === 1 && userAnsStr) {
        const cleanUserStr = serializeAnswer(toStoredBankAnswer(userAnsStr, q.type));
        if (bankStr === cleanUserStr || bankStr === String(userAnsStr)) {
            return { matched: true, via: 'verified-user-answer' };
        }
    }

    // 2. 匹配平台返回的官方标准答案 rec.answer
    if (rec.answer) {
        const strictOfficial = buildCorrectAnswer(q, rec.answer, { strict: true });
        if (strictOfficial && bankStr === strictOfficial) {
            return { matched: true, via: 'official-answer' };
        }
        // 填空题支持比对 val 分号多候选集合（大小写/首尾空格宽容）
        if (
            q.type === Q_TYPE.FillBlank ||
            q.type === Q_TYPE.FillBlankDialogue ||
            q.type === Q_TYPE.FillBlankImg ||
            q.type === Q_TYPE.FillBlankCloze ||
            q.type === Q_TYPE.FillBlankClozeMN
        ) {
            const officialArr = safeJsonParse(rec.answer, null);
            const bankArr = Array.isArray(bankStoredAnswer) ? bankStoredAnswer : safeJsonParse(bankStoredAnswer, null);
            const ext = safeJsonParse(q.extension, q.extension);
            const optionMap = Array.isArray(ext?.option)
                ? new Map(ext.option.map((o) => [o.idx, stripHtml(o.text)]))
                : null;
            if (Array.isArray(officialArr) && Array.isArray(bankArr) && officialArr.length === bankArr.length) {
                const bankMap = new Map(bankArr.map((x) => [String(x.idx), String(x.answer || '').trim().toLowerCase()]));
                const allInCandidates = officialArr.every((item) => {
                    const got = bankMap.get(String(item.idx));
                    if (!got) return false;
                    const cands = new Set();
                    if (optionMap && item.answer && optionMap.has(item.answer)) {
                        cands.add(optionMap.get(item.answer).trim().toLowerCase());
                    }
                    const valStr = stripHtml(item.val || '');
                    if (valStr) valStr.split(/[;；]/).map((s) => s.trim().toLowerCase()).filter(Boolean).forEach((s) => cands.add(s));
                    const stdStr = stripHtml(item.standardAnswer || item.answer || '');
                    if (stdStr) stdStr.split(/[;；/]/).map((s) => s.trim().toLowerCase()).filter(Boolean).forEach((s) => cands.add(s));
                    return cands.has(got);
                });
                if (allInCandidates) return { matched: true, via: 'official-val-candidates' };
            }
        }
    }

    return {
        matched: false,
        reason: rec.answerStatus === 1
            ? '与当前账号满分答案字面不一致'
            : (rec.answer ? '与服务端标准答案不一致' : '该题未判满分且未返回标准答案')
    };
}

// 口语逐句评测间隔（多开友好：随机 0.8s–1.5s，避免同 IP 高频并发打爆 Chivox 网关）
async function waitOralGap(shouldStop) {
    const gapMs = 800 + Math.floor(Math.random() * 700);
    const end = Date.now() + gapMs;
    while (Date.now() < end) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        await sleep(Math.min(250, Math.max(50, end - Date.now())));
    }
}

// 免麦自动完成全部 4 种口语题
async function buildOralAnswer(q, onStatus, shouldStop) {
    const ext = safeJsonParse(q.extension, q.extension);

    if (q.type === Q_TYPE.ListenAndRepeat) {
        const sentItems = ext?.sentItems || [];
        console.log(`[Chivox] 开始跟读评测 (qId=${q.id}, 共 ${sentItems.length} 句, visibility=${document.visibilityState})`);
        const results = [];
        for (let i = 0; i < sentItems.length; i++) {
            if (shouldStop && shouldStop()) throw new Error('STOPPED');
            const item = sentItems[i];
            if (onStatus) onStatus(`跟读评测 (${i + 1}/${sentItems.length})`);
            const res = await evaluateSpeech({
                audioFileId: item.audio || '',
                refText: item.text || '',
                mode: 'sent',
                shouldStop,
                onStatus
            });
            results.push({ idx: item.idx, answer: res });
            if (i < sentItems.length - 1) await waitOralGap(shouldStop);
        }
        return JSON.stringify(results);
    }

    if (q.type === Q_TYPE.Words) {
        const words = Array.isArray(ext) ? ext : [];
        console.log(`[Chivox] 开始单词评测 (qId=${q.id}, 共 ${words.length} 词, visibility=${document.visibilityState})`);
        const results = [];
        for (let i = 0; i < words.length; i++) {
            if (shouldStop && shouldStop()) throw new Error('STOPPED');
            const item = words[i];
            if (onStatus) onStatus(`单词评测 (${i + 1}/${words.length})`);
            const res = await evaluateSpeech({
                audioFileId: item.audio || '',
                refText: item.word || '',
                mode: 'word',
                shouldStop,
                onStatus
            });
            results.push({ idx: item.idx, answer: res });
            if (i < words.length - 1) await waitOralGap(shouldStop);
        }
        return JSON.stringify(results);
    }

    if (q.type === Q_TYPE.RolePlay) {
        const roles = ext?.roles || [];
        const sentItems = ext?.sentItems || [];
        if (!roles.length || !sentItems.length) return '';

        // 优先选择台词最少的角色以加快评测
        let chosenRole = roles[0];
        let minCount = Infinity;
        for (const r of roles) {
            const cnt = sentItems.filter((s) => s.roleIdx === r.idx).length;
            if (cnt > 0 && cnt < minCount) {
                minCount = cnt;
                chosenRole = r;
            }
        }
        const myLines = sentItems.filter((s) => s.roleIdx === chosenRole.idx);
        console.log(`[Chivox] 开始角色扮演评测 (qId=${q.id}, 共 ${myLines.length} 句, visibility=${document.visibilityState})`);
        const results = [];
        for (let i = 0; i < myLines.length; i++) {
            if (shouldStop && shouldStop()) throw new Error('STOPPED');
            const item = myLines[i];
            if (onStatus) onStatus(`角色扮演评测 (${i + 1}/${myLines.length})`);
            const res = await evaluateSpeech({
                audioFileId: item.audio || '',
                refText: item.text || '',
                mode: 'sent',
                shouldStop,
                onStatus
            });
            results.push({ idx: item.idx, answer: res });
            if (i < myLines.length - 1) await waitOralGap(shouldStop);
        }
        return JSON.stringify({ roleId: chosenRole.idx, answer: results });
    }

    if (q.type === Q_TYPE.OralBrief) {
        console.log(`[Chivox] 开始口语简答评测 (qId=${q.id}, visibility=${document.visibilityState})`);
        if (onStatus) onStatus('口语简答语音评测中...');
        const audioAttach = (q.attachmentList || []).find((a) => (a.type || '').startsWith('audio'));
        const res = await evaluateSpeech({
            audioFileId: audioAttach?.fileId || '',
            refText: '',
            mode: 'oral_answer',
            shouldStop,
            onStatus
        });
        return JSON.stringify(res);
    }

    return '';
}

function isEchoCompleted(echo, leaves) {
    if (!echo || !echo.answerCount || echo.answerCount <= 0) return false;
    const ansMap = new Map((echo.questionAnswerItemVOList || []).map((a) => [Number(a.questionId), a]));
    if (!leaves.length) return true;

    for (const q of leaves) {
        const rec = ansMap.get(Number(q.id));
        if (!rec) return false;
        const userAns = rec.overWriteUserAnswer || rec.userAnswer || '';
        if (!userAns) return false;
        if (q.obSub === 'ob' && !ORAL_TYPES.has(q.type) && rec.answerStatus !== 1) {
            return false;
        }
    }
    return true;
}

function mergeAnswerItems(targetMap, list) {
    for (const item of list || []) {
        if (!item) continue;
        const qid = Number(item.questionId);
        const prev = targetMap.get(qid) || {};
        targetMap.set(qid, {
            ...prev,
            ...item,
            answer: item.answer || prev.answer || ''
        });
    }
}

// 处理单个 Exercise 内容块
async function solveExerciseBlock({ bizId, contentType, catalogId, contentId, courseDetail, questionBank = null, onMainStatus, onStepStatus, shouldStop }) {
    const apiOpts = { shouldStop, onStatus: onStepStatus };
    const echo = await getExerciseEcho(contentId, bizId, contentType, apiOpts);
    const questionVOList = echo?.questionVOList || [];
    if (!questionVOList.length) return { status: 'empty' };

    const leaves = flattenLeafQuestions(questionVOList);
    if (!leaves.length) return { status: 'empty' };

    const typeDesc = [...new Set(leaves.map((q) => q.typeCn || q.type))].join('+');
    if (onMainStatus) onMainStatus(`当前题型：${typeDesc}`);

    // 检查用户是否勾选了这些题型
    const hasDisabled = leaves.some((q) => !isQuestionTypeEnabled(q.type));
    const hasEnabled = leaves.some((q) => isQuestionTypeEnabled(q.type));
    if (!hasEnabled) {
        if (onStepStatus) onStepStatus(`已跳过未勾选题型：${typeDesc}`);
        return { status: 'skipped' };
    }
    if (hasDisabled) {
        // 混合题中若有未勾选的子题，仍跳过以避免只交一半导致系统拒收
        if (onStepStatus) onStepStatus(`含未勾选子题，跳过：${typeDesc}`);
        return { status: 'skipped' };
    }

    // 检查是否已完成且不需要重做
    if (!user_config.redo && isEchoCompleted(echo, leaves)) {
        if (onStepStatus) onStepStatus('该题已完成，自动跳过');
        return { status: 'already-done' };
    }

    // 闯关模式下若已提交过且要重做，先触发 rechallenge
    if (courseDetail?.learnMode === 2 && echo.answerCount > 0) {
        try {
            await startRechallenge(bizId, catalogId, apiOpts);
            await sleep(500);
        } catch {}
    }

    const answerRecordMap = new Map();
    mergeAnswerItems(answerRecordMap, echo.questionAnswerItemVOList);

    // 准备口语子题答案（只评测一次并缓存，避免试错循环重复打 Chivox）
    const oralAnswerCache = new Map();
    for (const q of leaves) {
        if (ORAL_TYPES.has(q.type)) {
            if (!user_config.autorecord) {
                if (onStepStatus) onStepStatus('未开启自动语音评测，跳过口语题');
                return { status: 'skipped' };
            }
            const ansStr = await buildOralAnswer(q, onStepStatus, shouldStop);
            oralAnswerCache.set(Number(q.id), ansStr);
        }
    }

    const objectiveLeaves = leaves.filter((q) => q.obSub !== 'sub' && !ORAL_TYPES.has(q.type));
    const subjectiveLeaves = leaves.filter((q) => q.obSub === 'sub' && !ORAL_TYPES.has(q.type));

    // 纯口语题：直接提交一次即可拿到高分！
    if (objectiveLeaves.length === 0 && subjectiveLeaves.length === 0 && oralAnswerCache.size > 0) {
        if (onStepStatus) onStepStatus('提交口语评测结果...');
        const questionItemList = leaves.map((q) => ({
            questionId: Number(q.id),
            userAnswer: oralAnswerCache.get(Number(q.id)) || ''
        }));
        await submitExerciseAnswer({ bizId, contentType, catalogId, contentId, questionItemList }, apiOpts);
        await submitLearningContent({ courseId: bizId, catalogId, contentId }, apiOpts);
        if (onStepStatus) onStepStatus('口语题提交成功');
        return { status: 'done' };
    }

    // 题库模式：优先查询云端 / 本地题库答案（命中则直接 1 次提交满分，未命中自动回退试错）
    const nonOralLeaves = [...objectiveLeaves, ...subjectiveLeaves];
    const bankAnswerMap = new Map();
    if (user_config.answerMode === 'bank' && questionBank && questionBank.count > 0) {
        for (const q of nonOralLeaves) {
            const hit = lookupQuestionAnswer(questionBank, q);
            if (hit && hit.answer) {
                bankAnswerMap.set(Number(q.id), hit);
            }
        }
    }

    // 确定试错上限
    const courseErrNum = Math.max(1, Number(courseDetail?.errorNumShow) || 1);
    const configuredLoop = Number(user_config.loop) || 0;
    const targetTrials = configuredLoop > 0 ? configuredLoop : courseErrNum;
    const freeShowAnswer = Number(courseDetail?.freeShowAnswer ?? 1) === 1;
    const maxTrials = Math.min(Math.max(targetTrials, freeShowAnswer ? courseErrNum : targetTrials), 6);

    const hasAllObjectiveAnswers = () => objectiveLeaves.every((q) => {
        const rec = answerRecordMap.get(Number(q.id));
        if (!rec) return false;
        if (rec.answerStatus === 1 && (rec.overWriteUserAnswer || rec.userAnswer)) return true;
        return !!buildCorrectAnswer(q, rec.answer);
    });

    const isAllObjectiveCorrect = () => objectiveLeaves.length > 0 && objectiveLeaves.every((q) => {
        const rec = answerRecordMap.get(Number(q.id));
        return rec && rec.answerStatus === 1;
    });

    let submittedThisRun = false;
    let currentCount = Number(echo.answerCount) || 0;

    // 题库全命中快速通道：零试错直接 1 次提交满分
    if (nonOralLeaves.length > 0 && bankAnswerMap.size === nonOralLeaves.length) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        if (onStepStatus) onStepStatus('题库命中，正在 1 次提交满分...');
        const bankItems = leaves.map((q) => {
            const qid = Number(q.id);
            if (ORAL_TYPES.has(q.type)) {
                return { questionId: qid, userAnswer: oralAnswerCache.get(qid) || '' };
            }
            return { questionId: qid, userAnswer: bankAnswerMap.get(qid).answer };
        });
        const bankRes = await submitExerciseAnswer(
            { bizId, contentType, catalogId, contentId, questionItemList: bankItems },
            apiOpts
        );
        submittedThisRun = true;
        currentCount += 1;
        mergeAnswerItems(answerRecordMap, bankRes);

        if (objectiveLeaves.length === 0 || isAllObjectiveCorrect()) {
            await submitLearningContent({ courseId: bizId, catalogId, contentId }, apiOpts);
            if (onStepStatus) onStepStatus('题库命中，1 次提交满分！');
            return { status: 'done', usedBank: true, rightCount: objectiveLeaves.length, totalObjective: objectiveLeaves.length };
        }
        console.warn('[QuestionBank] 题库提交后存在未判对客观子题，自动回退试错补答...', objectiveLeaves
            .filter((q) => answerRecordMap.get(Number(q.id))?.answerStatus !== 1)
            .map((q) => ({ qid: q.id, type: q.type, bankAns: bankAnswerMap.get(Number(q.id))?.answer })));
        if (onStepStatus) onStepStatus('题库部分未判对，回退试错补答...');
    } else if (user_config.answerMode === 'bank' && nonOralLeaves.length > 0 && bankAnswerMap.size === 0) {
        if (onStepStatus) onStepStatus('题库未命中，自动回退试错...');
    }

    // 试错循环（仅在开启自动试错且尚未拿到所有客观题标准答案时执行）
    if (objectiveLeaves.length > 0 && !hasAllObjectiveAnswers()) {
        const triesNeeded = user_config.autotryerr ? Math.max(1, maxTrials - currentCount) : 1;
        for (let t = 0; t < triesNeeded; t++) {
            if (shouldStop && shouldStop()) throw new Error('STOPPED');
            if (onStepStatus) onStepStatus(`第 ${t + 1}/${triesNeeded} 次试错：提交以获取标准答案...`);

            const questionItemList = leaves.map((q) => {
                const qid = Number(q.id);
                if (ORAL_TYPES.has(q.type)) {
                    return { questionId: qid, userAnswer: oralAnswerCache.get(qid) || '' };
                }
                const rec = answerRecordMap.get(qid);
                // 已经做对或已知答案的题直接填正确答案
                const knownCorrect = rec ? buildCorrectAnswer(q, rec.answer) : null;
                if (knownCorrect) {
                    return { questionId: qid, userAnswer: knownCorrect };
                }
                if (rec?.answerStatus === 1 && (rec.overWriteUserAnswer || rec.userAnswer)) {
                    return { questionId: qid, userAnswer: rec.overWriteUserAnswer || rec.userAnswer };
                }
                // 部分命中题库的子题直接使用题库答案
                if (!submittedThisRun && bankAnswerMap.has(qid)) {
                    return { questionId: qid, userAnswer: bankAnswerMap.get(qid).answer };
                }
                return { questionId: qid, userAnswer: buildTrialAnswer(q, currentCount + t) };
            });

            const submitRes = await submitExerciseAnswer(
                { bizId, contentType, catalogId, contentId, questionItemList },
                apiOpts
            );
            submittedThisRun = true;
            currentCount += 1;
            mergeAnswerItems(answerRecordMap, submitRes);

            // 若 submit 响应未带全 answer，补充查一次 echo
            if (!hasAllObjectiveAnswers() && currentCount >= courseErrNum) {
                const reEcho = await getExerciseEcho(contentId, bizId, contentType, apiOpts);
                mergeAnswerItems(answerRecordMap, reEcho?.questionAnswerItemVOList);
            }

            if (isAllObjectiveCorrect()) {
                await submitLearningContent({ courseId: bizId, catalogId, contentId }, apiOpts);
                if (onStepStatus) onStepStatus('试错即全部正确，已完成！');
                return { status: 'done' };
            }

            if (hasAllObjectiveAnswers()) {
                console.success('[Yun] 已获取到全部标准答案！');
                break;
            }
        }
    }

    // 纯主观题（写作/翻译/问答/主观图片填空/主观填空/主观判断/主观拖拽等）
    if (objectiveLeaves.length === 0 && subjectiveLeaves.length > 0) {
        if (onStepStatus) onStepStatus('主观题：提交作答...');
        const firstItems = leaves.map((q) => {
            const qid = Number(q.id);
            if (ORAL_TYPES.has(q.type)) return { questionId: qid, userAnswer: oralAnswerCache.get(qid) || '' };
            const rec = answerRecordMap.get(qid);
            const suggested = rec ? buildCorrectAnswer(q, rec.answer) : null;
            const bankAns = bankAnswerMap.get(qid)?.answer || null;
            return { questionId: qid, userAnswer: suggested || bankAns || buildTrialAnswer(q, 0) };
        });
        const res1 = await submitExerciseAnswer({ bizId, contentType, catalogId, contentId, questionItemList: firstItems }, apiOpts);
        mergeAnswerItems(answerRecordMap, res1);

        // 若平台返回了具体 Suggested answer 且用户开启了自动试错，再用参考答案更新一次
        if (user_config.autotryerr) {
            const improved = subjectiveLeaves.some((q) => !!buildCorrectAnswer(q, answerRecordMap.get(Number(q.id))?.answer));
            if (improved) {
                if (onStepStatus) onStepStatus('主观题：填入参考答案再次提交...');
                const secondItems = leaves.map((q) => {
                    const qid = Number(q.id);
                    if (ORAL_TYPES.has(q.type)) return { questionId: qid, userAnswer: oralAnswerCache.get(qid) || '' };
                    const rec = answerRecordMap.get(qid);
                    const suggested = rec ? buildCorrectAnswer(q, rec.answer) : null;
                    return { questionId: qid, userAnswer: suggested || firstItems.find((x) => x.questionId === qid)?.userAnswer || '' };
                });
                await submitExerciseAnswer({ bizId, contentType, catalogId, contentId, questionItemList: secondItems }, apiOpts);
            }
        }
        await submitLearningContent({ courseId: bizId, catalogId, contentId }, apiOpts);
        if (onStepStatus) onStepStatus('主观题已完成');
        return { status: 'done' };
    }

    // 最终提交正确答案（含 redo 模式强制重交一次）
    if (!isAllObjectiveCorrect() || !submittedThisRun) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        if (onStepStatus) onStepStatus('正在提交最终正确答案...');

        const finalItems = leaves.map((q) => {
            const qid = Number(q.id);
            if (ORAL_TYPES.has(q.type)) {
                return { questionId: qid, userAnswer: oralAnswerCache.get(qid) || '' };
            }
            const rec = answerRecordMap.get(qid);
            const correct = rec ? buildCorrectAnswer(q, rec.answer) : null;
            if (correct) return { questionId: qid, userAnswer: correct };
            if (rec?.answerStatus === 1 && (rec.overWriteUserAnswer || rec.userAnswer)) {
                return { questionId: qid, userAnswer: rec.overWriteUserAnswer || rec.userAnswer };
            }
            if (bankAnswerMap.has(qid)) return { questionId: qid, userAnswer: bankAnswerMap.get(qid).answer };
            return { questionId: qid, userAnswer: buildTrialAnswer(q, currentCount + 1) };
        });

        const finalRes = await submitExerciseAnswer(
            { bizId, contentType, catalogId, contentId, questionItemList: finalItems },
            apiOpts
        );
        mergeAnswerItems(answerRecordMap, finalRes);
    }

    await submitLearningContent({ courseId: bizId, catalogId, contentId }, apiOpts);
    const rightCount = objectiveLeaves.filter((q) => answerRecordMap.get(Number(q.id))?.answerStatus === 1).length;

    // 若题库曾命中但首次提交未判对，试错拿到真答案后在控制台输出纠偏条目，便于更新题库
    if (bankAnswerMap.size > 0) {
        const corrected = {};
        for (const q of objectiveLeaves) {
            const qid = Number(q.id);
            const hit = bankAnswerMap.get(qid);
            const rec = answerRecordMap.get(qid);
            if (!hit || rec?.answerStatus !== 1) continue;
            const finalAns = rec.overWriteUserAnswer || rec.userAnswer || buildCorrectAnswer(q, rec.answer, { strict: true });
            if (finalAns && finalAns !== hit.answer) {
                corrected[String(qid)] = {
                    type: q.type,
                    answer: toStoredBankAnswer(finalAns, q.type),
                    hash: computeQuestionHash(q),
                    verified: true
                };
            }
        }
        if (Object.keys(corrected).length > 0) {
            console.warn('[QuestionBank] 检测到题库自动纠偏条目（可合并至题库仓库）:', corrected);
        }
    }

    if (onStepStatus) {
        onStepStatus(objectiveLeaves.length
            ? `提交完成（客观题正确 ${rightCount}/${objectiveLeaves.length}）`
            : '提交完成');
    }
    return { status: 'done', rightCount, totalObjective: objectiveLeaves.length };
}

// 处理当前页面上的音视频/文本学习块
async function handleMediaAndReadingBlocks({ bizId, catalogId, contentList, onMainStatus, onStepStatus, shouldStop }) {
    const apiOpts = { shouldStop, onStatus: onStepStatus };
    let handled = 0;

    for (const item of contentList) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        const cid = Number(item.id);

        // 文本 / 双语学习页 / 附件：上报内容学习记录
        if (
            item.type === CONTENT_TYPE_ENUM.Content ||
            item.type === CONTENT_TYPE_ENUM.DoubleLanguagePage ||
            item.type === CONTENT_TYPE_ENUM.Annex
        ) {
            try {
                await submitLearningContent({ courseId: bizId, catalogId, contentId: cid }, apiOpts);
                handled += 1;
            } catch (e) {
                console.warn('[Yun] submitLearningContent (text) warn:', e);
            }
            continue;
        }

        // 音频 / 视频 / 音视频文章学习页
        if (
            item.type === CONTENT_TYPE_ENUM.Audio ||
            item.type === CONTENT_TYPE_ENUM.Video ||
            item.type === CONTENT_TYPE_ENUM.AudioPage ||
            item.type === CONTENT_TYPE_ENUM.VideoPage
        ) {
            if (!user_config.autodo.includes('auto_video')) continue;
            if (onMainStatus) onMainStatus('当前内容：音视频学习');
            if (onStepStatus) onStepStatus(`处理音视频块 #${cid}...`);

            // 尝试操作页面上的实际 media 元素推进进度条（静音播放并 seek 到 60%）
            try {
                const host = document.querySelector(`[data-content-id="${cid}"]`);
                const media = host ? host.querySelector('video, audio') : null;
                if (media) {
                    media.muted = true;
                    if (Number.isFinite(media.duration) && media.duration > 2) {
                        media.currentTime = Math.max(media.duration * 0.65, media.duration - 2);
                    }
                    try { await media.play(); } catch {}
                    await sleep(600);
                    try { media.pause(); } catch {}
                }
            } catch {}

            // 确保向后端上报学习完成记录
            try {
                await submitLearningContent({ courseId: bizId, catalogId, contentId: cid }, apiOpts);
                handled += 1;
                if (onStepStatus) onStepStatus('音视频学习记录已上报');
            } catch (e) {
                console.warn('[Yun] submitLearningContent (media) warn:', e);
            }
            await sleep(500);
        }
    }

    return handled;
}

// 完成当前页面全部学习内容和习题
async function doNewPage({ onMainStatus, onStepStatus, shouldStop, refreshUi = false }) {
    const route = parseReaderRoute();
    if (!route) {
        if (onMainStatus) onMainStatus('请先进入课程学习页面');
        return { ok: false, reason: 'not-reader' };
    }

    pokeActivity();
    const { readerType, bizId, contentType } = route;
    const catalogId = getActiveCatalogId();
    if (!catalogId) {
        if (onMainStatus) onMainStatus('未检测到当前章节，请等待加载');
        return { ok: false, reason: 'no-catalog' };
    }

    const apiOpts = { shouldStop, onStatus: onStepStatus };
    const courseDetail = readerType === 'textbook'
        ? await getTextbookDetail(bizId, apiOpts)
        : await getCourseDetail(bizId, apiOpts);

    if (courseDetail?.courseStatus === -1 || courseDetail?.publicCourseStatus === -1) {
        if (onMainStatus) onMainStatus('当前课程已结束，无法答题');
        return { ok: false, reason: 'course-ended' };
    }

    if (onStepStatus) onStepStatus(`加载章节 #${catalogId} 内容...`);
    const contentList = await getChapterContent(bizId, catalogId, contentType, apiOpts);

    // 1. 先处理文本、附件与音视频学习块
    const mediaHandled = await handleMediaAndReadingBlocks({
        bizId,
        catalogId,
        contentList,
        onMainStatus,
        onStepStatus,
        shouldStop
    });

    // 2. 若开启题库模式，按统一教程 ID 加载题库（同一本书仅联网拉取一次并缓存）
    let questionBank = null;
    if (user_config.answerMode === 'bank' && readerType !== 'textbook') {
        const { bookId } = getBookMeta(courseDetail, route);
        if (bookId) {
            try {
                questionBank = await loadBookBank(bookId);
            } catch (e) {
                console.warn('[QuestionBank] 加载题库失败，将自动回退试错模式:', e);
            }
        }
    }

    // 3. 逐个处理页面上的全部习题块
    const exercises = contentList.filter((c) => c.type === CONTENT_TYPE_ENUM.Exercise);
    let doneCount = 0;
    let alreadyDoneCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < exercises.length; i++) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        const ex = exercises[i];
        if (onStepStatus) onStepStatus(`习题 (${i + 1}/${exercises.length})...`);
        const res = await solveExerciseBlock({
            bizId,
            contentType,
            catalogId,
            contentId: Number(ex.id),
            courseDetail,
            questionBank,
            onMainStatus: (t) => onMainStatus && onMainStatus(`[${i + 1}/${exercises.length}] ${t}`),
            onStepStatus,
            shouldStop
        });
        if (res.status === 'done') doneCount += 1;
        else if (res.status === 'already-done') alreadyDoneCount += 1;
        else if (res.status === 'skipped') skippedCount += 1;
        if (i < exercises.length - 1) await sleep(1500);
    }

    // 3. 闯关模式刷新闯关状态并解锁下一关
    if (readerType !== 'textbook' && courseDetail?.learnMode === 2) {
        try {
            await loadChallengeResult(bizId, catalogId, apiOpts);
        } catch {}
    }

    // 4. 实时刷新目录侧栏进度圆环（0% → ✓ / 100%），无需手动刷新整页
    if (doneCount > 0 || mediaHandled > 0) {
        const lastContentId = exercises.length
            ? Number(exercises[exercises.length - 1].id)
            : (contentList.length ? Number(contentList[contentList.length - 1].id) : 0);
        await refreshSidebarProgress({ bizId, readerType, catalogId, lastContentId, apiOpts });
    }

    // 保持页面活跃（由站点自身每 10 秒定时器上报学时，避免额外重复 POST 触发 516）
    pokeActivity();

    // 5. 若是单页手动模式且执行了提交，刷新页面视图立即显示绿色正确状态
    if (refreshUi && (doneCount > 0 || mediaHandled > 0)) {
        if (onStepStatus) onStepStatus('刷新页面作答状态...');
        await refreshCurrentPageView();
        if (onStepStatus) onStepStatus('');
    }

    if (exercises.length === 0 && mediaHandled === 0) {
        if (onMainStatus) onMainStatus('本页无题目（静态展示页）');
        return { ok: true, catalogId, doneCount: 0, alreadyDoneCount: 0, skippedCount: 0, courseDetail };
    }

    if (skippedCount > 0 && doneCount === 0 && alreadyDoneCount === 0 && mediaHandled === 0) {
        return { ok: false, reason: 'skipped', catalogId, doneCount, alreadyDoneCount, skippedCount, courseDetail };
    }

    return { ok: true, catalogId, doneCount, alreadyDoneCount, skippedCount, courseDetail };
}

// 导出整本书已获得的正确答案（纯只读 GET 遍历 + 严格质检，零 POST 零风控，不含课文原文与隐私）
async function exportCourseQuestionBank({ onMainStatus, onStepStatus, shouldStop } = {}) {
    const route = parseReaderRoute();
    if (!route || route.readerType === 'textbook') {
        if (onMainStatus) onMainStatus('请先进入课程学习页面再导出题库');
        return { ok: false, reason: 'not-course' };
    }

    const { bizId, contentType } = route;
    const apiOpts = { shouldStop, onStatus: onStepStatus };
    if (onMainStatus) onMainStatus('正在准备导出整书题库...');
    if (onStepStatus) onStepStatus('读取课程信息与目录结构...');

    const courseDetail = await getCourseDetail(bizId, apiOpts);
    const { bookId, bookTitle, questionBankId } = getBookMeta(courseDetail, route);
    if (!bookId) {
        if (onMainStatus) onMainStatus('未识别到教程 ID，无法导出');
        return { ok: false, reason: 'no-book-id' };
    }

    const tree = await getCatalogList(bizId, apiOpts);
    const allPages = flattenCatalogPages(tree, courseDetail);
    const studyPages = allPages.filter((p) => (
        p.currentStudyItemNum === undefined || p.currentStudyItemNum === null || Number(p.currentStudyItemNum) > 0
    ));
    const targetPages = studyPages.length ? studyPages : allPages;

    const rawQuestions = {};
    let extractedCount = 0;
    let verifiedCount = 0;
    let subjectiveCount = 0;
    let unansweredCount = 0;
    let rejectedCount = 0;
    let oralSkipped = 0;
    const rejectedSamples = [];

    for (let i = 0; i < targetPages.length; i++) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        const page = targetPages[i];
        if (onMainStatus) onMainStatus(`导出并质检 (${i + 1}/${targetPages.length} 页)`);
        if (onStepStatus) onStepStatus(`已提取 ${extractedCount} 题 · 拦截脏数据 ${rejectedCount} · ${page.title || '#' + page.id}`);

        let contents = [];
        try {
            contents = await getChapterContent(bizId, page.id, contentType, apiOpts);
        } catch (e) {
            if (e?.message === 'STOPPED') throw e;
            console.warn(`[QuestionBank] 跳过章节 #${page.id}:`, e);
            continue;
        }

        const exercises = contents.filter((c) => c.type === CONTENT_TYPE_ENUM.Exercise);
        for (const ex of exercises) {
            if (shouldStop && shouldStop()) throw new Error('STOPPED');
            let echo;
            try {
                echo = await getExerciseEcho(Number(ex.id), bizId, contentType, apiOpts);
            } catch (e) {
                if (e?.message === 'STOPPED') throw e;
                continue;
            }
            const leaves = flattenLeafQuestions(echo?.questionVOList || []);
            const ansMap = new Map((echo?.questionAnswerItemVOList || []).map((a) => [Number(a.questionId), a]));

            for (const q of leaves) {
                if (ORAL_TYPES.has(q.type)) {
                    oralSkipped += 1;
                    continue;
                }
                const rec = ansMap.get(Number(q.id));
                const isSub = q.obSub === 'sub';
                const isServerVerified = !isSub && rec?.answerStatus === 1;
                const verifiedUserAns = isServerVerified ? String(rec.overWriteUserAnswer || rec.userAnswer || '') : '';

                // 严格模式解析官方标准答案（禁止 getRanWord 兜底，自动过滤 Answers will vary 开放题）
                let strictOfficial = rec ? buildCorrectAnswer(q, rec.answer, { strict: true }) : null;
                let chosenStr = strictOfficial;
                let verified = false;

                if (isServerVerified && verifiedUserAns) {
                    const userParsed = toStoredBankAnswer(verifiedUserAns, q.type);
                    const userValid = validateAnswerAgainstQuestion(q, userParsed);
                    if (!chosenStr && userValid.ok) {
                        chosenStr = verifiedUserAns;
                        verified = true;
                    } else if (chosenStr && serializeAnswer(toStoredBankAnswer(chosenStr, q.type)) === serializeAnswer(userParsed)) {
                        verified = true;
                    } else if (userValid.ok) {
                        // 解析值与账号实际 100% 满分作答存在差异时，优先采用已被平台实证满分的答案
                        chosenStr = verifiedUserAns;
                        verified = true;
                    }
                }

                if (!chosenStr) {
                    unansweredCount += 1;
                    continue;
                }

                const storedAnswer = toStoredBankAnswer(chosenStr, q.type);
                const check = validateAnswerAgainstQuestion(q, storedAnswer);
                if (!check.ok) {
                    rejectedCount += 1;
                    rejectedSamples.push({ qid: q.id, type: q.type, reason: check.reason });
                    continue;
                }

                const qidKey = String(q.id);
                if (!rawQuestions[qidKey]) {
                    extractedCount += 1;
                    if (verified) verifiedCount += 1;
                    if (isSub) subjectiveCount += 1;
                }
                rawQuestions[qidKey] = {
                    type: q.type,
                    answer: storedAnswer,
                    hash: computeQuestionHash(q),
                    ...(verified ? { verified: true } : {}),
                    ...(isSub ? { sub: true } : {})
                };
            }
        }

        if (i < targetPages.length - 1) await sleep(80);
    }

    if (extractedCount === 0) {
        if (onMainStatus) onMainStatus('未提取到任何有效标准答案');
        if (onStepStatus) onStepStatus('请先刷完部分章节获取标准答案后再导出');
        return { ok: false, reason: 'empty', bookId, bookTitle, extractedCount: 0, unansweredCount, rejectedCount, oralSkipped };
    }

    const sortedQuestions = Object.fromEntries(
        Object.entries(rawQuestions).sort((a, b) => Number(a[0]) - Number(b[0]))
    );

    const exportObj = {
        schemaVersion: 1,
        bookId,
        bookTitle,
        questionBankId,
        updatedAt: new Date().toISOString().slice(0, 10),
        questionCount: Object.keys(sortedQuestions).length,
        questions: sortedQuestions
    };

    const filename = `${bookId}.json`;
    downloadJsonFile(filename, exportObj);
    console.log(`[QuestionBank 导出质检报告] ${filename}`, {
        bookId,
        bookTitle,
        questionCount: exportObj.questionCount,
        verifiedCount,
        subjectiveCount,
        unansweredOrOpenSkipped: unansweredCount,
        rejectedDirtyCount: rejectedCount,
        oralSkipped,
        rejectedSamples
    });
    if (onMainStatus) onMainStatus(`已导出 ${exportObj.questionCount} 题（实证 ${verifiedCount}）`);
    if (onStepStatus) onStepStatus(`跳过开放/无答 ${unansweredCount} · 拦截脏数据 ${rejectedCount}`);

    return {
        ok: true,
        filename,
        bookId,
        bookTitle,
        questionCount: exportObj.questionCount,
        verifiedCount,
        subjectiveCount,
        unansweredCount,
        rejectedCount,
        oralSkipped
    };
}

// 本地两阶段校验题库：
// 阶段 1：纯只读 GET 交叉核验（结构/idx/防随机词 + 对照当前账号满分记录与官方答案候选集）
// 阶段 2：若存在疑点题，由用户显式确认是否仅对疑点题提交接口实测验证；
//        若实测判错，自动提取/试错拿回真答案并立即帮用户账号改回满分（绝不破坏原成绩），
//        最后导出疑点/错题修复补丁 patch_<bookId>.json（可直接合并修复仓库题库）
async function verifyCourseQuestionBank({
    onMainStatus,
    onStepStatus,
    shouldStop,
    confirmLiveProbe,
    confirmDownloadPatch
} = {}) {
    const route = parseReaderRoute();
    if (!route || route.readerType === 'textbook') {
        if (onMainStatus) onMainStatus('请先进入课程学习页面再校验题库');
        return { ok: false, reason: 'not-course' };
    }

    const { bizId, contentType } = route;
    const apiOpts = { shouldStop, onStatus: onStepStatus };
    if (onMainStatus) onMainStatus('正在加载当前教程题库...');
    if (onStepStatus) onStepStatus('读取课程详情与题库缓存...');

    const courseDetail = await getCourseDetail(bizId, apiOpts);
    const { bookId, bookTitle, questionBankId } = getBookMeta(courseDetail, route);
    if (!bookId) {
        if (onMainStatus) onMainStatus('未识别到教程 ID');
        return { ok: false, reason: 'no-book-id' };
    }

    const bank = await loadBookBank(bookId);
    if (!bank || bank.count === 0) {
        if (onMainStatus) onMainStatus('当前教程暂无题库可校验');
        if (onStepStatus) onStepStatus('请先「导入JSON」或「刷新云端」后再校验');
        return { ok: false, reason: 'no-bank', bookId };
    }

    const tree = await getCatalogList(bizId, apiOpts);
    const allPages = flattenCatalogPages(tree, courseDetail);
    const studyPages = allPages.filter((p) => (
        p.currentStudyItemNum === undefined || p.currentStudyItemNum === null || Number(p.currentStudyItemNum) > 0
    ));
    const targetPages = studyPages.length ? studyPages : allPages;

    const verifiedIds = new Set();
    const invalidList = [];   // { qid, type, reason, catalogId, contentId }
    const suspectList = [];   // { qid, type, reason, catalogId, contentId, pageTitle, q, entry }
    const seenBankIds = new Set();
    const correctedMap = new Map(); // qidStr -> new clean entry
    let missingInBankCount = 0;

    // =========================================
    // 阶段 1：纯只读 GET 交叉核验（零 POST 零风控）
    // =========================================
    for (let i = 0; i < targetPages.length; i++) {
        if (shouldStop && shouldStop()) throw new Error('STOPPED');
        const page = targetPages[i];
        if (onMainStatus) onMainStatus(`只读校验题库 (${i + 1}/${targetPages.length} 页)`);
        if (onStepStatus) {
            onStepStatus(`通过 ${verifiedIds.size} · 疑点 ${suspectList.length} · 异常 ${invalidList.length}`);
        }

        let contents = [];
        try {
            contents = await getChapterContent(bizId, page.id, contentType, apiOpts);
        } catch (e) {
            if (e?.message === 'STOPPED') throw e;
            continue;
        }

        const exercises = contents.filter((c) => c.type === CONTENT_TYPE_ENUM.Exercise);
        for (const ex of exercises) {
            if (shouldStop && shouldStop()) throw new Error('STOPPED');
            let echo;
            try {
                echo = await getExerciseEcho(Number(ex.id), bizId, contentType, apiOpts);
            } catch (e) {
                if (e?.message === 'STOPPED') throw e;
                continue;
            }
            const leaves = flattenLeafQuestions(echo?.questionVOList || []);
            const ansMap = new Map((echo?.questionAnswerItemVOList || []).map((a) => [Number(a.questionId), a]));

            for (const q of leaves) {
                if (ORAL_TYPES.has(q.type)) continue;
                const qidKey = String(q.id);
                const entry = bank.byId.get(qidKey);
                if (!entry) {
                    missingInBankCount += 1;
                    continue;
                }
                if (seenBankIds.has(qidKey)) continue;
                seenBankIds.add(qidKey);

                const structCheck = validateAnswerAgainstQuestion(q, entry.answer);
                if (!structCheck.ok) {
                    invalidList.push({
                        qid: q.id,
                        type: q.type,
                        reason: structCheck.reason,
                        catalogId: page.id,
                        contentId: Number(ex.id)
                    });
                    continue;
                }

                const rec = ansMap.get(Number(q.id));
                const match = matchesOfficialOrVerifiedAnswer(q, entry.answer, rec);
                if (match.matched) {
                    verifiedIds.add(qidKey);
                } else {
                    suspectList.push({
                        qid: q.id,
                        type: q.type,
                        reason: match.reason,
                        catalogId: page.id,
                        contentId: Number(ex.id),
                        pageTitle: page.title || '',
                        q,
                        entry
                    });
                }
            }
        }
        if (i < targetPages.length - 1) await sleep(80);
    }

    const report = {
        bookId,
        bookTitle,
        bankVersion: bank.bankVersion || '',
        bankSource: bank.source,
        bankTotal: bank.count,
        scannedInCourse: seenBankIds.size,
        verifiedCount: verifiedIds.size,
        suspectCount: suspectList.length,
        invalidCount: invalidList.length,
        missingInBankCount,
        invalidItems: invalidList,
        suspectItems: suspectList.map(({ qid, type, reason, catalogId, contentId, pageTitle }) => ({
            qid, type, reason, catalogId, contentId, pageTitle
        }))
    };
    console.log('[QuestionBank 只读校验报告]', report);

    // =========================================
    // 阶段 2：用户自主确认是否对疑点题提交接口实测（含失败自动恢复原账号正确答案）
    // =========================================
    let livePassedCount = 0;
    let liveFailedCount = 0;
    let liveSkippedCount = 0;
    let restoredQuestionCount = 0;
    const failedRestoreIds = [];
    const courseErrNum = Math.max(1, Number(courseDetail?.errorNumShow) || 1);

    if (suspectList.length > 0 && typeof confirmLiveProbe === 'function') {
        const blockMap = new Map();
        for (const item of suspectList) {
            const key = `${item.catalogId}:${item.contentId}`;
            if (!blockMap.has(key)) {
                blockMap.set(key, { catalogId: item.catalogId, contentId: item.contentId, items: [] });
            }
            blockMap.get(key).items.push(item);
        }
        const suspectBlocks = Array.from(blockMap.values());
        const shouldProbe = await confirmLiveProbe({
            bookId,
            bookTitle,
            bankVersion: bank.bankVersion || '',
            learnMode: courseDetail?.learnMode,
            verifiedCount: verifiedIds.size,
            suspectCount: suspectList.length,
            invalidCount: invalidList.length,
            blockCount: suspectBlocks.length,
            sampleItems: suspectList.slice(0, 6)
        });

        if (shouldProbe) {
            for (let b = 0; b < suspectBlocks.length; b++) {
                if (shouldStop && shouldStop()) throw new Error('STOPPED');
                const blk = suspectBlocks[b];
                if (onMainStatus) onMainStatus(`接口实测疑点 (${b + 1}/${suspectBlocks.length} 组)`);
                if (onStepStatus) {
                    onStepStatus(`通过 ${livePassedCount} · 纠偏 ${correctedMap.size} · 已恢复 ${restoredQuestionCount}`);
                }

                let echo;
                try {
                    echo = await getExerciseEcho(blk.contentId, bizId, contentType, apiOpts);
                } catch (e) {
                    if (e?.message === 'STOPPED') throw e;
                    liveSkippedCount += blk.items.length;
                    continue;
                }
                const leaves = flattenLeafQuestions(echo?.questionVOList || []);
                const existingAnsMap = new Map((echo?.questionAnswerItemVOList || []).map((a) => [Number(a.questionId), a]));
                const suspectIdSet = new Set(blk.items.map((x) => Number(x.qid)));

                // 若同一习题块混有未作答口语子题，避免破坏口语数据，跳过该组实测
                const hasMissingOral = leaves.some((q) => {
                    if (!ORAL_TYPES.has(q.type)) return false;
                    const r = existingAnsMap.get(Number(q.id));
                    return !(r?.overWriteUserAnswer || r?.userAnswer);
                });
                if (hasMissingOral) {
                    liveSkippedCount += blk.items.length;
                    continue;
                }

                // 闯关模式下重测需先触发 rechallenge
                if (courseDetail?.learnMode === 2 && echo.answerCount > 0) {
                    try {
                        await startRechallenge(bizId, blk.catalogId, apiOpts);
                        await sleep(400);
                    } catch {}
                }

                // 构造实测提交：疑点题用题库答案实测；非疑点且原账号已满分题保留原满分答案更稳妥
                const probeItems = leaves.map((q) => {
                    const qid = Number(q.id);
                    const oldRec = existingAnsMap.get(qid);
                    const oldAns = oldRec?.overWriteUserAnswer || oldRec?.userAnswer || '';
                    if (ORAL_TYPES.has(q.type)) {
                        return { questionId: qid, userAnswer: oldAns };
                    }
                    const bankEntry = bank.byId.get(String(qid));
                    if (suspectIdSet.has(qid) && bankEntry) {
                        return { questionId: qid, userAnswer: serializeAnswer(sanitizeStoredAnswer(q.type, bankEntry.answer)) };
                    }
                    if (oldRec?.answerStatus === 1 && oldAns) {
                        return { questionId: qid, userAnswer: oldAns };
                    }
                    if (bankEntry) {
                        return { questionId: qid, userAnswer: serializeAnswer(sanitizeStoredAnswer(q.type, bankEntry.answer)) };
                    }
                    return { questionId: qid, userAnswer: oldAns || buildTrialAnswer(q, 0) };
                });

                const submitRes = await submitExerciseAnswer(
                    { bizId, contentType, catalogId: blk.catalogId, contentId: blk.contentId, questionItemList: probeItems },
                    apiOpts
                );
                let attemptCount = (Number(echo.answerCount) || 0) + 1;
                const latestMap = new Map();
                mergeAnswerItems(latestMap, echo.questionAnswerItemVOList);
                mergeAnswerItems(latestMap, submitRes);
                const probeResMap = new Map((submitRes || []).map((a) => [Number(a.questionId), a]));

                const failedSuspectItems = [];
                for (const item of blk.items) {
                    const r = probeResMap.get(Number(item.qid));
                    const isSub = item.q.obSub === 'sub';
                    if (isSub || r?.answerStatus === 1) {
                        livePassedCount += 1;
                        verifiedIds.add(String(item.qid));
                    } else {
                        liveFailedCount += 1;
                        failedSuspectItems.push(item);
                    }
                }

                // 检查整组是否有任何客观题实测判错或被从满分改错（只要有，就必须帮用户改回正确答案！）
                const failedObjectiveLeaves = leaves.filter((q) => {
                    if (ORAL_TYPES.has(q.type) || q.obSub === 'sub') return false;
                    const r = probeResMap.get(Number(q.id));
                    return r?.answerStatus !== 1;
                });

                if (failedObjectiveLeaves.length > 0) {
                    // 1. 尝试为每道判错题收集真实正确答案（优先响应标准答案 -> 原账号已满分答案 -> 必要时补试错拿标准答案）
                    const resolveTrueAnswer = (q) => {
                        const qid = Number(q.id);
                        const cur = latestMap.get(qid);
                        const official = cur ? buildCorrectAnswer(q, cur.answer, { strict: true }) : null;
                        if (official) return official;
                        const oldRec = existingAnsMap.get(qid);
                        if (oldRec?.answerStatus === 1 && (oldRec.overWriteUserAnswer || oldRec.userAnswer)) {
                            return String(oldRec.overWriteUserAnswer || oldRec.userAnswer);
                        }
                        const oldOfficial = oldRec ? buildCorrectAnswer(q, oldRec.answer, { strict: true }) : null;
                        if (oldOfficial) return oldOfficial;
                        return null;
                    };

                    // 若为未作答账号且 1 次试错尚未显答，自动补试错至显答阈值拿回标准答案
                    const maxExtraTries = Math.min(Math.max(0, courseErrNum - attemptCount + 1), 5);
                    for (let extra = 0; extra < maxExtraTries; extra++) {
                        const stillMissing = failedObjectiveLeaves.some((q) => !resolveTrueAnswer(q));
                        if (!stillMissing) break;
                        if (shouldStop && shouldStop()) throw new Error('STOPPED');
                        if (onStepStatus) onStepStatus(`实测判错，正在补试错拿回标准答案 (${extra + 1}/${maxExtraTries})...`);

                        const trialItems = leaves.map((q) => {
                            const qid = Number(q.id);
                            const oldRec = existingAnsMap.get(qid);
                            const oldAns = oldRec?.overWriteUserAnswer || oldRec?.userAnswer || '';
                            if (ORAL_TYPES.has(q.type)) return { questionId: qid, userAnswer: oldAns };
                            const known = resolveTrueAnswer(q);
                            if (known) return { questionId: qid, userAnswer: known };
                            const cur = latestMap.get(qid);
                            if (cur?.answerStatus === 1 && (cur.overWriteUserAnswer || cur.userAnswer)) {
                                return { questionId: qid, userAnswer: cur.overWriteUserAnswer || cur.userAnswer };
                            }
                            return { questionId: qid, userAnswer: buildTrialAnswer(q, attemptCount + extra) };
                        });
                        const trialRes = await submitExerciseAnswer(
                            { bizId, contentType, catalogId: blk.catalogId, contentId: blk.contentId, questionItemList: trialItems },
                            apiOpts
                        );
                        attemptCount += 1;
                        mergeAnswerItems(latestMap, trialRes);

                        if (failedObjectiveLeaves.some((q) => !resolveTrueAnswer(q)) && attemptCount >= courseErrNum) {
                            try {
                                const reEcho = await getExerciseEcho(blk.contentId, bizId, contentType, apiOpts);
                                mergeAnswerItems(latestMap, reEcho?.questionAnswerItemVOList);
                            } catch {}
                        }
                    }

                    // 2. 立即构造恢复提交，帮用户账号改回 100% 正确答案
                    const trueAnsMap = new Map();
                    for (const q of failedObjectiveLeaves) {
                        const ans = resolveTrueAnswer(q);
                        if (ans) trueAnsMap.set(Number(q.id), ans);
                    }

                    if (trueAnsMap.size > 0) {
                        if (onStepStatus) onStepStatus(`实测发现错题，正在帮账号恢复正确答案...`);
                        if (courseDetail?.learnMode === 2) {
                            try {
                                await startRechallenge(bizId, blk.catalogId, apiOpts);
                                await sleep(400);
                            } catch {}
                        }
                        const restoreItems = leaves.map((q) => {
                            const qid = Number(q.id);
                            const oldRec = existingAnsMap.get(qid);
                            const oldAns = oldRec?.overWriteUserAnswer || oldRec?.userAnswer || '';
                            if (ORAL_TYPES.has(q.type)) return { questionId: qid, userAnswer: oldAns };
                            if (trueAnsMap.has(qid)) return { questionId: qid, userAnswer: trueAnsMap.get(qid) };
                            const cur = probeResMap.get(qid);
                            if (cur?.answerStatus === 1 && (cur.overWriteUserAnswer || cur.userAnswer)) {
                                return { questionId: qid, userAnswer: cur.overWriteUserAnswer || cur.userAnswer };
                            }
                            if (oldRec?.answerStatus === 1 && oldAns) {
                                return { questionId: qid, userAnswer: oldAns };
                            }
                            return { questionId: qid, userAnswer: oldAns || probeItems.find((x) => x.questionId === qid)?.userAnswer || '' };
                        });

                        const restoreRes = await submitExerciseAnswer(
                            { bizId, contentType, catalogId: blk.catalogId, contentId: blk.contentId, questionItemList: restoreItems },
                            apiOpts
                        );
                        const restoreResMap = new Map((restoreRes || []).map((a) => [Number(a.questionId), a]));
                        mergeAnswerItems(latestMap, restoreRes);

                        for (const q of failedObjectiveLeaves) {
                            const qid = Number(q.id);
                            const rr = restoreResMap.get(qid);
                            if (rr?.answerStatus === 1) {
                                restoredQuestionCount += 1;
                                const restoredStr = rr.overWriteUserAnswer || rr.userAnswer || trueAnsMap.get(qid);
                                const restoredStored = toStoredBankAnswer(restoredStr, q.type);
                                if (suspectIdSet.has(qid) && validateAnswerAgainstQuestion(q, restoredStored).ok) {
                                    correctedMap.set(String(qid), {
                                        type: q.type,
                                        answer: restoredStored,
                                        hash: computeQuestionHash(q),
                                        verified: true,
                                        corrected: true
                                    });
                                    console.warn(`[QuestionBank 实测纠偏并已恢复] #${qid} 已帮账号改回满分并写入修复补丁:`, restoredStored);
                                }
                            } else {
                                failedRestoreIds.push(qid);
                                console.error(`[QuestionBank 恢复警告] #${qid} 恢复提交后仍未判满分`, rr);
                            }
                        }
                    } else {
                        for (const item of failedSuspectItems) {
                            failedRestoreIds.push(item.qid);
                            console.error(`[QuestionBank 实测失败] #${item.qid} 提交未判对且未能拿到标准答案`);
                        }
                    }

                    await submitLearningContent({ courseId: bizId, catalogId: blk.catalogId, contentId: blk.contentId }, apiOpts);
                    if (courseDetail?.learnMode === 2) {
                        try { await loadChallengeResult(bizId, blk.catalogId, apiOpts); } catch {}
                    }
                    await refreshSidebarProgress({
                        bizId,
                        readerType: route.readerType,
                        catalogId: blk.catalogId,
                        lastContentId: blk.contentId,
                        apiOpts
                    });
                } else {
                    // 全部实测通过，也补报一次学习完成确保进度 100%
                    await submitLearningContent({ courseId: bizId, catalogId: blk.catalogId, contentId: blk.contentId }, apiOpts);
                    if (courseDetail?.learnMode === 2) {
                        try { await loadChallengeResult(bizId, blk.catalogId, apiOpts); } catch {}
                    }
                }
            }
        }
    }

    // =========================================
    // 阶段 3：汇总结果；仅在存在疑点/错题/脏数据时导出修复补丁并启用本地修正，全部无误时绝不写入本地题库
    // =========================================
    const unresolvedSuspectItems = suspectList.filter((item) => {
        const k = String(item.qid);
        return !verifiedIds.has(k) && !correctedMap.has(k);
    });

    const totalPassed = verifiedIds.size;
    const unresolvedSuspects = unresolvedSuspectItems.length;
    const hasPatchContent = correctedMap.size > 0 || invalidList.length > 0 || unresolvedSuspects > 0;

    if (!hasPatchContent) {
        if (onMainStatus) onMainStatus(`校验通过：实证 ${totalPassed} 题 · 0 疑点 · 0 异常`);
        if (onStepStatus) onStepStatus('全部命中题目均无误，继续保持当前题库');
    } else {
        const summaryText = `校验完成：实证 ${totalPassed} · 纠偏 ${correctedMap.size} · 疑点 ${unresolvedSuspects} · 脏数据 ${invalidList.length}`;
        if (onMainStatus) onMainStatus(summaryText);
        if (onStepStatus) {
            if (restoredQuestionCount > 0) {
                onStepStatus(`已自动帮账号恢复 ${restoredQuestionCount} 道错题为满分，可导出补丁修复仓库`);
            } else if (correctedMap.size > 0) {
                onStepStatus(`已纠偏 ${correctedMap.size} 题，可导出补丁 JSON 合并修复仓库`);
            } else {
                onStepStatus('疑点/异常清单已输出至 F12 控制台，可导出补丁分析');
            }
        }
    }

    if (hasPatchContent && typeof confirmDownloadPatch === 'function') {
        const shouldSavePatch = await confirmDownloadPatch({
            bookId,
            bookTitle,
            bankVersion: bank.bankVersion || '',
            correctedCount: correctedMap.size,
            removedInvalid: invalidList.length,
            unresolvedSuspects,
            restoredQuestionCount,
            failedRestoreCount: failedRestoreIds.length
        });
        if (shouldSavePatch) {
            const sortedCorrected = Object.fromEntries(
                Array.from(correctedMap.entries()).sort((a, b) => Number(a[0]) - Number(b[0]))
            );
            const removedIds = invalidList
                .map((x) => String(x.qid))
                .sort((a, b) => Number(a) - Number(b));
            const patchObj = {
                schemaVersion: 1,
                isPatch: true,
                bookId,
                bookTitle: bookTitle || bank.bookTitle || '',
                questionBankId,
                ...(bank.bankVersion ? { baseBankVersion: bank.bankVersion } : {}),
                updatedAt: new Date().toISOString().slice(0, 10),
                questionCount: Object.keys(sortedCorrected).length,
                removedQuestionIds: removedIds,
                ...(unresolvedSuspectItems.length > 0 ? {
                    unresolvedSuspects: unresolvedSuspectItems.map((x) => ({
                        qid: x.qid,
                        type: x.type,
                        reason: x.reason,
                        catalogId: x.catalogId,
                        contentId: x.contentId,
                        pageTitle: x.pageTitle,
                        bankAnswer: x.entry.answer
                    }))
                } : {}),
                questions: sortedCorrected
            };
            const patchFilename = `patch_${bookId}.json`;
            downloadJsonFile(patchFilename, patchObj);
            // 仅当存在实际纠偏或需删脏数据时，自动应用本地补丁层立即生效
            if (correctedMap.size > 0 || removedIds.length > 0) {
                try {
                    await importLocalBankJson(JSON.stringify(patchObj), bookId);
                } catch {}
                if (onStepStatus) onStepStatus(`已导出 ${patchFilename} 并自动启用本地修复补丁`);
            } else {
                if (onStepStatus) onStepStatus(`已导出疑点分析文件 ${patchFilename}（未改动当前题库）`);
            }
        }
    }

    return {
        ok: true,
        bookId,
        verifiedCount: totalPassed,
        suspectCount: unresolvedSuspects,
        invalidCount: invalidList.length,
        livePassedCount,
        liveFailedCount,
        liveSkippedCount,
        correctedCount: correctedMap.size,
        restoredQuestionCount,
        failedRestoreCount: failedRestoreIds.length
    };
}

;// CONCATENATED MODULE: ./src/assets/yun.css.txt
const yun_css_namespaceObject = ".yunPanel {\n    position: fixed;\n    top: 76px;\n    right: 24px;\n    width: 268px;\n    padding: 12px 14px;\n    background: rgba(255, 255, 255, 0.96);\n    border: 1px solid #d9d9e8;\n    border-radius: 10px;\n    box-shadow: 0 8px 28px rgba(48, 47, 141, 0.16);\n    z-index: 99999;\n    font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif;\n    font-size: 12px;\n    color: #222;\n    line-height: 1.45;\n    box-sizing: border-box;\n    backdrop-filter: blur(8px);\n}\n\n.yunPanel * {\n    box-sizing: border-box;\n}\n\n.yunPanel.yun-collapsed {\n    width: auto;\n    padding: 8px 12px;\n}\n\n.yunPanel.yun-collapsed .yun-body {\n    display: none;\n}\n\n.yunPanel .yun-body {\n    max-height: calc(100vh - 110px);\n    overflow-y: auto;\n    padding-right: 2px;\n}\n\n.yunPanel .yun-header {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n    cursor: grab;\n    user-select: none;\n    margin-bottom: 8px;\n    padding-bottom: 6px;\n    border-bottom: 1px solid #ececf5;\n}\n\n.yunPanel.yun-collapsed .yun-header {\n    margin-bottom: 0;\n    padding-bottom: 0;\n    border-bottom: none;\n}\n\n.yunPanel .yun-title {\n    margin: 0;\n    font-size: 13px;\n    font-weight: 600;\n    color: #5b21b6;\n}\n\n.yunPanel .yun-badge {\n    display: inline-block;\n    padding: 1px 6px;\n    border-radius: 999px;\n    font-size: 10px;\n    background: #f3e8ff;\n    color: #6b21a8;\n    font-weight: 500;\n}\n\n.yunPanel .yun-version {\n    display: inline-block;\n    padding: 1px 5px;\n    border-radius: 999px;\n    font-size: 10px;\n    background: #f3f4f6;\n    color: #6b7280;\n    font-weight: 500;\n    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n}\n\n.yunPanel .yun-header-actions {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n}\n\n.yunPanel .yun-icon-btn {\n    cursor: pointer;\n    border: none;\n    background: transparent;\n    color: #666;\n    font-size: 14px;\n    line-height: 1;\n    padding: 2px 4px;\n    border-radius: 4px;\n}\n\n.yunPanel .yun-icon-btn:hover {\n    background: #f0f0f7;\n    color: #111;\n}\n\n.yunPanel .yun-section-title {\n    margin: 6px 0 4px;\n    font-size: 12px;\n    font-weight: 600;\n    color: #444;\n}\n\n.yunPanel .yun-grid {\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    gap: 4px 6px;\n    margin-bottom: 6px;\n}\n\n.yunPanel .yun-check {\n    display: flex;\n    align-items: center;\n    gap: 4px;\n    cursor: pointer;\n    user-select: none;\n    font-size: 12px;\n    color: #333;\n    margin: 0;\n}\n\n.yunPanel .yun-check input[type=\"checkbox\"] {\n    margin: 0;\n    cursor: pointer;\n    accent-color: #771cb5;\n}\n\n.yunPanel .yun-settings-list {\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n    margin-bottom: 6px;\n}\n\n.yunPanel .yun-speed-group {\n    display: flex;\n    flex-direction: column;\n    gap: 4px;\n    margin-bottom: 6px;\n}\n\n.yunPanel .yun-speed-item {\n    display: flex;\n    align-items: center;\n    gap: 6px;\n    padding: 4px 7px;\n    border-radius: 6px;\n    border: 1px solid #e5e7eb;\n    background: #fafafa;\n    cursor: pointer;\n    user-select: none;\n    transition: background 0.15s, border-color 0.15s;\n}\n\n.yunPanel .yun-speed-item:hover {\n    border-color: #c4b5fd;\n    background: #faf5ff;\n}\n\n.yunPanel .yun-speed-item.active {\n    border-color: #771cb5;\n    background: #f5f3ff;\n}\n\n.yunPanel .yun-speed-item input[type=\"radio\"] {\n    margin: 0;\n    accent-color: #771cb5;\n    flex-shrink: 0;\n    cursor: pointer;\n}\n\n.yunPanel .yun-speed-name {\n    font-size: 11.5px;\n    font-weight: 600;\n    color: #374151;\n    flex-shrink: 0;\n}\n\n.yunPanel .yun-speed-item.active .yun-speed-name {\n    color: #5b21b6;\n}\n\n.yunPanel .yun-speed-desc {\n    font-size: 10.5px;\n    color: #6b7280;\n    white-space: nowrap;\n    overflow: hidden;\n    text-overflow: ellipsis;\n}\n\n.yunPanel .yun-bank-box {\n    margin: -2px 0 6px;\n    padding: 5px 7px;\n    border-radius: 6px;\n    background: #f8f7fc;\n    border: 1px dashed #d8d4eb;\n}\n\n.yunPanel .yun-bank-status {\n    font-size: 11px;\n    color: #4b5563;\n    margin-bottom: 2px;\n    line-height: 1.35;\n}\n\n.yunPanel .yun-bank-status.hit {\n    color: #5b21b6;\n    font-weight: 600;\n}\n\n.yunPanel .yun-bank-id {\n    font-size: 10px;\n    color: #6b7280;\n    margin-bottom: 5px;\n    line-height: 1.3;\n    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;\n    user-select: text;\n}\n\n.yunPanel .yun-bank-actions {\n    display: grid;\n    grid-template-columns: 1fr 1fr;\n    gap: 4px;\n}\n\n.yunPanel .yun-mini-btn {\n    width: 100%;\n    height: 23px;\n    padding: 0 4px;\n    border-radius: 5px;\n    border: 1px solid #d0d3e2;\n    background: #fff;\n    color: #374151;\n    font-size: 11px;\n    cursor: pointer;\n    transition: all 0.15s ease;\n}\n\n.yunPanel .yun-mini-btn:hover:not(:disabled) {\n    border-color: #771cb5;\n    color: #771cb5;\n    background: #faf5ff;\n}\n\n.yunPanel .yun-mini-btn:disabled {\n    opacity: 0.5;\n    cursor: not-allowed;\n}\n\n.yunPanel .yun-mini-btn-full {\n    grid-column: 1 / -1;\n}\n\n.yunPanel .yun-mini-btn-danger {\n    border-color: #f3c4c4;\n    color: #b91c1c;\n    background: #fff8f8;\n}\n\n.yunPanel .yun-mini-btn-danger:hover:not(:disabled) {\n    border-color: #dc2626;\n    color: #991b1b;\n    background: #fee2e2;\n}\n\n.yunPanel .yun-input-row {\n    display: flex;\n    align-items: center;\n    justify-content: space-between;\n    gap: 6px;\n    margin: 4px 0;\n    font-size: 12px;\n}\n\n.yunPanel .yun-input {\n    width: 74px;\n    height: 24px;\n    padding: 2px 6px;\n    border: 1px solid #d0d3e2;\n    border-radius: 4px;\n    font-size: 12px;\n    color: #222;\n    background: #fff;\n}\n\n.yunPanel .yun-input:focus {\n    outline: none;\n    border-color: #771cb5;\n}\n\n.yunPanel .yun-btn-row {\n    display: flex;\n    gap: 6px;\n    margin-top: 6px;\n}\n\n.yunPanel .yun-btn {\n    flex: 1;\n    height: 28px;\n    border-radius: 6px;\n    border: 1px solid #d0d3e2;\n    background: #fff;\n    color: #333;\n    font-size: 12px;\n    font-weight: 500;\n    cursor: pointer;\n    transition: all 0.15s ease;\n    padding: 0 8px;\n}\n\n.yunPanel .yun-btn:hover:not(:disabled) {\n    border-color: #771cb5;\n    color: #771cb5;\n}\n\n.yunPanel .yun-btn.yun-btn-primary {\n    background: #771cb5;\n    border-color: #771cb5;\n    color: #fff;\n}\n\n.yunPanel .yun-btn.yun-btn-primary:hover:not(:disabled) {\n    background: #611597;\n    border-color: #611597;\n    color: #fff;\n}\n\n.yunPanel .yun-btn.yun-btn-danger {\n    background: #e94845;\n    border-color: #e94845;\n    color: #fff;\n}\n\n.yunPanel .yun-btn:disabled {\n    opacity: 0.5;\n    cursor: not-allowed;\n}\n\n.yunPanel .yun-divider {\n    height: 1px;\n    background: #ececf5;\n    margin: 8px 0;\n}\n\n.yunPanel .yun-status-box {\n    background: #f7f7fc;\n    border: 1px solid #ececf5;\n    border-radius: 6px;\n    padding: 6px 8px;\n    margin-bottom: 8px;\n    min-height: 44px;\n}\n\n.yunPanel #yun_status {\n    margin: 0;\n    font-size: 12px;\n    font-weight: 600;\n    color: #302f8d;\n    text-align: center;\n    word-break: break-all;\n}\n\n.yunPanel #dom_status {\n    margin: 2px 0 0;\n    font-size: 11px;\n    font-weight: 400;\n    color: #666;\n    text-align: center;\n    word-break: break-all;\n}\n\n.yunPanel .yun-meta {\n    font-size: 11px;\n    color: #666;\n    text-align: center;\n    margin-bottom: 6px;\n}\n";
;// CONCATENATED MODULE: ./src/wk_v2.js









const SCRIPT_VERSION =
    (typeof GM_info !== 'undefined' && GM_info?.script?.version) ||
    (typeof GM !== 'undefined' && GM?.info?.script?.version) ||
    ( true ? "0.6.6" : 0);

// 兼容 GM.* 与旧版 GM_* API
function addStyleCompat(css) {
    if (typeof GM !== 'undefined' && typeof GM.addStyle === 'function') {
        GM.addStyle(css);
    } else if (typeof GM_addStyle === 'function') {
        GM_addStyle(css);
    } else {
        const style = document.createElement('style');
        style.textContent = css;
        (document.head || document.documentElement).appendChild(style);
    }
}

async function getValueCompat(key, defVal) {
    try {
        if (typeof GM !== 'undefined' && typeof GM.getValue === 'function') {
            return await GM.getValue(key, defVal);
        }
        if (typeof GM_getValue === 'function') {
            return GM_getValue(key, defVal);
        }
    } catch {}
    return defVal;
}

async function setValueCompat(key, val) {
    try {
        if (typeof GM !== 'undefined' && typeof GM.setValue === 'function') {
            return await GM.setValue(key, val);
        }
        if (typeof GM_setValue === 'function') {
            return GM_setValue(key, val);
        }
    } catch {}
}

async function deleteValueCompat(key) {
    try {
        if (typeof GM !== 'undefined' && typeof GM.deleteValue === 'function') {
            return await GM.deleteValue(key);
        }
        if (typeof GM_deleteValue === 'function') {
            return GM_deleteValue(key);
        }
    } catch {}
}

function setMainStatus(text) {
    const el = document.getElementById('yun_status');
    if (el) el.textContent = String(text || '');
    console.log('[Yun]', text);
}

function setStepStatus(text) {
    const el = document.getElementById('dom_status');
    if (el) el.textContent = String(text || '');
    if (text) console.log('[~]', text);
}

function setMetaText(text) {
    const el = document.getElementById('yun_meta');
    if (el) el.textContent = String(text || '');
}

// ===========================================
// 旧版 Angular 课程页兼容执行器
// ===========================================
function isLegacyCoursePage() {
    return !!document.querySelector('.wy-course-btn-right, .page-next, #J_prismPlayer');
}

async function doLegacyTopic() {
    if (typeof window.$ !== 'function') {
        setMainStatus('旧版页面缺少 jQuery，无法操作');
        return false;
    }
    const $ = window.$;
    const setTixing = async (t) => {
        console.log('[+] 题型:', t);
        setMainStatus('当前题型：' + t);
    };

    if (user_config.redo) {
        await setStatus('重做：准备中');
        await sleep(submitDelay());
        await setStatus('重做：清除答案');
        await click_btn();
        await setStatus('重做：等待继续');
    }

    if ($('.wy-course-btn-right').text().indexOf('Submit') === -1 && $('#J_prismPlayer').length === 0) {
        setMainStatus('当前题目已完成');
        return false;
    }

    if ($('img[title="录音"]').length !== 0 && user_config.autodo.includes('auto_luyin')) {
        await setTixing('录音');
        await doReadRepeat();
    } else if ($('.lib-textarea-container, .img-blank-answer').length !== 0 && user_config.autodo.includes('auto_lytk')) {
        await setTixing('听力/图片填空');
        await doListenImgAnswer();
    } else if ($('.lib-fill-blank-do-input-left').length !== 0 && user_config.autodo.includes('auto_tiankong')) {
        await setTixing('填空');
        await doTianKone();
    } else if ($('.lib-single-item-img img[src="assets/exercise/no-choices.png"]').length !== 0 && user_config.autodo.includes('auto_duoxuan')) {
        await setTixing('多选');
        await doMutiChoose();
    } else if ($('.lib-single-item-img').length !== 0 && user_config.autodo.includes('auto_danxuan')) {
        await setTixing('单选');
        await doSingleChoose();
    } else if ($('.lib-role-select-item').length !== 0 && user_config.autodo.includes('auto_roleplay')) {
        await setTixing('角色扮演');
        await doRolePlay();
    } else if ($('.ant-select-dropdown-menu-item').length !== 0 && user_config.autodo.includes('auto_dropchoose')) {
        await setTixing('下拉选择');
        await doDropChoose();
    } else if ($('.lib-drag-box').length !== 0 && user_config.autodo.includes('auto_drag')) {
        await setTixing('托块');
        await doDrag();
    } else if ($('#J_prismPlayer').length !== 0 && user_config.autodo.includes('auto_video')) {
        await setTixing('视频');
        await doVideo();
        await sleep(user_config.delay);
        return true;
    } else if ($('.lib-judge-radio').length !== 0) {
        await setTixing('判断类题型');
        await doTF();
    } else {
        await unSupposedOrSkip();
        return false;
    }

    await sleep(user_config.delay);
    await click_btn();
    return true;
}

// ===========================================
// 统一调度与循环控制
// ===========================================
let running = false;
let busy = false;
let panelMounted = false;

function shouldStop() {
    return !running;
}

function setButtonsState({ isRunning, isBusy }) {
    const startBtn = document.getElementById('yun_start');
    const doOneBtn = document.getElementById('yun_doone');
    const saveBtn = document.getElementById('yun_save');
    const resetBtn = document.getElementById('yun_reset');
    const exportBtn = document.getElementById('yun_bank_export');
    const verifyBtn = document.getElementById('yun_bank_verify');
    const importBtn = document.getElementById('yun_bank_import');
    const refreshBtn = document.getElementById('yun_bank_refresh');
    const clearLocalBtn = document.getElementById('yun_bank_clear_local');
    if (startBtn) {
        if (isRunning) {
            startBtn.textContent = '停止';
            startBtn.classList.remove('yun-btn-primary');
            startBtn.classList.add('yun-btn-danger');
            startBtn.disabled = false;
        } else {
            startBtn.textContent = '开始全自动';
            startBtn.classList.remove('yun-btn-danger');
            startBtn.classList.add('yun-btn-primary');
            startBtn.disabled = !!isBusy;
        }
    }
    const lockAction = !!isRunning || !!isBusy;
    if (doOneBtn) doOneBtn.disabled = lockAction;
    if (saveBtn) saveBtn.disabled = lockAction;
    if (resetBtn) resetBtn.disabled = lockAction;
    if (exportBtn) exportBtn.disabled = lockAction;
    if (verifyBtn) verifyBtn.disabled = lockAction;
    if (importBtn) importBtn.disabled = lockAction;
    if (refreshBtn) refreshBtn.disabled = lockAction;
    if (clearLocalBtn) clearLocalBtn.disabled = lockAction;
}

async function waitDelayWithCountdown(ms) {
    const end = Date.now() + Math.max(0, Number(ms) || 0);
    while (Date.now() < end) {
        if (!running) return false;
        pokeActivity();
        const left = Math.ceil((end - Date.now()) / 1000);
        setStepStatus(`挂机停留中，${left}s 后翻页...`);
        await sleep(Math.min(1000, Math.max(100, end - Date.now())));
    }
    return running;
}

async function runSinglePage() {
    if (busy) return;
    busy = true;
    running = true;
    setButtonsState({ isRunning: false, isBusy: true });

    try {
        if (isNewReaderPage()) {
            const res = await doNewPage({
                onMainStatus: setMainStatus,
                onStepStatus: setStepStatus,
                shouldStop: () => false,
                refreshUi: true
            });
            updateMetaDisplay(res?.courseDetail);
            if (res.ok) {
                if (res.doneCount > 0) {
                    setMainStatus(`当前页已完成（完成 ${res.doneCount} 题）`);
                } else if (res.alreadyDoneCount > 0) {
                    setMainStatus('当前页题目均已完成');
                }
                setStepStatus('');
            } else if (res.reason === 'skipped') {
                setMainStatus('当前页题型未勾选，已跳过');
            }
        } else if (isLegacyCoursePage()) {
            const ok = await doLegacyTopic();
            if (ok) setMainStatus('Done!');
        } else {
            setMainStatus('请先进入“课程学习”页面后再点答题');
            setStepStatus('在我的课程中点击“课程学习”→“继续学习”');
        }
    } catch (err) {
        if (err?.message === 'STOPPED') {
            setMainStatus('已停止');
        } else {
            console.error('[Yun] 单页答题出错:', err);
            setMainStatus('执行出错（详见控制台）');
            setStepStatus(err?.message || String(err));
        }
    } finally {
        running = false;
        busy = false;
        setButtonsState({ isRunning: false, isBusy: false });
    }
}

async function runAutoLoop() {
    if (busy) return;
    busy = true;
    running = true;
    setButtonsState({ isRunning: true, isBusy: true });

    try {
        if (isNewReaderPage()) {
            await ensurePaginationMode();

            // 等待页面章节就绪（防止刚进页面立即点全自动时 DOM 尚未挂载）
            for (let i = 0; i < 20 && running && !getActiveCatalogId(); i++) {
                await sleep(250);
            }
            if (!running) {
                setMainStatus('已手动停止');
                setStepStatus('');
                return;
            }

            const route = parseReaderRoute();
            const apiOpts = { shouldStop, onStatus: setStepStatus };
            let courseDetail = null;
            if (route) {
                try {
                    courseDetail = route.readerType === 'textbook'
                        ? await getTextbookDetail(route.bizId, apiOpts)
                        : await getCourseDetail(route.bizId, apiOpts);
                    updateMetaDisplay(courseDetail);
                } catch {}
            }

            if (courseDetail?.courseStatus === -1 || courseDetail?.publicCourseStatus === -1) {
                setMainStatus('当前课程已结束，无法答题');
                setStepStatus('');
                return;
            }

            const visitedCatalogIds = new Set();

            // 全自动默认逻辑：非重做模式下，无论当前停留在哪一页，先按目录顺序定位到第一个未学节点
            if (route && route.readerType !== 'textbook' && !user_config.redo) {
                setMainStatus('正在检测首个未学节点...');
                setStepStatus('按目录顺序扫描课程进度');
                try {
                    const first = await findFirstUnfinishedCatalogNode({
                        bizId: route.bizId,
                        readerType: route.readerType,
                        courseDetail,
                        excludeIds: visitedCatalogIds,
                        apiOpts
                    });
                    if (!running) {
                        setMainStatus('已手动停止');
                        setStepStatus('');
                        return;
                    }
                    if (first) {
                        if (first.allDone) {
                            setMainStatus('全部学习点均已完成！');
                            setStepStatus('如需重新作答，请勾选「重做已完成题目」');
                            return;
                        }
                        if (!first.node && first.hasLockedUnfinished) {
                            setMainStatus('剩余未学节点尚未解锁，已暂停');
                            setStepStatus('闯关模式下请检查前置关卡正确率是否达标');
                            return;
                        }
                        if (first.node && first.node.id !== getActiveCatalogId()) {
                            const label = first.node.title
                                ? `${first.node.title} (页 ${first.node.order}/${first.total})`
                                : `页 ${first.node.order}/${first.total}`;
                            setMainStatus('定位到首个未学节点');
                            setStepStatus(`跳转至：${label}`);
                            const jumped = await jumpToCatalogNode(first.node.id, shouldStop);
                            if (!running || jumped.reason === 'stopped') {
                                setMainStatus('已手动停止');
                                setStepStatus('');
                                return;
                            }
                            updateMetaDisplay(courseDetail);
                        }
                    }
                } catch (e) {
                    console.warn('[Yun] 自动定位首个未学节点失败，将从当前页继续:', e);
                }
            }

            while (running) {
                const prevCatalogId = getActiveCatalogId();
                updateMetaDisplay(courseDetail);

                const res = await doNewPage({
                    onMainStatus: setMainStatus,
                    onStepStatus: setStepStatus,
                    shouldStop,
                    refreshUi: false
                });
                if (res?.courseDetail) courseDetail = res.courseDetail;
                updateMetaDisplay(courseDetail);
                if (prevCatalogId) visitedCatalogIds.add(prevCatalogId);
                if (res?.catalogId) visitedCatalogIds.add(Number(res.catalogId));

                if (!running) {
                    setMainStatus('已手动停止');
                    setStepStatus('');
                    break;
                }
                if (!res.ok && res.reason === 'course-ended') {
                    break;
                }
                if (!res.ok && res.reason === 'skipped' && user_config.autostop) {
                    setMainStatus('遇到未勾选题型，已按设置停止');
                    break;
                }

                // 挂机延时（增加学习时长 + 防止 429 限频）
                const delayMs = res.doneCount > 0 || res.skippedCount > 0
                    ? Math.max(1500, Number(user_config.delay) || 5000)
                    : Math.min(2500, Number(user_config.delay) || 2500);
                const keepGoing = await waitDelayWithCountdown(delayMs);
                if (!keepGoing) {
                    setMainStatus('已手动停止');
                    setStepStatus('');
                    break;
                }

                // 推进到下一个学习点：非重做模式下优先按目录顺序直达下一个未学节点（自动跳过中间已完成/静态页）
                let handledJump = false;
                if (route && route.readerType !== 'textbook' && !user_config.redo) {
                    try {
                        const nextUnfinished = await findFirstUnfinishedCatalogNode({
                            bizId: route.bizId,
                            readerType: route.readerType,
                            courseDetail,
                            excludeIds: visitedCatalogIds,
                            afterCatalogId: prevCatalogId,
                            apiOpts
                        });
                        if (!running) {
                            setMainStatus('已手动停止');
                            setStepStatus('');
                            break;
                        }
                        if (nextUnfinished) {
                            if (nextUnfinished.node) {
                                const label = nextUnfinished.node.title
                                    ? `${nextUnfinished.node.title} (页 ${nextUnfinished.node.order}/${nextUnfinished.total})`
                                    : `页 ${nextUnfinished.node.order}/${nextUnfinished.total}`;
                                setStepStatus(`切换至下一未学节点：${label}`);
                                const jumped = await jumpToCatalogNode(nextUnfinished.node.id, shouldStop);
                                if (jumped.ok) {
                                    handledJump = true;
                                } else if (jumped.reason === 'stopped') {
                                    setMainStatus('已手动停止');
                                    setStepStatus('');
                                    break;
                                }
                            } else if (nextUnfinished.hasLockedUnfinished) {
                                setMainStatus('下一页尚未解锁，已暂停');
                                setStepStatus('闯关模式下请检查当前页正确率是否达标');
                                break;
                            } else {
                                setMainStatus(nextUnfinished.hasExcludedUnfinished
                                    ? '已遍历全部未学节点（部分未勾选题型已跳过）'
                                    : '全部未学节点已完成！');
                                setStepStatus('');
                                break;
                            }
                        }
                    } catch (e) {
                        console.warn('[Yun] 查找下一未学节点失败，回退逐页翻页:', e);
                    }
                }

                if (!handledJump) {
                    setStepStatus('正在切换下一页...');
                    const nav = await goToNextPage(prevCatalogId, shouldStop);
                    if (!nav.ok) {
                        if (nav.reason === 'last-page') {
                            setMainStatus('已到达最后一页，全部完成！');
                            setStepStatus('');
                        } else if (nav.reason === 'locked') {
                            setMainStatus('下一页尚未解锁，已暂停');
                            setStepStatus('闯关模式下请检查当前页正确率是否达标');
                        } else if (nav.reason === 'stopped') {
                            setMainStatus('已手动停止');
                            setStepStatus('');
                        } else {
                            setMainStatus('无法自动翻页，已停止');
                            setStepStatus('请确认左侧处于“翻页”阅读模式');
                        }
                        break;
                    }
                }
            }
        } else if (isLegacyCoursePage()) {
            while (running) {
                const ok = await doLegacyTopic();
                if (!ok && user_config.autostop) {
                    setMainStatus('不支持当前题型，已停止');
                    break;
                }
                setStepStatus('');
                await sleep(submitDelay());
                const nextBtns = document.querySelectorAll('.page-next');
                if (nextBtns[1]) nextBtns[1].click();
                else break;
                await sleep(pageNextDelay());
            }
        } else {
            setMainStatus('请先进入“课程学习”页面');
            setStepStatus('在我的课程中点击“课程学习”→“继续学习”');
        }
    } catch (err) {
        if (err?.message === 'STOPPED') {
            setMainStatus('已手动停止');
            setStepStatus('');
        } else {
            console.error('[Yun] 自动循环出错:', err);
            setMainStatus('运行异常，已停止');
            setStepStatus(err?.message || String(err));
        }
    } finally {
        running = false;
        busy = false;
        setButtonsState({ isRunning: false, isBusy: false });
    }
}

// ===========================================
// 悬浮窗渲染与 SPA 路由感知
// ===========================================
let metaFetchingKey = '';
let bankFetchingId = '';
const autoCheckedUpdateIds = new Set(); // 每次打开/刷新页面后对每本教程自动检查一次云端更新

function setClearLocalBtnVisible(visible, localCount = 0) {
    const btn = document.getElementById('yun_bank_clear_local');
    if (!btn) return;
    btn.style.display = visible ? 'block' : 'none';
    if (visible) {
        btn.textContent = localCount > 0 ? `清空本地 (${localCount} 题) · 仅走云端` : '清空本地题库 · 仅走云端';
    }
}

function setBankStatusText(text, isHit = false, bookId = '') {
    const el = document.getElementById('yun_bank_status');
    const idEl = document.getElementById('yun_bank_id');
    if (el) {
        el.textContent = String(text || '');
        el.classList.toggle('hit', !!isHit);
    }
    if (idEl) {
        idEl.textContent = bookId ? `教程ID: ${bookId}` : '';
        idEl.style.display = bookId ? 'block' : 'none';
    }
    if (!bookId) setClearLocalBtnVisible(false);
}

function renderBankStatusFromCache(bookId, bank) {
    if (!bookId) {
        setBankStatusText('进入课程后自动识别教程题库', false, '');
        setClearLocalBtnVisible(false);
        return;
    }
    if (!bank) {
        setBankStatusText('正在检测当前教程题库...', false, bookId);
        setClearLocalBtnVisible(false);
        return;
    }
    setClearLocalBtnVisible(bank.localCount > 0, bank.localCount);
    const verPart = bank.bankVersion ? ` ${bank.bankVersion}` : '';
    if (bank.source === 'merged') {
        setBankStatusText(`云端+本地${verPart} · ${bank.count} 题`, true, bookId);
    } else if (bank.source === 'local') {
        setBankStatusText(`本地题库${verPart} · ${bank.count} 题`, true, bookId);
    } else if (bank.source === 'remote') {
        setBankStatusText(`云端题库${verPart} · ${bank.count} 题`, true, bookId);
    } else {
        setBankStatusText('暂无题库 · 答题自动转试错', false, bookId);
    }
}

async function triggerAutoRemoteUpdateCheck(bookId) {
    if (!bookId || autoCheckedUpdateIds.has(bookId)) return;
    autoCheckedUpdateIds.add(bookId);
    try {
        const res = await checkRemoteBankUpdate(bookId);
        if (res?.updated && res.bank) {
            renderBankStatusFromCache(bookId, res.bank);
            if (!running && !busy) {
                const verTip = res.prevVersion
                    ? `${res.prevVersion} → ${res.newVersion || '新版'}`
                    : (res.newVersion || '新版');
                setMainStatus(`云端题库已自动更新 (${verTip})`);
                setStepStatus(`当前共 ${res.bank.remoteCount} 题，已同步至本地缓存`);
            }
        }
    } catch {}
}

async function ensureBankStatusLoaded(courseDetail, route, forceRemote = false) {
    if (!route || route.readerType === 'textbook' || !courseDetail) return null;
    const { bookId } = getBookMeta(courseDetail, route);
    if (!bookId) return null;
    if (!forceRemote) {
        const cached = getCachedBookBank(bookId);
        if (cached) {
            renderBankStatusFromCache(bookId, cached);
            triggerAutoRemoteUpdateCheck(bookId);
            return cached;
        }
        if (bankFetchingId === bookId) return null;
    }
    bankFetchingId = bookId;
    renderBankStatusFromCache(bookId, null);
    try {
        const bank = await loadBookBank(bookId, { forceRemote });
        renderBankStatusFromCache(bookId, bank);
        if (forceRemote) {
            autoCheckedUpdateIds.add(bookId);
        } else {
            // 首次打开或刷新页面时后台静默比对云端 index.json，有新版则自动热更新
            triggerAutoRemoteUpdateCheck(bookId);
        }
        return bank;
    } catch {
        setBankStatusText('题库拉取失败 · 自动转试错', false, bookId);
        return null;
    } finally {
        if (bankFetchingId === bookId) bankFetchingId = '';
    }
}

function updateMetaDisplay(courseDetail) {
    const badge = document.getElementById('yun_mode_badge');
    const route = parseReaderRoute();
    if (route) {
        if (badge) badge.textContent = '新版';
        const cacheKey = route.readerType === 'textbook' ? `tb:${route.bizId}` : String(route.bizId);
        const detail = courseDetail || runtimeCache.courseDetailMap.get(cacheKey);
        if (!detail && metaFetchingKey !== cacheKey) {
            metaFetchingKey = cacheKey;
            const loader = route.readerType === 'textbook'
                ? getTextbookDetail(route.bizId)
                : getCourseDetail(route.bizId);
            loader.then((d) => {
                if (d) updateMetaDisplay(d);
            }).catch(() => {
                if (metaFetchingKey === cacheKey) metaFetchingKey = '';
            });
        }
        if (detail && route.readerType !== 'textbook') {
            ensureBankStatusLoaded(detail, route, false);
        } else if (route.readerType === 'textbook') {
            setBankStatusText('教材阅读页不支持课程题库', false);
        }
        const pageInfo = getPaginationInfo();
        const parts = [];
        if (detail?.learnMode === 2) parts.push('闯关模式');
        else if (detail?.learnMode === 1) parts.push('自由模式');
        if (detail?.errorNumShow) parts.push(`错${detail.errorNumShow}次显答`);
        if (pageInfo.label) parts.push(`页 ${pageInfo.label}`);
        setMetaText(parts.length ? parts.join(' · ') : '新版课程学习已就绪');
    } else if (isLegacyCoursePage()) {
        if (badge) badge.textContent = '旧版';
        setMetaText('旧版兼容模式');
    } else {
        if (badge) badge.textContent = '待机';
        setMetaText('进入“课程学习”页后即可答题');
        setBankStatusText('进入课程后自动识别教程 ID', false);
    }
}

function updatePanelVisibility() {
    const panel = document.getElementById('yun_panel_root');
    if (!panel) return;
    const onReader = isNewReaderPage() || isLegacyCoursePage();
    const onCourseCenter = location.pathname.startsWith('/course_center/');
    if (onReader) {
        panel.style.display = 'block';
        if (panel.dataset.autoCollapsed === '1') {
            panel.classList.remove('yun-collapsed');
            panel.dataset.autoCollapsed = '0';
            const toggleBtn = document.getElementById('yun_toggle');
            if (toggleBtn) toggleBtn.textContent = '—';
        }
        updateMetaDisplay();
    } else if (onCourseCenter) {
        // 在“我的课程 / 课程管理”页自动折叠成小胶囊，不挡界面
        panel.style.display = 'block';
        if (!panel.classList.contains('yun-collapsed') && panel.dataset.userToggled !== '1') {
            panel.classList.add('yun-collapsed');
            panel.dataset.autoCollapsed = '1';
            const toggleBtn = document.getElementById('yun_toggle');
            if (toggleBtn) toggleBtn.textContent = '+';
        }
        updateMetaDisplay();
    } else {
        panel.style.display = 'none';
    }
}

function updateAnswerModeUi(mode) {
    const items = document.querySelectorAll('#yun_answer_mode_group .yun-speed-item');
    items.forEach((label) => {
        const input = label.querySelector('input[type="radio"]');
        const active = input && input.value === mode;
        if (input) input.checked = !!active;
        label.classList.toggle('active', !!active);
    });
}

function updateSpeedSelectionUi(mode) {
    const items = document.querySelectorAll('#yun_speed_group .yun-speed-item');
    items.forEach((label) => {
        const input = label.querySelector('input[type="radio"]');
        const active = input && input.value === mode;
        if (input) input.checked = !!active;
        label.classList.toggle('active', !!active);
    });
}

async function initConfToUi() {
    const saved = await getValueCompat('config', null);
    updateUserConfig(saved);

    allauto.forEach((id) => {
        const cb = document.getElementById(id);
        if (cb) cb.checked = user_config.autodo.includes(id);
    });
    const setChecked = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.checked = !!val;
    };
    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = String(val);
    };

    setChecked('set_tryerr', user_config.autotryerr);
    setChecked('set_auto_record', user_config.autorecord);
    setChecked('set_manu', user_config.autostop);
    setChecked('set_redo', user_config.redo);
    updateAnswerModeUi(user_config.answerMode);
    updateSpeedSelectionUi(user_config.speedMode);
    setVal('set_delay', user_config.delay);
    setVal('set_loop', user_config.loop);
}

function syncUiToConfig() {
    user_config.autodo = allauto.filter((id) => {
        const cb = document.getElementById(id);
        return cb ? cb.checked : true;
    });
    user_config.autotryerr = !!document.getElementById('set_tryerr')?.checked;
    user_config.autorecord = !!document.getElementById('set_auto_record')?.checked;
    user_config.autostop = !!document.getElementById('set_manu')?.checked;
    user_config.redo = !!document.getElementById('set_redo')?.checked;
    const checkedAnswerMode = document.querySelector('input[name="yun_answer_mode"]:checked')?.value;
    if (checkedAnswerMode && ANSWER_MODES[checkedAnswerMode]) {
        user_config.answerMode = checkedAnswerMode;
    }
    const checkedSpeed = document.querySelector('input[name="yun_speed_mode"]:checked')?.value;
    if (checkedSpeed && SPEED_PROFILES[checkedSpeed]) {
        user_config.speedMode = checkedSpeed;
    }
    user_config.delay = Math.max(1000, Number(document.getElementById('set_delay')?.value) || getSpeedProfile().defaultDelay);
    user_config.loop = Math.max(0, Number(document.getElementById('set_loop')?.value) || 0);
    user_config._v5Migrated = true;
}

function mountPanel() {
    if (panelMounted || document.getElementById('yun_panel_root')) return;
    if (!document.body) return;
    panelMounted = true;

    console.capsule('视听说助手', `v${SCRIPT_VERSION} 新版适配`);
    addStyleCompat(yun_css_namespaceObject);

    const panel = document.createElement('div');
    panel.id = 'yun_panel_root';
    panel.className = 'yunPanel';
    panel.innerHTML = `
        <div class="yun-header grabber">
            <div style="display:flex;align-items:center;gap:5px;">
                <span class="yun-title">视听说助手</span>
                <span id="yun_mode_badge" class="yun-badge">检测中</span>
                <span id="yun_version" class="yun-version">v${SCRIPT_VERSION}</span>
            </div>
            <div class="yun-header-actions">
                <button type="button" id="yun_toggle" class="yun-icon-btn" title="折叠/展开">—</button>
                <button type="button" id="yun_close" class="yun-icon-btn" title="隐藏窗口">×</button>
            </div>
        </div>
        <div class="yun-body">
            <div id="yun_meta" class="yun-meta">正在检测页面...</div>
            <div class="yun-section-title">自动完成题型</div>
            <div class="yun-grid">
                <label class="yun-check"><input type="checkbox" id="auto_danxuan">单项选择</label>
                <label class="yun-check"><input type="checkbox" id="auto_duoxuan">多项选择</label>
                <label class="yun-check"><input type="checkbox" id="auto_panduan">判断题</label>
                <label class="yun-check"><input type="checkbox" id="auto_tiankong">填空/选词</label>
                <label class="yun-check"><input type="checkbox" id="auto_dropchoose">下拉选择</label>
                <label class="yun-check"><input type="checkbox" id="auto_drag">拖拽匹配</label>
                <label class="yun-check"><input type="checkbox" id="auto_gaicuo">改错题</label>
                <label class="yun-check"><input type="checkbox" id="auto_lytk">图填/写作</label>
                <label class="yun-check"><input type="checkbox" id="auto_luyin">跟读/口语</label>
                <label class="yun-check"><input type="checkbox" id="auto_roleplay">角色扮演</label>
                <label class="yun-check"><input type="checkbox" id="auto_video">音视频/文本</label>
            </div>
            <div class="yun-section-title">设置</div>
            <div class="yun-settings-list">
                <label class="yun-check"><input type="checkbox" id="set_tryerr">自动试错获取答案</label>
                <label class="yun-check"><input type="checkbox" id="set_auto_record">自动语音评测（免麦克风）</label>
                <label class="yun-check"><input type="checkbox" id="set_manu">未勾选题型停止</label>
                <label class="yun-check"><input type="checkbox" id="set_redo">重做已完成题目</label>
            </div>
            <div class="yun-section-title">答题模式</div>
            <div class="yun-speed-group" id="yun_answer_mode_group">
                ${['bank', 'trial'].map((id) => {
                    const m = ANSWER_MODES[id];
                    return `
                        <label class="yun-speed-item yun-answer-mode-item" data-mode="${m.id}">
                            <input type="radio" name="yun_answer_mode" value="${m.id}">
                            <span class="yun-speed-name">${m.label}</span>
                            <span class="yun-speed-desc" title="${m.desc}">${m.desc}</span>
                        </label>
                    `;
                }).join('')}
            </div>
            <div class="yun-bank-box">
                <div id="yun_bank_status" class="yun-bank-status">进入课程后自动识别教程题库</div>
                <div id="yun_bank_id" class="yun-bank-id" style="display:none;"></div>
                <div class="yun-bank-actions">
                    <button type="button" class="yun-mini-btn" id="yun_bank_export" title="只读扫描整书已作答题目并质检下载 JSON">导出题库</button>
                    <button type="button" class="yun-mini-btn" id="yun_bank_verify" title="只读交叉核验当前题库，疑点题可自主确认是否提交实测">校验题库</button>
                    <button type="button" class="yun-mini-btn" id="yun_bank_import" title="导入本地导出的 JSON 题库立即生效">导入JSON</button>
                    <button type="button" class="yun-mini-btn" id="yun_bank_refresh" title="强制从 GitHub 重新拉取当前教程云端题库">刷新云端</button>
                    <button type="button" class="yun-mini-btn yun-mini-btn-full yun-mini-btn-danger" id="yun_bank_clear_local" style="display:none;" title="删除当前教程的本地导入缓存，恢复仅使用云端题库">清空本地题库 · 仅走云端</button>
                    <input type="file" id="yun_bank_file" accept=".json,application/json" style="display:none;">
                </div>
            </div>
            <div class="yun-section-title">答题节奏</div>
            <div class="yun-speed-group" id="yun_speed_group">
                ${['balanced', 'fast', 'steady'].map((id) => {
                    const p = SPEED_PROFILES[id];
                    return `
                        <label class="yun-speed-item" data-speed="${p.id}">
                            <input type="radio" name="yun_speed_mode" value="${p.id}">
                            <span class="yun-speed-name">${p.label}</span>
                            <span class="yun-speed-desc">${p.desc}</span>
                        </label>
                    `;
                }).join('')}
            </div>
            <div class="yun-input-row">
                <span>每页挂机(ms)</span>
                <input class="yun-input" type="number" min="1000" step="500" id="set_delay">
            </div>
            <div class="yun-input-row">
                <span>试错次数(0=自动)</span>
                <input class="yun-input" type="number" min="0" max="6" step="1" id="set_loop">
            </div>
            <div class="yun-btn-row">
                <button type="button" class="yun-btn" id="yun_save">保存</button>
                <button type="button" class="yun-btn" id="yun_reset">重置</button>
            </div>
            <div class="yun-divider"></div>
            <div class="yun-status-box">
                <div id="yun_status">IDLE</div>
                <div id="dom_status"></div>
            </div>
            <div class="yun-btn-row">
                <button type="button" class="yun-btn" id="yun_doone">做当前页</button>
                <button type="button" class="yun-btn yun-btn-primary" id="yun_start">开始全自动</button>
            </div>
        </div>
    `;

    document.body.appendChild(panel);

    // 拖拽移动
    let dragging = false;
    const pos = { x: 0, y: 0 };
    const lastPos = { x: 0, y: 0 };
    const grabber = panel.querySelector('.grabber');
    grabber.addEventListener('mousedown', (e) => {
        if (e.target.closest('button')) return;
        dragging = true;
        lastPos.x = e.clientX;
        lastPos.y = e.clientY;
    });
    document.addEventListener('mousemove', (e) => {
        if (!dragging) return;
        pos.x += e.clientX - lastPos.x;
        pos.y += e.clientY - lastPos.y;
        lastPos.x = e.clientX;
        lastPos.y = e.clientY;
        panel.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    });
    document.addEventListener('mouseup', () => { dragging = false; });

    // 折叠与隐藏
    document.getElementById('yun_toggle').addEventListener('click', () => {
        panel.dataset.userToggled = '1';
        const collapsed = panel.classList.toggle('yun-collapsed');
        document.getElementById('yun_toggle').textContent = collapsed ? '+' : '—';
    });
    document.getElementById('yun_close').addEventListener('click', () => {
        panel.style.display = 'none';
    });

    // 答题模式切换（支持运行中实时生效）
    document.querySelectorAll('input[name="yun_answer_mode"]').forEach((radio) => {
        radio.addEventListener('change', () => {
            const mode = radio.value;
            if (!ANSWER_MODES[mode]) return;
            user_config.answerMode = mode;
            updateAnswerModeUi(mode);
            if (!running) setMainStatus(`已切换为「${ANSWER_MODES[mode].label}」`);
        });
    });

    // 题库工具：导出整书答案 / 本地导入 JSON / 刷新云端题库
    document.getElementById('yun_bank_export').addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        running = true;
        setButtonsState({ isRunning: true, isBusy: true });
        try {
            await exportCourseQuestionBank({
                onMainStatus: setMainStatus,
                onStepStatus: setStepStatus,
                shouldStop
            });
        } catch (err) {
            if (err?.message === 'STOPPED') {
                setMainStatus('已手动停止导出');
                setStepStatus('');
            } else {
                console.error('[QuestionBank] 导出失败:', err);
                setMainStatus('导出题库失败（详见控制台）');
                setStepStatus(err?.message || String(err));
            }
        } finally {
            running = false;
            busy = false;
            setButtonsState({ isRunning: false, isBusy: false });
        }
    });

    // 题库校验（阶段 1 纯只读核验 → 阶段 2 若有疑点题由用户确认是否接口实测 → 可选导出洁净版 JSON）
    document.getElementById('yun_bank_verify').addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        running = true;
        setButtonsState({ isRunning: true, isBusy: true });
        try {
            await verifyCourseQuestionBank({
                onMainStatus: setMainStatus,
                onStepStatus: setStepStatus,
                shouldStop,
                confirmLiveProbe: ({ bookId, learnMode, verifiedCount, suspectCount, invalidCount, blockCount, sampleItems }) => {
                    const preview = sampleItems
                        .map((x) => `  • #${x.qid} (${x.type})：${x.reason}`)
                        .join('\n');
                    const more = suspectCount > sampleItems.length ? `\n  ... 等共 ${suspectCount} 道疑点题` : '';
                    const modeWarn = learnMode === 2
                        ? '\n⚠️ 注意：当前为闯关模式，提交实测会触发该章重闯接口，请谨慎确认！\n'
                        : '';
                    return window.confirm(
                        `只读校验已完成：\n` +
                        `• 已实证通过：${verifiedCount} 题\n` +
                        `• 明确脏数据：${invalidCount} 题（将在修复补丁中删除）\n` +
                        `• 疑点题目：${suspectCount} 题（涉及 ${blockCount} 个习题块）\n\n` +
                        `疑点示例：\n${preview}${more}\n${modeWarn}\n` +
                        `是否对这 ${suspectCount} 道疑点题提交接口进行实测验证？\n` +
                        `• 若实测判错，脚本会自动拿回真答案并立即帮账号改回满分\n` +
                        `• 核查完毕后可导出 patch_${bookId}.json 合并修复仓库题库\n` +
                        `（点「取消」则不发任何提交请求，仅保留只读结果）`
                    );
                },
                confirmDownloadPatch: ({ bookId, bankVersion, correctedCount, removedInvalid, unresolvedSuspects, restoredQuestionCount, failedRestoreCount }) => {
                    const verTip = bankVersion ? `（基于 ${bankVersion}）` : '';
                    const restoreLine = restoredQuestionCount > 0
                        ? `• 已自动恢复账号满分：${restoredQuestionCount} 题${failedRestoreCount > 0 ? `（另有 ${failedRestoreCount} 题待手动核查）` : ''}\n`
                        : '';
                    return window.confirm(
                        `题库核查完成${verTip}，可导出疑点/错题修复补丁 (patch_${bookId}.json)：\n` +
                        `• 实测纠偏题数：${correctedCount} 题\n` +
                        `• 待删除脏数据：${removedInvalid} 题\n` +
                        `• 未实测/待查疑点：${unresolvedSuspects} 题\n` +
                        restoreLine +
                        `\n下载后可直接用于分析或交给题库仓库 merge_bank.mjs 一键合并修复。\n` +
                        `是否立即下载 patch_${bookId}.json${(correctedCount > 0 || removedInvalid > 0) ? ' 并自动启用本地修复补丁' : ''}？`
                    );
                }
            });
            const route = parseReaderRoute();
            const detail = route ? runtimeCache.courseDetailMap.get(String(route.bizId)) : null;
            if (detail && route) await ensureBankStatusLoaded(detail, route, false);
        } catch (err) {
            if (err?.message === 'STOPPED') {
                setMainStatus('已手动停止校验');
                setStepStatus('');
            } else {
                console.error('[QuestionBank] 校验失败:', err);
                setMainStatus('校验题库失败（详见控制台）');
                setStepStatus(err?.message || String(err));
            }
        } finally {
            running = false;
            busy = false;
            setButtonsState({ isRunning: false, isBusy: false });
        }
    });

    const bankFileInput = document.getElementById('yun_bank_file');
    document.getElementById('yun_bank_import').addEventListener('click', () => {
        if (busy || !bankFileInput) return;
        bankFileInput.value = '';
        bankFileInput.click();
    });
    bankFileInput.addEventListener('change', async () => {
        const file = bankFileInput.files?.[0];
        if (!file) return;
        try {
            const text = await file.text();
            const route = parseReaderRoute();
            const detail = route ? runtimeCache.courseDetailMap.get(String(route.bizId)) : null;
            const currentBookId = detail ? getBookMeta(detail, route).bookId : '';
            const res = await importLocalBankJson(text, currentBookId);
            if (res.matchesCurrentBook && detail && route) {
                await ensureBankStatusLoaded(detail, route, false);
            }
            setMainStatus(`已导入本地题库：${res.totalCount} 题`);
            setStepStatus(res.matchesCurrentBook
                ? `教程 ${res.bookId} 已生效，可直接用题库模式答题`
                : `已保存至教程 ${res.bookId}（与当前教程不同，切到对应课程生效）`);
        } catch (err) {
            console.error('[QuestionBank] 导入失败:', err);
            setMainStatus('导入本地题库失败');
            setStepStatus(err?.message || String(err));
        }
    });

    document.getElementById('yun_bank_refresh').addEventListener('click', async () => {
        if (busy) return;
        const route = parseReaderRoute();
        if (!route || route.readerType === 'textbook') {
            setMainStatus('请先进入课程学习页面');
            return;
        }
        busy = true;
        setButtonsState({ isRunning: false, isBusy: true });
        try {
            setMainStatus('正在拉取云端题库...');
            setStepStatus('连接 GitHub 题库镜像中...');
            const detail = runtimeCache.courseDetailMap.get(String(route.bizId)) || await getCourseDetail(route.bizId);
            const bank = await ensureBankStatusLoaded(detail, route, true);
            if (bank && bank.count > 0) {
                const verStr = bank.bankVersion ? ` ${bank.bankVersion}` : '';
                setMainStatus(`题库已就绪${verStr}（${bank.count} 题）`);
                setStepStatus(bank.source === 'merged'
                    ? `云端 ${bank.remoteCount} 题 + 本地 ${bank.localCount} 题`
                    : (bank.source === 'remote' ? '来自云端 GitHub 题库' : '来自本地导入题库'));
            } else {
                const { bookId } = getBookMeta(detail, route);
                setMainStatus('云端暂未收录本教程题库');
                setStepStatus(`教程ID ${bookId} · 答题时将自动回退试错模式`);
            }
        } catch (err) {
            setMainStatus('刷新云端题库失败');
            setStepStatus(err?.message || String(err));
        } finally {
            busy = false;
            setButtonsState({ isRunning: false, isBusy: false });
        }
    });

    document.getElementById('yun_bank_clear_local').addEventListener('click', async () => {
        if (busy) return;
        const route = parseReaderRoute();
        if (!route || route.readerType === 'textbook') {
            setMainStatus('请先进入课程学习页面');
            return;
        }
        const detail = runtimeCache.courseDetailMap.get(String(route.bizId)) || await getCourseDetail(route.bizId);
        const { bookId } = getBookMeta(detail, route);
        if (!bookId) {
            setMainStatus('未识别到当前教程 ID');
            return;
        }
        const cached = getCachedBookBank(bookId);
        const localCount = cached?.localCount || 0;
        const ok = window.confirm(
            `确定清空当前教程（${bookId}）的本地题库缓存${localCount ? `（共 ${localCount} 题）` : ''}吗？\n\n` +
            `清空后将恢复仅使用 GitHub 云端题库（未收录时自动回退试错模式）。`
        );
        if (!ok) return;

        busy = true;
        setButtonsState({ isRunning: false, isBusy: true });
        try {
            await clearLocalBank(bookId);
            const bank = await ensureBankStatusLoaded(detail, route, false);
            setMainStatus('已清空本地题库');
            if (bank && bank.count > 0) {
                const verStr = bank.bankVersion ? ` ${bank.bankVersion}` : '';
                setStepStatus(`当前仅走云端题库${verStr}（${bank.count} 题）`);
            } else {
                setStepStatus('云端暂未收录本教程，答题自动回退试错');
            }
        } catch (err) {
            console.error('[QuestionBank] 清空本地题库失败:', err);
            setMainStatus('清空本地题库失败');
            setStepStatus(err?.message || String(err));
        } finally {
            busy = false;
            setButtonsState({ isRunning: false, isBusy: false });
        }
    });

    // 速度档位切换（支持运行中实时生效，并同步推荐挂机时长）
    document.querySelectorAll('input[name="yun_speed_mode"]').forEach((radio) => {
        radio.addEventListener('change', () => {
            const mode = radio.value;
            const prof = getSpeedProfile(mode);
            user_config.speedMode = prof.id;
            user_config.delay = prof.defaultDelay;
            const delayInput = document.getElementById('set_delay');
            if (delayInput) delayInput.value = String(prof.defaultDelay);
            updateSpeedSelectionUi(prof.id);
            if (!running) setMainStatus(`已切换为「${prof.label}」档`);
        });
    });

    // 保存/重置
    document.getElementById('yun_save').addEventListener('click', async () => {
        syncUiToConfig();
        await setValueCompat('config', user_config);
        setMainStatus('配置已保存');
    });
    document.getElementById('yun_reset').addEventListener('click', async () => {
        await deleteValueCompat('config');
        window.location.reload();
    });

    // 单页 / 全自动
    document.getElementById('yun_doone').addEventListener('click', () => {
        syncUiToConfig();
        runSinglePage();
    });
    document.getElementById('yun_start').addEventListener('click', () => {
        if (running) {
            running = false;
            setMainStatus('正在停止...');
            setStepStatus('等待当前步骤安全结束');
            const startBtn = document.getElementById('yun_start');
            if (startBtn) startBtn.disabled = true;
        } else {
            syncUiToConfig();
            runAutoLoop();
        }
    });

    initConfToUi();
    updatePanelVisibility();
}

function setupSpaWatcher() {
    let lastHref = location.href;
    const onRouteChange = () => {
        if (location.href !== lastHref) {
            lastHref = location.href;
            // 若页面跳转离开阅读器则停止自动循环
            if (running && !isNewReaderPage() && !isLegacyCoursePage()) {
                running = false;
            }
        }
        mountPanel();
        updatePanelVisibility();
    };

    const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    try {
        const origPush = pageWin.history.pushState;
        const origReplace = pageWin.history.replaceState;
        pageWin.history.pushState = function (...args) {
            const ret = origPush.apply(this, args);
            setTimeout(onRouteChange, 150);
            return ret;
        };
        pageWin.history.replaceState = function (...args) {
            const ret = origReplace.apply(this, args);
            setTimeout(onRouteChange, 150);
            return ret;
        };
    } catch {}

    window.addEventListener('popstate', () => setTimeout(onRouteChange, 150));
    setInterval(() => {
        if (!panelMounted && document.body) mountPanel();
        if (location.href !== lastHref) onRouteChange();
        else if (panelMounted && isNewReaderPage()) updateMetaDisplay();
    }, 1500);
}

// 启动入口
extendConsole(window.console, true);
console.capsule('视听说', `v${SCRIPT_VERSION}`);
initHook();

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        mountPanel();
        setupSpaWatcher();
    });
} else {
    mountPanel();
    setupSpaWatcher();
}
window.addEventListener('load', () => {
    mountPanel();
    updatePanelVisibility();
});

/******/ })()
;