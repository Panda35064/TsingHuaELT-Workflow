import { currentSignal, panelClosed, checkNotStopped, scopedFetch, fetchBinaryWithFallback } from './task';
import { user_config } from './config';
import { sleep } from './utils';

const pageWin = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;

// 共享运行时缓存（供新版 API 与旧版兼容模式使用）
export const runtimeCache = {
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

export function initHook(isLegacyTaskRunning = () => false) {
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
                        if (panelClosed) return;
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
                    if (!panelClosed && this._yunUrl && this._yunUrl.includes('zhjyapi.tsinghuaelt.com')) {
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
                if (this._yunBypass || !this._yunIsLegacyChivox || panelClosed || !isLegacyTaskRunning()) {
                    return super.send(data);
                }
                // 旧版清华社 Chivox 语音回放兼容
                try {
                    if (typeof data === 'object' && user_config.autorecord) {
                        if (!this._doingTopic) return;
                        const topic = this._doingTopic;
                        this._doingTopic = undefined;
                        const signal = currentSignal();
                        scopedFetch(`https://open.izhixue.cn/resource/web/url?token=${encodeURIComponent(runtimeCache.uploadToken)}&resourceId=${encodeURIComponent(topic.audio)}`)
                            .then((r) => { checkNotStopped(signal); return r.json(); })
                            .then((response) => {
                                checkNotStopped(signal);
                                const audioUrl = response?.data?.PlayAuth;
                                if (!audioUrl) return;
                                const onBuf = async (buf) => {
                                    for (let i = 0; i < buf.byteLength; i += 3840) {
                                        checkNotStopped(signal);
                                        super.send(buf.slice(i, i + 3840));
                                        await sleep(40, signal);
                                    }
                                    checkNotStopped(signal);
                                    super.send(new ArrayBuffer(0));
                                };
                                return fetchBinaryWithFallback(audioUrl).then(onBuf);
                            })
                            .catch(() => {
                                if (!signal.aborted && !panelClosed) {
                                    try { super.send(new ArrayBuffer(0)); } catch {}
                                }
                            });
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
