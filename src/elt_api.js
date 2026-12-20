import oralFallbackB64 from './assets/oral_fallback_b64.txt';
import { runtimeCache } from './hook';
import { sleep, stripHtml } from './utils';

export const API_BASE = 'https://zhjyapi.tsinghuaelt.com/elt-user';
const CHIVOX_SERVER = 'wss://cloud.chivox.com';
const CHIVOX_DEFAULT_APP_ID = '1559186300000010';
const CHIVOX_SDK = { version: '0x07020000', source: '4', protocol: '1' };

let chivoxSignCache = null; // { app, expireAt }
let cachedFallbackWav = null;

// 智能防限频滑动窗口参数（平台 POST /question/submit/answer 实测阈值：约 3s 防重提交 + 10次/60s 触发 429）
const SUBMIT_TS_STORAGE_KEY = '__yun_submit_timestamps__';
const MIN_SUBMIT_GAP_MS = 4200;       // 两次提交最小间隔（+随机抖动，彻底避开 3s 防重提交锁）
const SUBMIT_WINDOW_MS = 63000;       // 滑动窗口时长（略大于 60s）
const MAX_SUBMITS_PER_WINDOW = 8;     // 单窗口上限 8 次（低于平台 10 次/分钟红线，彻底避免 429）
const CONTENT_REPORT_GAP_MS = 1050;   // 学习内容上报最小间隔（对齐站点 1000ms 节流）
let lastContentReportAt = 0;

function loadSubmitTimestamps() {
    const cutoff = Date.now() - SUBMIT_WINDOW_MS;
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
        const cutoff = Date.now() - SUBMIT_WINDOW_MS;
        const clean = arr.filter((t) => t > cutoff).slice(-20);
        sessionStorage.setItem(SUBMIT_TS_STORAGE_KEY, JSON.stringify(clean));
    } catch {}
}

function recordSubmitTimestamp() {
    const list = loadSubmitTimestamps();
    list.push(Date.now());
    saveSubmitTimestamps(list);
}

function pokePageActivity() {
    try {
        window.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: 120, clientY: 120 }));
    } catch {}
}

async function waitForSubmitSlot({ shouldStop = null, onStatus = null } = {}) {
    const now = Date.now();
    const list = loadSubmitTimestamps();
    const lastTs = list.length ? list[list.length - 1] : 0;
    const jitter = Math.floor(Math.random() * 600);
    const waitGap = lastTs ? (lastTs + MIN_SUBMIT_GAP_MS + jitter) - now : 0;
    const waitWindow = list.length >= MAX_SUBMITS_PER_WINDOW
        ? (list[list.length - MAX_SUBMITS_PER_WINDOW] + SUBMIT_WINDOW_MS + jitter) - now
        : 0;
    const waitMs = Math.max(waitGap, waitWindow);
    if (waitMs <= 0) return;

    const isWindowThrottle = waitWindow > waitGap;
    const ok = await waitWithStop(waitMs, shouldStop, (sec) => {
        pokePageActivity();
        if (onStatus) {
            onStatus(isWindowThrottle
                ? `智能控速防限频，${sec}s 后提交...`
                : `提交冷却中，${sec}s 后继续...`);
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

async function getChivoxSign() {
    if (chivoxSignCache && chivoxSignCache.expireAt > Date.now()) {
        return chivoxSignCache.app;
    }
    const headers = getAuthHeaders({ 'Content-Type': 'application/json' });
    const res = await fetch(`${API_BASE}/chivox/sign`, {
        method: 'POST',
        headers,
        body: '{}'
    });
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

async function decodeTo16kWav(arrayBuffer) {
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

        const pcmLen = samples.length * 2;
        const wavBuf = new ArrayBuffer(44 + pcmLen);
        const view = new DataView(wavBuf);
        const writeStr = (off, str) => {
            for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
        };
        writeStr(0, 'RIFF');
        view.setUint32(4, 36 + pcmLen, true);
        writeStr(8, 'WAVE');
        writeStr(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, targetRate, true);
        view.setUint32(28, targetRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeStr(36, 'data');
        view.setUint32(40, pcmLen, true);

        for (let i = 0; i < samples.length; i++) {
            const s = Math.max(-1, Math.min(1, samples[i]));
            view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
        }
        return wavBuf;
    } finally {
        try { await ac.close(); } catch {}
    }
}

async function getFallbackSpeechWav() {
    if (cachedFallbackWav) return cachedFallbackWav;
    const raw = atob(oralFallbackB64.trim());
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    cachedFallbackWav = await decodeTo16kWav(bytes.buffer);
    return cachedFallbackWav;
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

function runChivoxWs(wsUrl, app, requestParams, wavBuf) {
    const RawWS = runtimeCache.originalWebSocket || window.WebSocket;
    return new Promise((resolve, reject) => {
        runtimeCache.bypassWebSocket = true;
        let ws;
        try {
            ws = new RawWS(wsUrl);
        } catch (err) {
            runtimeCache.bypassWebSocket = false;
            reject(err);
            return;
        }
        runtimeCache.bypassWebSocket = false;

        let settled = false;
        const done = (fn, val) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            try { ws.close(); } catch {}
            fn(val);
        };

        const timer = setTimeout(() => done(reject, new Error('Chivox WebSocket 评测超时')), 25000);
        ws.binaryType = 'arraybuffer';

        ws.onopen = () => {
            try {
                ws.send(JSON.stringify({ cmd: 'connect', param: { app, sdk: CHIVOX_SDK } }));
                ws.send(JSON.stringify({
                    cmd: 'start',
                    param: {
                        tokenId: genUuid(),
                        audio: { audioType: 'wav', channel: 1, sampleBytes: 2, sampleRate: 16000 },
                        request: requestParams,
                        app,
                        sdk: CHIVOX_SDK
                    }
                }));
                const chunkSize = 8192;
                for (let off = 0; off < wavBuf.byteLength; off += chunkSize) {
                    if (ws.readyState !== RawWS.OPEN) break;
                    ws.send(wavBuf.slice(off, off + chunkSize));
                }
                if (ws.readyState === RawWS.OPEN) {
                    ws.send(JSON.stringify({ cmd: 'stop' }));
                }
            } catch (err) {
                done(reject, err);
            }
        };

        ws.onmessage = (ev) => {
            if (typeof ev.data !== 'string') return;
            try {
                const msg = JSON.parse(ev.data);
                if (msg.eof === 0 && !msg.errId) return;
                if (msg.errId && msg.errId !== 0) {
                    done(reject, new Error(`Chivox errId=${msg.errId}: ${msg.error || ''}`));
                } else {
                    done(resolve, msg);
                }
            } catch (err) {
                done(reject, err);
            }
        };

        ws.onerror = () => done(reject, new Error('Chivox WebSocket 连接错误'));
        ws.onclose = (ev) => {
            if (!settled) done(reject, new Error(`Chivox WebSocket 提前关闭 (${ev.code})`));
        };
    });
}

export async function evaluateSpeech({ audioFileId = '', refText = '', mode = 'sent' }) {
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

    // 准备 16kHz 单声道 WAV 音频
    let wavBuf;
    if (audioFileId) {
        let audioUrl = audioFileId;
        if (!/^https?:\/\//i.test(audioFileId)) {
            const detail = await getFileDetail(audioFileId);
            audioUrl = detail?.url || '';
        }
        if (audioUrl) {
            const mp3Buf = await fetchBinaryWithFallback(audioUrl);
            wavBuf = await decodeTo16kWav(mp3Buf);
        }
    }
    if (!wavBuf) {
        wavBuf = await getFallbackSpeechWav();
    }

    const app = await getChivoxSign();
    const wsUrl = resName
        ? `${CHIVOX_SERVER}/${encodeURIComponent(coreType)}/${encodeURIComponent(resName)}?e=0&t=0&appKey=${encodeURIComponent(app.applicationId)}`
        : `${CHIVOX_SERVER}/${encodeURIComponent(coreType)}?e=0&t=0&appKey=${encodeURIComponent(app.applicationId)}`;

    const raw = await runChivoxWs(wsUrl, app, requestParams, wavBuf);
    return formatChivoxResult(raw, cleanText, coreType);
}
