import { user_config } from './config';
import { RANDOM_VOCABULARY_SET, RANDOM_PHRASE_SET, getRanWord, getRanPhrase, sleep, stripHtml, safeJsonParse } from './utils';
import {
    getCourseDetail,
    getTextbookDetail,
    getCatalogList,
    getChapterContent,
    getExerciseEcho,
    submitExerciseAnswer,
    submitLearningContent,
    loadChallengeResult,
    startRechallenge,
    evaluateSpeech
} from './elt_api';
import {
    getBookMeta,
    computeQuestionHash,
    loadBookBank,
    lookupQuestionAnswer,
    importLocalBankJson,
    downloadJsonFile
} from './question_bank';

// 新版全部 24 种题型枚举（与站点 src-*.js 保持 1:1 一致）
export const Q_TYPE = {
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

export function parseReaderRoute() {
    const m = location.pathname.match(/\/course_center\/reader\/(student_course|public_course|textbook)\/(\d+)/);
    if (!m) return null;
    return {
        readerType: m[1],
        bizId: m[2],
        contentType: m[1] === 'textbook' ? 1 : 2
    };
}

export function isNewReaderPage() {
    return !!parseReaderRoute() || !!document.querySelector('.textbook-preview-layout');
}

// 获取当前可见章节的 catalogId
export function getActiveCatalogId() {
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

export function getPaginationInfo() {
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
export async function ensurePaginationMode() {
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
export async function refreshCurrentPageView() {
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
export async function goToNextPage(prevCatalogId, shouldStop) {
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
export function pokeActivity() {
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
export async function findFirstUnfinishedCatalogNode({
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
export async function jumpToCatalogNode(targetCatalogId, shouldStop) {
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
export async function refreshSidebarProgress({ bizId, readerType, catalogId, lastContentId, apiOpts }) {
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
export function mapQuestionTypeToConfigKey(qType) {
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

export function isQuestionTypeEnabled(qType) {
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
export async function doNewPage({ onMainStatus, onStepStatus, shouldStop, refreshUi = false }) {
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
export async function exportCourseQuestionBank({ onMainStatus, onStepStatus, shouldStop } = {}) {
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
export async function verifyCourseQuestionBank({
    onMainStatus,
    onStepStatus,
    shouldStop,
    confirmLiveProbe,
    confirmDownloadPatch,
    confirmDownloadClean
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
    // 阶段 3：汇总结果，导出疑点/错题修复补丁（可直接合并仓库）或洁净全量题库
    // =========================================
    const invalidIdSet = new Set(invalidList.map((x) => String(x.qid)));
    const unresolvedSuspectItems = suspectList.filter((item) => {
        const k = String(item.qid);
        return !verifiedIds.has(k) && !correctedMap.has(k);
    });

    const cleanedQuestions = {};
    let newlyVerifiedCount = 0;

    for (const [qid, entry] of bank.byId.entries()) {
        if (invalidIdSet.has(qid)) continue;
        if (correctedMap.has(qid)) {
            const c = correctedMap.get(qid);
            cleanedQuestions[qid] = {
                type: c.type,
                answer: c.answer,
                ...(c.hash ? { hash: c.hash } : {}),
                verified: true
            };
            continue;
        }
        const nowVerified = entry.verified || verifiedIds.has(qid);
        if (nowVerified && !entry.verified) newlyVerifiedCount += 1;
        cleanedQuestions[qid] = {
            type: entry.type,
            answer: sanitizeStoredAnswer(entry.type, entry.answer),
            ...(entry.hash ? { hash: entry.hash } : {}),
            ...(nowVerified ? { verified: true } : {}),
            ...(entry.sub ? { sub: true } : {})
        };
    }

    const totalPassed = verifiedIds.size;
    const unresolvedSuspects = unresolvedSuspectItems.length;
    const summaryText = `校验完成：实证 ${totalPassed} · 纠偏 ${correctedMap.size} · 疑点 ${unresolvedSuspects} · 脏数据 ${invalidList.length}`;
    if (onMainStatus) onMainStatus(summaryText);
    if (onStepStatus) {
        if (restoredQuestionCount > 0) {
            onStepStatus(`已自动帮账号恢复 ${restoredQuestionCount} 道错题为满分，可导出补丁修复仓库`);
        } else if (correctedMap.size > 0) {
            onStepStatus(`已纠偏 ${correctedMap.size} 题，可导出补丁 JSON 合并修复仓库`);
        } else if (invalidList.length === 0 && unresolvedSuspects === 0) {
            onStepStatus('全部命中题目均已实证无误！');
        } else {
            onStepStatus('疑点/异常清单已输出至 F12 控制台，可导出补丁');
        }
    }

    const hasPatchContent = correctedMap.size > 0 || invalidList.length > 0 || unresolvedSuspects > 0;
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
            // 若补丁含可落地的纠偏或删脏数据，同步更新本地缓存立即生效
            if (correctedMap.size > 0 || removedIds.length > 0) {
                try {
                    await importLocalBankJson(JSON.stringify(patchObj), bookId);
                } catch {}
            }
            if (onStepStatus) onStepStatus(`已导出修复补丁 ${patchFilename}（可直接合并至题库仓库）`);
        }
    } else if (newlyVerifiedCount > 0 && typeof confirmDownloadClean === 'function') {
        const shouldSave = await confirmDownloadClean({
            bookId,
            bookTitle,
            totalClean: Object.keys(cleanedQuestions).length,
            removedInvalid: invalidList.length,
            correctedCount: correctedMap.size,
            newlyVerifiedCount
        });
        if (shouldSave) {
            const sortedQuestions = Object.fromEntries(
                Object.entries(cleanedQuestions).sort((a, b) => Number(a[0]) - Number(b[0]))
            );
            const cleanObj = {
                schemaVersion: 1,
                bookId,
                bookTitle: bookTitle || bank.bookTitle || '',
                questionBankId,
                ...(bank.bankVersion ? { bankVersion: bank.bankVersion } : {}),
                updatedAt: new Date().toISOString().slice(0, 10),
                questionCount: Object.keys(sortedQuestions).length,
                questions: sortedQuestions
            };
            const filename = `${bookId}.json`;
            downloadJsonFile(filename, cleanObj);
            try {
                await importLocalBankJson(JSON.stringify(cleanObj), bookId);
            } catch {}
            if (onStepStatus) onStepStatus(`已下载洁净版 ${filename} 并同步至本地缓存`);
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
