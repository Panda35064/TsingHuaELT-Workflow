import { stripHtml, safeJsonParse } from './utils';

export const BANK_REPO = 'Panda35064/TsingHuaELT-QuestionBank';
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
export function getBookMeta(courseDetail, route = null) {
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
export function computeQuestionHash(q) {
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
export async function loadBookBank(bookId, { forceRemote = false } = {}) {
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
export async function checkRemoteBankUpdate(bookId, { forceIndex = false } = {}) {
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

export function getCachedBookBank(bookId) {
    return memoryBankCache.get(String(bookId || '').trim()) || null;
}

export function invalidateBookBankMemory(bookId) {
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
export function lookupQuestionAnswer(bank, q) {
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
export async function importLocalBankJson(jsonText, currentBookId = '') {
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

export async function clearLocalBank(bookId) {
    const id = String(bookId || '').trim();
    if (!id) return;
    await gmDelete(`bank_local_${id}`);
    memoryBankCache.delete(id);
}

// 触发浏览器下载 JSON 文件
export function downloadJsonFile(filename, dataObj) {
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
