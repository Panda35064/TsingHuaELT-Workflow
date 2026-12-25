'use strict';
// 本地回归测试。截去浏览器启动入口，使用内存页面、模拟题目和模拟回执。没有网络依赖。
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const source = fs.readFileSync(path.join(__dirname, '..', 'dist', 'main.user.js'), 'utf8');
const mainStart = source.lastIndexOf('// 启动入口');
assert.ok(mainStart > 0);
const beforeBoot = source.slice(0, mainStart);

function fixture() {
    const elements = new Map();
    const view = () => {
        const events = {};
        return {
            style: {}, dataset: {}, checked: false, textContent: '', value: '', disabled: false, hidden: false,
            options: [],
            classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
            addEventListener(name, fn) { events[name] = fn; },
            fire(name = 'click') { return events[name]({ target: this }); },
            appendChild() {}, replaceChildren() {}, setAttribute() {}, removeAttribute() {},
            closest: () => null,
            querySelector: () => view(),
            querySelectorAll: () => []
        };
    };
    const document = {
        querySelector() { return null; }, querySelectorAll() { return []; },
        getElementById(id) { return elements.get(id) || null; },
        createElement: view, addEventListener() {},
        head: { appendChild() {} },
        body: { appendChild(panel) {
            elements.set(panel.id, panel);
            for (const m of panel.innerHTML.matchAll(/\bid="([^"]+)"/g)) elements.set(m[1], view());
        } }
    };
    const forbid = () => { throw Error('Network access is disabled in tests'); };
    const state = {
        questions: [], answers: [], receipt: [], receiptQueue: null, examCount: 0, bank: null, submitted: 0,
        submittedPayloads: [], exportedData: null,
        writes: 0, challenges: 0, navigated: 0, metadata: 0, reports: 0, history: [],
        content: [{ id: 22, type: 14 }], chapter: {}, started: false, readFlags: [],
        progress: [], route: { readerType: 'student_course', bizId: '8', contentType: 2 }
    };
    const noop = () => {};
    const win = { addEventListener: noop, history: {}, dispatchEvent: noop };
    class MockDOMParser {
        parseFromString(html) {
            const ids = Array.from(String(html || '').matchAll(/\bid="([^"]+)"/g), (m) => ({
                getAttribute: (k) => (k === 'id' ? m[1] : null)
            }));
            return { querySelectorAll: () => ids };
        }
    }
    const ctx = vm.createContext({
        state, window: win, location: { pathname: '/', href: 'offline' }, document,
        DOMParser: MockDOMParser,
        setTimeout, clearTimeout, setInterval, clearInterval, AbortController,
        console: {log:noop, warn:noop, error:noop, capsule:noop, success:noop, warning:noop},
        fetch: forbid, GM_xmlhttpRequest: forbid
    }, { codeGeneration: { strings: false, wasm: false } });
    const injection = String.raw`
    const mockRead = opts => state.readFlags.push(opts?.readOnly);
    const before = { doNewPage, getChapterContent, apiRequest };
    getCourseDetail = async (_, opts) => { mockRead(opts); return { id: 8, ...state.chapter }; };
    parseReaderRoute = () => state.route;
    getActiveCatalogId = () => 1;
    getCatalogList = async (_, opts) => { mockRead(opts); return [{ id: 1 }]; };
    getChapterContent = async (...args) => { mockRead(args.at(-1)); return state.content; };
    flattenCatalogPages = () => [{id: 1, title: 'fake'}];
    getExerciseEcho = async (...args) => {
        mockRead(args.at(-1));
        return { questionVOList: state.questions, questionAnswerItemVOList: state.answers, answerCount: state.examCount };
    };
    loadBookBank = async () => state.bank;
    startRechallenge = async () => { ++state.challenges; };
    submitExerciseAnswer = async (payload) => {
        ++state.submitted;
        state.submittedPayloads.push(payload);
        if (Array.isArray(state.receiptQueue) && state.receiptQueue.length) {
            return state.receiptQueue.shift();
        }
        return state.receipt;
    };
    submitLearningContent = async data => { state.progress.push(data.contentId); ++state.writes; };
    refreshSidebarProgress = async () => {};
    refreshCurrentPageView = async () => {};
    downloadJsonFile = (name, data) => { ++state.reports; state.exportedData = data; };
    updateMetaDisplay = () => { if (!panelClosed) ++state.metadata; };
    ensurePaginationMode = async () => true;
    findFirstUnfinishedCatalogNode = async () => null;
    goToNextPage = async () => { ++state.navigated; return {ok:false, reason:'last-page'}; };
    const trace = message => state.history.push(message);
    const params = () => ({
        bizId: 8, catalogId: 1, contentType: 2, contentId: 22, questionBank: state.bank,
        courseDetail: state.chapter, onMainStatus: trace, onStepStatus: trace, shouldStop: () => false
    });
    globalThis.h = {
        config: user_config, types: Q_TYPE, content: CONTENT_TYPE_ENUM, elements: document.getElementById,
        solve: () => solveExerciseBlock(params()), page: () => before.doNewPage(params()),
        audit: verifyCourseQuestionBank, check: () => verifyCourseQuestionBank({ ...params(), confirmDownloadReport: () => true }),
        exportBank: () => exportCourseQuestionBank(params()),
        fixWrong: () => fixWrongCourseAnswers(params()),
        bank: entries => { state.bank = compileBank('8', {questions: entries}, null); },
        handleMedia: () => handleMediaAndReadingBlocks({...params(),contentList: state.content}),
        grade: gradeReceipt, single: runSinglePage, auto: runAutoLoop, mount: mountPanel, setup: setupSpaWatcher,
        show: updatePanelVisibility, close: closePanel, stop: stopTask, begin: beginTask, finish: finishTask,
        running: () => running, busy: () => busy, closed: () => panelClosed, watch: () => watchTimer,
        wait: sleep, connection: runChivoxWs, gm: scopedGmRead, read: scopedFetch, legacy: doLegacyTopic, api: before.apiRequest,
        stall() { doNewPage = async opts => { state.started = true; state.stop = opts.shouldStop;
            await sleep(30000); state.writes++; return {ok:true}; }; }
    };
    })();
    `;
    vm.runInContext(beforeBoot + injection, ctx, {timeout:1200});
    return { ...ctx.h, state, ctx, document };
}
const single = { id: 7, type: 'choice_single', obSub: 'ob', extension: [{idx:'A'}, {idx:'B'}] };
const second = { ...single, id: 8 };
const essay = {id: 9, type:'essay_writing', obSub:'sub'};
const hit = {type: single.type, answer:'A'};
const tick = () => new Promise(resolve => setImmediate(resolve));

for (const mode of ['trial','bank']) {
    test('禁止试错时缺题整组暂停，未重闯或提交 · ' + mode, async () => {
        const h = fixture();
        Object.assign(h.config,{autotryerr:false,answerMode:mode,loop:4,redo:true});
        Object.assign(h.state,{questions:[single,second],chapter:{learnMode:2},examCount:1});
        h.bank({7: hit});
        assert.equal((await h.solve()).status,'manual');
        assert.equal(h.state.submitted + h.state.challenges + h.state.writes,0);
    });
}
test('关闭试错仍可处理已有记录，但不会因判错追加提交',async () => {
    const h = fixture();
    h.config.autotryerr = false;
    Object.assign(h.state,{questions:[single],receipt:[{questionId:7,answerStatus:0}]});
    h.bank({7:hit});
    assert.equal((await h.solve()).status,'partial');
    assert.equal(h.state.submitted,1);
    assert.equal(h.state.writes,0);
});
test('旧版关闭试错时不点击重试或提交', async () => {
    const h = fixture();
    h.ctx.window.$ = () => ({length:0});
    Object.assign(h.config, {autotryerr:false,loop:3,redo:true});
    assert.equal(await h.legacy(),'manual');
});
for (const type of ['essay_writing', 'essay_translate', 'essay_questions_answers']) {
    test('找不到文本答案时不填入随机短语 · ' + type, async () => {
        const h = fixture();
        h.state.questions = [{ ...essay, type }];
        for (const answer of [null, {answer:'Yes, it is.'},{answer:'Answers will vary.'},{answer:'   '}, {answer:890}]) {
            if (answer) h.bank({9:{type,answer}});
            assert.equal((await h.solve()).status,'manual');
        }
        assert.equal(h.state.writes + h.state.submitted,0);
    });
}
test('混合题缺少主观答案时整组暂停，旧版文本框保留人工处理',async () => {
    const h = fixture();
    h.state.questions = [single,essay];
    h.bank({7:hit});
    assert.equal((await h.solve()).status,'manual');
    assert.equal(h.state.submitted,0);
    h.ctx.window.$ = sel => ({length:sel.includes('textarea')?1:0});
    assert.equal(await h.legacy(),'manual');
});
test('只读校验发现疑点后仅导出报告，网络读操作都带只读标志',async () => {
    const h = fixture();
    h.state.questions = [single,second];
    h.bank({7:hit,8:{...hit,answer:'unknown'}});
    const r = await h.check();
    assert.equal(r.suspectCount,1);
    assert.equal(r.invalidCount,1);
    assert.equal(h.state.reports,1);
    assert.equal(h.state.submitted+h.state.challenges+h.state.writes,0);
    assert.ok(h.state.readFlags.length>=4 && h.state.readFlags.every(x=>x===true));
    await assert.rejects(h.api('POST','/offline',undefined,{readOnly:true}),/只读/);
    assert.doesNotMatch(source,/confirmLiveProbe|failedRestoreIds|livePassedCount|恢复账号满分|\bgetRanPhrase\b/);
});
for (const missing of [false,true]) {
    test('最近一次评分决定页面状态，旧判分不混入 · '+ (missing?'缺少回执':'部分错误'),async () => {
        const h = fixture();
        h.config.autotryerr = false;
        h.config.redo = true;
        h.state.questions = [single,second];
        h.bank({7:hit,8:hit});
        h.state.answers = [{questionId:8,answerStatus:1,userAnswer:'A'}];
        h.state.receipt = [{questionId:7,answerStatus:1}];
        if (!missing) h.state.receipt.push({questionId:8,answerStatus:0});
        const r = await h.page();
        assert.equal(r.reason,missing?'pending':'partial');
        assert.equal(r.doneCount,0);
        assert.equal(r.rightCount,1);
        assert.equal(h.state.writes,0);
        assert.match(h.state.history.at(-1),/1\/2/);
        assert.doesNotMatch(h.state.history.join(' '),/满分|已完成/);
    });
}
test('确认全对、主观待核、缺失、重复回执分别统计', () => {
    const h = fixture();
    const receipt = [{questionId:7,answerStatus:1}];
    assert.equal(h.grade([single],receipt).status,'done');
    assert.equal(h.grade([essay],[]).status,'submitted');
    assert.equal(h.grade([single,essay],receipt).status,'submitted');
    assert.equal(h.grade([single],null).status,'pending');
    assert.equal(h.grade([single],receipt.concat(receipt)).status,'pending');
});
test('处理已有的主观题答案时不显示满分',async () => {
    const h = fixture();
    h.state.questions = [essay];
    h.bank({9:{type:essay.type,answer:{answer:'Sample for offline validation'}}});
    const r = await h.page();
    assert.equal(r.doneCount,0);
    assert.equal(r.submittedCount,1);
    assert.doesNotMatch(h.state.history.join(' '),/满分|已完成/);
});
test('最终一次判错也不报告完成，自动任务停止翻页',async () => {
    const h = fixture();
    h.state.questions = [single];
    h.state.answers = [{questionId:7,answer:'A'}];
    h.state.receipt = [{questionId:7,answerStatus:0}];
    h.config.autotryerr = false;
    const r = await h.page();
    assert.equal(r.reason,'partial');
    assert.equal(h.state.writes,0);
    h.ctx.location.pathname = '/';
    await h.auto();
    assert.equal(h.state.navigated,0);
    assert.equal(h.state.submitted,2);
    assert.equal(h.state.writes,0);
});

test('关闭音视频与文本时所有非练习内容都不播放、不上报',async () => {
    const h = fixture();
    h.config.autodo = h.config.autodo.filter(k=>k!=='auto_video');
    h.state.content = Object.values(h.content).filter(v=>v!==14).map(type=>({type,id:type}));
    let played = 0;
    h.document.querySelector = () => { ++played; return null; };
    assert.equal(await h.handleMedia(),0);
    assert.equal(played,0);
    const r = await h.page();
    assert.equal(r.mediaHandled,0);
    assert.equal(h.state.writes,0);
    assert.equal(h.state.submitted,0);
});
test('音视频开关不会误伤单独的已确认练习',async () => {
    const h = fixture();
    h.config.autodo = h.config.autodo.filter(k=>k!=='auto_video');
    h.state.content.push({type:5,id:80});
    h.state.questions = [single];
    h.bank({7:hit});
    h.state.receipt=[{questionId:7,answerStatus:1}];
    const r = await h.page();
    assert.equal(r.doneCount,1);
    assert.deepEqual(h.state.progress,[22]);
});
test('正在播放时取消，恢复静音设置并停止后续上报',async () => {
    const h = fixture();
    let pauses = 0;
    const media = { muted:false,paused:true,play:()=>new Promise(()=>{}),pause(){pauses++;} };
    h.document.querySelector=()=>({querySelector:()=>media});
    h.state.content = [{id:1,type:9}];
    h.begin();
    const job = h.handleMedia();
    await tick();
    h.stop();
    await assert.rejects(job,/STOPPED/);
    h.finish();
    assert.equal(media.muted,false);
    assert.ok(pauses>0);
    assert.equal(h.state.writes,0);
});
for (const action of ['yun_start','yun_close','set_tryerr','auto_video']) {
    test('单页运行时可中断 · ' + action, async () => {
        const h = fixture();
        h.stall();
        h.mount();
        await tick();
        const btn = h.elements('yun_start');
        h.elements('yun_doone').fire();
        try {
            assert.equal(h.state.started,true);
            assert.equal(btn.disabled,false);
            assert.equal(btn.textContent,'停止');
            assert.equal(h.state.stop(),false);
            const target = h.elements(action);
            if (action.startsWith('yun_')) target.fire();
            else {target.checked = false;target.fire('change');}
            await tick();
            assert.equal(h.state.stop(),true);
            assert.equal(h.running(),false);
            assert.equal(h.busy(),false);
            assert.equal(h.state.writes,0);
            if (action==='yun_close') {
                assert.equal(h.closed(),true);
                h.show();
                assert.equal(h.elements('yun_panel_root').style.display,'none');
                assert.equal(h.begin(),false);
            } else {
                assert.equal(btn.disabled,false);
                assert.equal(h.begin(),true);
                h.finish();
            }
        } finally { h.stop(); }
    });
}
test('关闭全自动时同步清理页面轮询和任务计时器',async () => {
    const h = fixture();
    h.mount();
    await tick();
    h.setup();
    h.stall();
    try {
        h.elements('yun_start').fire();
        await tick();
        assert.equal(h.state.started,true);
        h.elements('yun_close').fire();
        await tick();
        assert.equal(h.watch(),null);
        assert.equal(h.busy(),false);
        assert.equal(h.state.navigated+h.state.writes,0);
    } finally {
        h.close(h.elements('yun_panel_root'));
    }
});
test('中断挂起的模拟网络请求并隔离下一次任务',async () => {
    const h = fixture();
    let aborted = 0;
    h.ctx.fetch = (_,options) => new Promise((resolve,reject) => {
        options.signal.addEventListener('abort',()=>{++aborted;reject(Error('cancelled'));});
    });
    h.ctx.GM_xmlhttpRequest = () => ({ abort() {++aborted;} });
    h.begin();
    const waiting = [h.read('offline'),h.gm({}),h.wait(60000)];
    h.stop();
    for (const job of waiting) await assert.rejects(job,/STOPPED/);
    h.finish();
    assert.equal(aborted,2);
    h.begin();
    await h.wait(1);
    h.finish();
});

test('旧版混合页包含视频和练习时，取消试错仍能阻止重试与交卷',async () => {
    const h = fixture();
    h.ctx.window.$ = sel=>({length:sel.includes('prismPlayer') || sel.includes('lib-single') ? 1 : 0});
    h.config.autotryerr=false;
    h.config.redo=true;
    assert.equal(await h.legacy(),'manual');
});
test('媒体不存在或播放失败时不写学习记录',async () => {
    const h = fixture();
    h.state.content = [{id:1,type:9}];
    assert.equal(await h.handleMedia(),0);
    const media = { muted:false, paused:true, play:()=>Promise.reject(Error('blocked')), pause(){} };
    h.document.querySelector=()=>({querySelector:()=>media});
    assert.equal(await h.handleMedia(),0);
    assert.equal(media.muted,false);
    assert.equal(h.state.writes,0);
});
test('关闭面板可中断未点击开始时的后台读取，之后禁止重新读取',async () => {
    const h = fixture();
    h.mount();
    await tick();
    let aborts=0;
    h.ctx.GM_xmlhttpRequest=()=>({abort(){aborts++;}});
    const read = h.gm({});
    h.elements('yun_close').fire();
    await assert.rejects(read,/STOPPED/);
    await assert.rejects(h.gm({}),/STOPPED/);
    assert.equal(aborts,1);
});
test('中途停止后迟到的模拟回执不得触发下一次操作',async () => {
    const h = fixture();
    let release;
    h.ctx.fetch=()=>new Promise(resolve=>{release=resolve;});
    h.begin();
    const pending=h.read('offline').then(()=>h.state.writes++);
    h.stop();
    h.finish();
    h.begin();
    release({});
    await assert.rejects(pending,/STOPPED/);
    assert.equal(h.state.writes,0);
    h.finish();
});
test('不存在原来的实测提交入口或回调', () => {
    const audit = fixture().audit.toString();
    assert.ok(audit.includes('readOnly: true'));
    assert.doesNotMatch(audit,/submitExerciseAnswer|submitLearningContent|startRechallenge|importLocalBankJson|saveStudyTime|refreshSidebarProgress|apiRequest\s*\(/);
    assert.doesNotMatch(source,/getRanPhrase|confirmLiveProbe|未实测|实验后恢复|自动帮账号恢复|试错模式.*交满分/);
});

test('关闭面板会清理尚在连接的模拟语音请求', async () => {
    const h = fixture();
    let closed = 0;
    h.ctx.window.WebSocket = class {
        close() { ++closed; }
    };
    h.begin();
    const waiting = h.connection('offline', {}, {}, new ArrayBuffer(0));
    h.close({style:{}});
    await assert.rejects(waiting, /STOPPED/);
    h.finish();
    assert.equal(closed, 1);
    assert.equal(h.state.submitted, 0);
});

test('填空题保留平台判分标准答案 Answers will vary. 并可正常导出，同时仍拦截随机词', async () => {
    const h = fixture();
    const fillQ = {
        id: 101,
        type: 'fill_base',
        obSub: 'ob',
        stem: '<p>drinks <span class="zty-exercise-item-fill-blank" id="b1"></span> fruit <span class="zty-exercise-item-fill-blank" id="b2"></span></p>'
    };
    h.state.questions = [fillQ];
    h.state.answers = [{
        questionId: 101,
        answerStatus: 0,
        userAnswer: JSON.stringify([{ idx: 'b1', answer: 'magnificent' }, { idx: 'b2', answer: 'analysis' }]),
        answer: JSON.stringify([
            { idx: 'b1', val: 'Answers will vary.', standardAnswer: 'Answers will vary.' },
            { idx: 'b2', val: 'Answers will vary.', standardAnswer: 'Answers will vary.' }
        ])
    }];
    h.state.examCount = 1;
    const exp = await h.exportBank();
    assert.equal(exp.ok, true);
    assert.equal(exp.questionCount, 1);
    assert.deepEqual(structuredClone(h.state.exportedData.questions['101'].answer), [
        { idx: 'b1', answer: 'Answers will vary.' },
        { idx: 'b2', answer: 'Answers will vary.' }
    ]);
});

test('扫描错题重答：先按题库重答成功时不触发试错', async () => {
    const h = fixture();
    h.config.answerMode = 'trial';
    h.config.autotryerr = false;
    h.state.questions = [single];
    h.state.examCount = 1;
    h.state.answers = [{ questionId: 7, answerStatus: 0, userAnswer: 'B' }];
    h.bank({ 7: hit });
    h.state.receipt = [{ questionId: 7, answerStatus: 1, userAnswer: 'A' }];
    const r = await h.fixWrong();
    assert.equal(r.ok, true);
    assert.equal(r.wrongBlockCount, 1);
    assert.equal(r.fixedByBank, 1);
    assert.equal(r.fixedByTrial, 0);
    assert.equal(h.state.submitted, 1);
    assert.equal(h.state.submittedPayloads[0].questionItemList[0].userAnswer, 'A');
});

test('扫描错题重答：题库答案仍判错时自动切换试错模式并填入正确答案', async () => {
    const h = fixture();
    h.config.autotryerr = false;
    const fillQ = {
        id: 102,
        type: 'fill_base',
        obSub: 'ob',
        stem: '<p><span class="zty-exercise-item-fill-blank" id="k1"></span></p>'
    };
    h.state.questions = [fillQ];
    h.state.examCount = 1;
    h.state.chapter = { errorNumShow: 2 };
    h.state.answers = [{ questionId: 102, answerStatus: 0, userAnswer: JSON.stringify([{ idx: 'k1', answer: 'wrong' }]) }];
    h.bank({ 102: { type: 'fill_base', answer: [{ idx: 'k1', answer: 'stale' }] } });
    h.state.receiptQueue = [
        // 第 1 次：先按题库重答，仍判错，同时平台返回真实标准答案 "Answers will vary."
        [{
            questionId: 102,
            answerStatus: 0,
            answer: JSON.stringify([{ idx: 'k1', val: 'Answers will vary.', standardAnswer: 'Answers will vary.' }])
        }],
        // 第 2 次：自动取回标准答案提交并判对
        [{
            questionId: 102,
            answerStatus: 1,
            userAnswer: JSON.stringify([{ idx: 'k1', answer: 'Answers will vary.' }])
        }]
    ];
    const r = await h.fixWrong();
    assert.equal(r.ok, true);
    assert.equal(r.wrongBlockCount, 1);
    assert.equal(r.fixedBlockCount, 1);
    assert.equal(r.fixedByBank, 0);
    assert.equal(r.fixedByTrial, 1);
    assert.equal(h.state.submitted, 2);
    assert.equal(
        h.state.submittedPayloads[1].questionItemList[0].userAnswer,
        JSON.stringify([{ idx: 'k1', answer: 'Answers will vary.' }])
    );
});
