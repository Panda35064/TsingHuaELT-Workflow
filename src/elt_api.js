import oralFallbackB64 from './assets/oral_fallback_b64.txt';
import { getSpeedProfile } from './config';
import { runtimeCache } from './hook';
import { sleep, stripHtml } from './utils';

export const API_BASE = 'https://zhjyapi.tsinghuaelt.com/elt-user';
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

export const CHIVOX_CORE = {
    WORD: 'en.word.score',
    SENT: 'en.sent.score',
    EXAM: 'en.pred.score',
    ORAL_ANSWER: 'en.asr.rec'
};

export function getAuthHeaders(extra = {}) {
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

export async function apiRequest(method, path, body = undefined, opts = {}) {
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

export async function getCourseDetail(courseId, opts = {}) {
    if (runtimeCache.courseDetailMap.has(String(courseId))) {
        return runtimeCache.courseDetailMap.get(String(courseId));
    }
    const data = await apiRequest('GET', `/course/${courseId}/detail`, undefined, opts);
    if (data) runtimeCache.courseDetailMap.set(String(courseId), data);
    return data;
}

export async function getTextbookDetail(textbookId, opts = {}) {
    const key = `tb:${textbookId}`;
    if (runtimeCache.courseDetailMap.has(key)) {
        return runtimeCache.courseDetailMap.get(key);
    }
    const data = await apiRequest('GET', `/textbook/${textbookId}/detail`, undefined, opts);
    if (data) runtimeCache.courseDetailMap.set(key, data);
    return data;
}

export async function getCatalogList(courseId, opts = {}) {
    const data = await apiRequest('GET', `/course/${courseId}/catalog/list/with/progress?user_id=0&type=0`, undefined, opts);
    if (Array.isArray(data)) runtimeCache.catalogListMap.set(String(courseId), data);
    return data || [];
}

export async function getChapterContent(bizId, catalogId, contentType = 2, opts = {}) {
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

export async function getExerciseEcho(contentId, bizId, contentType = 2, opts = {}) {
    const data = await apiRequest(
        'GET',
        `/question/echo/content/${contentId}/answer?content_type=${contentType}&biz_id=${bizId}`,
        undefined,
        opts
    );
    if (data) runtimeCache.exerciseEchoMap.set(Number(contentId), data);
    return data;
}

export async function submitExerciseAnswer(payload, opts = {}) {
    await waitForSubmitSlot(opts);
    recordSubmitTimestamp();
    return apiRequest('POST', '/question/submit/answer', payload, opts);
}

export async function submitLearningContent({ courseId, catalogId, contentId }, opts = {}) {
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

export async function loadChallengeResult(courseId, catalogId, opts = {}) {
    return apiRequest('GET', `/user/study/course/${courseId}?catalog_id=${catalogId}`, undefined, opts);
}

export async function startRechallenge(courseId, catalogId, opts = {}) {
    return apiRequest('GET', `/question/rechallenge?course_id=${courseId}&catalog_id=${catalogId}`, undefined, opts);
}

export async function saveStudyTime({ bizId, contentType = 2, catalogId }, opts = {}) {
    return apiRequest(
        'POST',
        '/user/study/time/record',
        { bizId: String(bizId), contentType: Number(contentType), catalogId: Number(catalogId) },
        { ...opts, ignoreCodes: [516] }
    );
}

export async function getFileDetail(fileId, opts = {}) {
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
    const raw = atob(oralFallbackB64.trim());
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

export async function evaluateSpeech({ audioFileId = '', refText = '', mode = 'sent', shouldStop = null, onStatus = null }) {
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
