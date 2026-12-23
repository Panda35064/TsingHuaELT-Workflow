import { checkNotStopped, panelClosed, openTaskScope, cancelTaskScope, releaseTaskScope, closePanelScope } from './task';
import { sleep, extendConsole, click_btn } from './utils';
import { initHook, runtimeCache } from './hook';
import { getCourseDetail, getTextbookDetail } from './elt_api';
import { submitDelay, pageNextDelay, ANSWER_MODES, SPEED_PROFILES, getSpeedProfile, allauto, user_config, updateUserConfig } from './config';
import * as DOM from './topic_dom';
import {
    isNewReaderPage,
    parseReaderRoute,
    getActiveCatalogId,
    getPaginationInfo,
    ensurePaginationMode,
    goToNextPage,
    findFirstUnfinishedCatalogNode,
    jumpToCatalogNode,
    doNewPage,
    exportCourseQuestionBank,
    verifyCourseQuestionBank,
    pokeActivity
} from './new_solver';
import {
    getBookMeta,
    loadBookBank,
    checkRemoteBankUpdate,
    getCachedBookBank,
    importLocalBankJson,
    clearLocalBank
} from './question_bank';
import yun_css from './assets/yun.css.txt';

const SCRIPT_VERSION =
    (typeof GM_info !== 'undefined' && GM_info?.script?.version) ||
    (typeof GM !== 'undefined' && GM?.info?.script?.version) ||
    (typeof __SCRIPT_VERSION__ !== 'undefined' ? __SCRIPT_VERSION__ : '0.6.7');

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
    if (panelClosed) return;
    const el = document.getElementById('yun_status');
    if (el) el.textContent = String(text || '');
    console.log('[Yun]', text);
}

function setStepStatus(text) {
    if (panelClosed) return;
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

    checkNotStopped();
    const legacyFreeText = $('.lib-textarea-container, .img-blank-answer').length > 0;
    const legacyMedia = $('#J_prismPlayer').length > 0;
    const hasLegacyQuestion = $('.lib-oral-container-top, .lib-fill-blank-do-input-left, .lib-single-item-img, .lib-role-select-item, .ant-select-dropdown-menu-item, .lib-drag-box, .lib-judge-radio, img[title="录音"]').length > 0;
    if (legacyFreeText || (!user_config.autotryerr && (!legacyMedia || hasLegacyQuestion))) {
        setMainStatus('旧版题目需要手动核对，已暂停');
        setStepStatus(legacyFreeText ? '没有可核验的文本答案' : '自动试错已关闭，未点击重试或提交');
        return 'manual';
    }
    if (legacyMedia && !user_config.autodo.includes('auto_video')) return false;

    if (user_config.redo) {
        await DOM.setStatus('重做：准备中');
        await sleep(submitDelay());
        await DOM.setStatus('重做：清除答案');
        await click_btn();
        await DOM.setStatus('重做：等待继续');
    }

    if ($('.wy-course-btn-right').text().indexOf('Submit') === -1 && $('#J_prismPlayer').length === 0) {
        setMainStatus('旧版页面没有可用的提交按钮');
        return false;
    }

    if ($('img[title="录音"]').length !== 0 && user_config.autodo.includes('auto_luyin')) {
        await setTixing('录音');
        await DOM.doReadRepeat();
    } else if ($('.lib-fill-blank-do-input-left').length !== 0 && user_config.autodo.includes('auto_tiankong')) {
        await setTixing('填空');
        await DOM.doTianKone();
    } else if ($('.lib-single-item-img img[src="assets/exercise/no-choices.png"]').length !== 0 && user_config.autodo.includes('auto_duoxuan')) {
        await setTixing('多选');
        await DOM.doMutiChoose();
    } else if ($('.lib-single-item-img').length !== 0 && user_config.autodo.includes('auto_danxuan')) {
        await setTixing('单选');
        await DOM.doSingleChoose();
    } else if ($('.lib-role-select-item').length !== 0 && user_config.autodo.includes('auto_roleplay')) {
        await setTixing('角色扮演');
        await DOM.doRolePlay();
    } else if ($('.ant-select-dropdown-menu-item').length !== 0 && user_config.autodo.includes('auto_dropchoose')) {
        await setTixing('下拉选择');
        await DOM.doDropChoose();
    } else if ($('.lib-drag-box').length !== 0 && user_config.autodo.includes('auto_drag')) {
        await setTixing('托块');
        await DOM.doDrag();
    } else if ($('#J_prismPlayer').length !== 0 && user_config.autodo.includes('auto_video')) {
        await setTixing('视频');
        await DOM.doVideo();
        await sleep(user_config.delay);
        return true;
    } else if ($('.lib-judge-radio').length !== 0 && user_config.autodo.includes('auto_panduan')) {
        await setTixing('判断类题型');
        await DOM.doTF();
    } else {
        await DOM.unSupposedOrSkip();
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

let watchTimer = null;

function beginTask() {
    if (busy || panelClosed) return false;
    openTaskScope();
    running = busy = true;
    setButtonsState({ isRunning: true, isBusy: true });
    return true;
}

function finishTask() {
    const stopped = releaseTaskScope();
    running = busy = false;
    setButtonsState({ isRunning: false, isBusy: false });
    if (stopped && !panelClosed) {
        setMainStatus('任务已停止');
        setStepStatus('已发出的请求可能已生效，请核对记录');
    }
}

function stopTask() {
    running = false;
    cancelTaskScope();
    if (busy && !panelClosed) {
        setMainStatus('正在停止…');
        setStepStatus('取消等待和后续操作');
        const btn = document.getElementById('yun_start');
        if (btn) btn.disabled = true;
    }
}

function closePanel(panel) {
    closePanelScope();
    stopTask();
    if (watchTimer !== null) clearInterval(watchTimer);
    watchTimer = null;
    panel.style.display = 'none';
}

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
    if (!beginTask()) return;

    try {
        if (isNewReaderPage()) {
            const res = await doNewPage({
                onMainStatus: setMainStatus,
                onStepStatus: setStepStatus,
                shouldStop,
                refreshUi: true
            });
            checkNotStopped();
            updateMetaDisplay(res?.courseDetail);
        } else if (isLegacyCoursePage()) {
            const ok = await doLegacyTopic();
            if (ok === true) setMainStatus('旧版操作已结束，请在课程页面核对结果');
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
        finishTask();
    }
}

async function runAutoLoop() {
    if (!beginTask()) return;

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
                            setMainStatus('目录未显示待学节点，请核对成绩');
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

            checkNotStopped();
            while (running) {
                const prevCatalogId = getActiveCatalogId();
                updateMetaDisplay(courseDetail);

                const res = await doNewPage({
                    onMainStatus: setMainStatus,
                    onStepStatus: setStepStatus,
                    shouldStop,
                    refreshUi: false
                });
                checkNotStopped();
                if (res?.courseDetail) courseDetail = res.courseDetail;
                updateMetaDisplay(courseDetail);
                if (prevCatalogId) visitedCatalogIds.add(prevCatalogId);
                if (res?.catalogId) visitedCatalogIds.add(Number(res.catalogId));

                if (!running) {
                    setMainStatus('已手动停止');
                    setStepStatus('');
                    break;
                }
                if (!res.ok && (res.reason !== 'skipped' || user_config.autostop)) break;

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
                                    : '目录遍历结束，请核对成绩');
                                setStepStatus('');
                                break;
                            }
                        }
                    } catch (e) {
                        console.warn('[Yun] 查找下一未学节点失败，回退逐页翻页:', e);
                    }
                }

                checkNotStopped();
                if (!handledJump) {
                    setStepStatus('正在切换下一页...');
                    const nav = await goToNextPage(prevCatalogId, shouldStop);
                    if (!nav.ok) {
                        if (nav.reason === 'last-page') {
                            setMainStatus('已到最后一页，请核对成绩');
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
                if (ok === 'manual') break;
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
        finishTask();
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
        setBankStatusText('暂无题库 · 请核对试错设置', false, bookId);
    }
}

async function triggerAutoRemoteUpdateCheck(bookId) {
    if (panelClosed) return;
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
    if (panelClosed) return;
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
        setBankStatusText('题库拉取失败，请核对设置', false, bookId);
        return null;
    } finally {
        if (bankFetchingId === bookId) bankFetchingId = '';
    }
}

function updateMetaDisplay(courseDetail) {
    if (panelClosed) return;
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
    if (panelClosed) return;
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
    if (panelClosed) return;
    if (panelMounted || document.getElementById('yun_panel_root')) return;
    if (!document.body) return;
    panelMounted = true;

    console.capsule('视听说助手', `v${SCRIPT_VERSION} 新版适配`);
    addStyleCompat(yun_css);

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
                <button type="button" id="yun_close" class="yun-icon-btn" title="停止并关闭，刷新页面可重新打开">×</button>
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
                <label class="yun-check" title="包括双语页和附件"><input type="checkbox" id="auto_video">音视频/文本</label>
            </div>
            <div class="yun-section-title">设置</div>
            <div class="yun-settings-list">
                <label class="yun-check"><input type="checkbox" id="set_tryerr">允许客观题试错</label>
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
                    <button type="button" class="yun-mini-btn" id="yun_bank_verify" title="只比对已有记录，可下载报告，不会提交答案">校验题库</button>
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

    // 折叠仅收起面板，关闭会停止当前任务。
    document.getElementById('yun_toggle').addEventListener('click', () => {
        panel.dataset.userToggled = '1';
        const collapsed = panel.classList.toggle('yun-collapsed');
        document.getElementById('yun_toggle').textContent = collapsed ? '+' : '—';
    });
    document.getElementById('yun_close').addEventListener('click', () => {
        closePanel(panel);
    });

    for (const id of ['auto_video', 'set_tryerr']) {
        document.getElementById(id).addEventListener('change', e => {
            if (running && !e.target.checked) stopTask();
        });
    }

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
        if (!beginTask()) return;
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
            finishTask();
        }
    });

    // 只读核对，可选下载本地报告。
    document.getElementById('yun_bank_verify').addEventListener('click', async () => {
        if (!beginTask()) return;
        try {
            await verifyCourseQuestionBank({
                onMainStatus: setMainStatus,
                onStepStatus: setStepStatus,
                shouldStop,
                confirmDownloadReport: report => window.confirm(
                    `只读校验结果\n匹配 ${report.verifiedCount} 题，疑点 ${report.suspectCount} 题，异常 ${report.invalidCount} 题。\n` +
                    `未收录 ${report.missingInBankCount} 题，读取失败 ${report.unreadableCount} 处。\n没有提交答案或修改题库。是否下载核对报告？`
                )
            });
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
            finishTask();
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
            if (panelClosed) return;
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
                setStepStatus(`教程 ID ${bookId}，缺题处理以试错设置为准`);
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
        if (panelClosed) return;
        const ok = window.confirm(
            `确定清空当前教程（${bookId}）的本地题库缓存${localCount ? `（共 ${localCount} 题）` : ''}吗？\n\n` +
            `清空后只保留云端来源。缺题处理以试错设置为准。`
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
                setStepStatus('云端暂未收录本教程，请核对设置');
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
            stopTask();
        } else {
            syncUiToConfig();
            runAutoLoop();
        }
    });

    initConfToUi();
    updatePanelVisibility();
}

function setupSpaWatcher() {
    if (panelClosed) return;
    let lastHref = location.href;
    const onRouteChange = () => {
        if (panelClosed) return;
        if (location.href !== lastHref) {
            lastHref = location.href;
            // 若页面跳转离开阅读器则停止自动循环
            if (running && !isNewReaderPage() && !isLegacyCoursePage()) {
                stopTask();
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
            !panelClosed && setTimeout(onRouteChange, 150);
            return ret;
        };
        pageWin.history.replaceState = function (...args) {
            const ret = origReplace.apply(this, args);
            !panelClosed && setTimeout(onRouteChange, 150);
            return ret;
        };
    } catch {}

    window.addEventListener('popstate', () => !panelClosed && setTimeout(onRouteChange, 150));
    watchTimer = setInterval(() => {
        if (!panelMounted && document.body) mountPanel();
        if (location.href !== lastHref) onRouteChange();
        else if (panelMounted && isNewReaderPage()) updateMetaDisplay();
    }, 1500);
}

// 启动入口
extendConsole(window.console, true);
console.capsule('视听说', `v${SCRIPT_VERSION}`);
initHook(() => running && isLegacyCoursePage());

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
