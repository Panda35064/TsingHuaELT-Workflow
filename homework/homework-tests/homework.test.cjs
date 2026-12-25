// 离线测试，用模拟页面、答题记录、时钟和网络响应，不调用真实平台。
'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const assert = require('node:assert/strict');
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'TsinghuaELT-0.7.9.user.js'), 'utf8');
new vm.Script(src);
const entry = src.lastIndexOf('// 启动入口');
assert(entry > 0);
const code = new vm.Script(src.slice(0, entry) + `
    Object.assign(test, {
        cfg: user_config, parseHomeworkJson, parseKsExamRoute, parseLegacyHomeworkRoute, updateUserConfig,
        parseLegacyTime, homeworkIdText, homeworkFetch, homeworkPages, ksExamEligible,
        runKsExamDo, runKsExamList, runLegacyHomeworkDetail, runLegacyHomeworkList,
        ksFlattenLeafQuestions, flattenLegacyHomeworkSequence, syncHomeworkSubmitControls,
        syncHomeworkAiSettings, homeworkTypeEnabled, sameHomeworkDraft, beginTask, stopTask, finishTask, ensureHomeworkActive, canSubmitHomework,
        ksSubmitExam, submitLegacyHomework, hasHomeworkAnswer, ksAnswerComplete,
        ksMapAiObject, legacyMapAiObject, extractLegacyJsonObject, homeworkSelections,
        solveHomeworkAiTask, homeworkAiEndpoint,
        maybeResumeKsExam, clearKsExamResume, setKsExamResume, showHomeworkReview,
        legacyRecordComplete, Q_TYPE, readList: ksGetDoingList, realLegacy: legacyHwRequest,
        useMocks() {
            panelConfigReady = Promise.resolve();
            updateMetaDisplay = () => {};
            sleep = mocks.sleep;
            ksRequest = mocks.ksRequest;
            ksGetPaperDetail = mocks.paper;
            ksGetResultDetail = mocks.confirm;
            ksUpdateDoRecords = mocks.save;
            solveKsQuestion = mocks.solve;
            solveLegacyExercise = mocks.solve;
            getLegacyHomeworkBasic = mocks.legacy;
            saveLegacyExerciseAnswer = mocks.legacySave;
            getLegacyExerciseDetail = mocks.detail;
            verifyLegacyHomeworkAnswers = mocks.verify;
            legacyHwRequest = mocks.submitLegacy;
            homeworkCallAi = mocks.ai;
            ksGetTokenInfo = () => ({token: 'offline'});
            runAutoLoop = mocks.resume;
            runSinglePage = mocks.resume;
            legacySignRequest = url => ({url});
        }
    });
})();
`);
const testCases = [];
function test(name, check) { testCases.push([name, check]); }
function fixture(opts = {}) {
    const state = { details:0, saved: [], sent: 0, nav: [], resumed: 0, calls: 0, solved: [], aiCalls: 0 };
    const location = opts.legacy
        ? {hostname:'www.tsinghuaelt.com',pathname:'/legacy/course-student/12/homework-detail-stu/34',hash:''}
        : {hostname:'ks.izhixue.cn',pathname:'/exam/do/34',hash:''};
    location.assign = url => state.nav.push(url);
    const controls = {set_hw_redo:{checked:false,dataset:{}}, set_hw_auto_submit:{checked:false}, set_hw_partial:{checked:false}};
    function element(){return {children:[],replaceChildren(){this.children=[]},appendChild(el){this.children.push(el)}}}
    controls.yun_hw_review=element();
    const storage = new Map(), timers = new Map();
    let next = 0;
    const q = {id:1,type:'judge_basic',stem:'T/F?'};
    const paper = {examResultId:'1234567890123456789',examPaperBase:{paperPartList:[{paperQuestionList:opts.qs||[q]}]},
        examCacheVO:{subMinTime:opts.wait ? 1 : 0},userAnswerList:opts.previous || []};
    const mocks = {
        sleep:async ms => {if (opts.onSleep) opts.onSleep(ms, ctx);},
        ksRequest: async (method,url,params) => {
            if(url.endsWith('/question')){
                state.details++;
                if(opts.detailError)throw new Error(opts.detailError);
                return {data:{paperQuestion:opts.detailQuestion}};
            }
            if(method==='POST'){
                assert.equal(url,'/exam/34/submit');
                assert.equal(params.body.tempSubmit,false);
                assert.equal(params.allowRefresh,false);
                state.sent++;
            }
            return {data:opts.notice ? {description:'须知',hasForceReadLog:0} : {}};
        },
        paper:async()=>paper,confirm:async()=>opts.unconfirmed ? {} : {id:1},
        save:async (exam,id,list)=>{
            assert.equal(exam,'34');assert.equal(id,paper.examResultId);
            assert.equal(list.length,1);
            if(opts.failAt===list[0].paperQuestionId) throw new Error('save failed');
            state.saved.push(list[0].paperQuestionId);
            paper.userAnswerList=paper.userAnswerList.filter(x=>x.paperQuestionId!==list[0].paperQuestionId);
            if(!opts.notSaved)paper.userAnswerList.push(list[0]);
        },
        solve: async item=>{
            state.solved.push(item.id);
            if(opts.onSolve)opts.onSolve(ctx);
            if(opts.invalid) return {record:{type:2,answer:'a'},answer:'x',complete:true};
            if(opts.empty) return {record:null,answer:'',complete:false};
            return {record:{type:1,answer:'a'},answer:'1',complete:!opts.partial,source:opts.source};
        },
        legacy:()=>({homeworkList:opts.legacyList || [{itemType:1,id:1}],submit:state.sent>0}),
        detail:id=>({hwItem:{object:{id:Number(id),type:1}},doRecord:opts.legacyRecords?.[id] ?? opts.legacyExisting}),
        legacySave:(_,id)=>state.saved.push(id),
        verify:()=>{if(opts.verifyFail)throw new Error('failed');return !opts.partial;},
        submitLegacy:(method,url)=>{assert.equal(method,'PUT');assert.match(url,/^homework\/submit/);state.sent++;return {};},
        ai:async()=>opts.ai[state.aiCalls++],
        resume:()=>{state.resumed++}
    };
    const ctx = {test:{},window:{location},location,controls,storage,timers,state,mocks,AbortController,TypeError,URL,
        sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
        document:{getElementById:key=>controls[key]||null,createElement:element},
        console:{warn(){},log(){},error(){}},
        fetch:async (url,init)=>{state.calls++;if(!opts.fetch) throw new Error('未配置模拟响应');return opts.fetch(url,init,state.calls)},
        setTimeout:fn=>{timers.set(++next,fn);return next}, clearTimeout:id=>timers.delete(id)};
    code.runInNewContext(ctx,{timeout:1500});
    const t = ctx.test;
    t.useMocks();
    t.updateUserConfig({hwAutoSubmit:opts.auto,hwAllowPartialSubmit:opts.allow,hwRedo:opts.redo,redo:opts.courseRedo});
    return {...ctx,t,run:()=> (opts.legacy?t.runLegacyHomeworkDetail:t.runKsExamDo)({mode:opts.mode||'single'})};
}

for (const legacy of [false,true]) for (const mode of ['auto','single'])
for (const partial of [true,false]) for(const auto of [undefined, false, 'false','true',true])
for(const allow of [true,false]){
    test('提交矩阵 '+[legacy,mode,partial,auto,allow].join('/'),async()=>{
        const {run,t,state}=fixture({legacy,mode,partial,auto,allow});
        assert(t.beginTask());
        const r=await run();
        const send=auto===true && (!partial||allow);
        assert.deepEqual(state.saved,[1]);
        assert.equal(state.sent,Number(send));assert.equal(state.nav.length,Number(send));
        assert.equal(r.reason,send?'submitted':auto===true?'incomplete':'manual-submit');
        t.finishTask();
    });
}
test('只接受准确的作业路径',()=>{
    const {t,location:l}=fixture({legacy:true});
    assert.equal(t.parseLegacyHomeworkRoute().homeworkId,'34');
    l.pathname='/legacy/';
    for (const tail of ['homework-detail-stu-record/2','homework-detail-stu-done/3','homework-list','homework/9','homework-detail-stu']){
        l.hash='#/course-student/1/'+tail;assert.equal(t.parseLegacyHomeworkRoute(),null);
    }
    l.hash='#/course-student/15/homework-detail-stu/33?x=3';assert.equal(t.parseLegacyHomeworkRoute().homeworkId,'33');
    l.hash='#/course-student/15/homework';assert.equal(t.parseLegacyHomeworkRoute().kind,'list');
    l.hostname='ks.izhixue.cn';l.pathname='/exam/do/123a';assert.equal(t.parseKsExamRoute(),null);
    l.pathname='/exam/do/123/';assert.equal(t.parseKsExamRoute().examId,'123');
});
test('新版逐题保存，第三题失败仍保留前两题',async()=>{
    const {run,state}=fixture({auto:true,failAt:3,qs:[1,2,3,4].map(id=>({id,type:'judge_basic',stem:'judge'}))});
    await assert.rejects(run(),/第 3 题/); assert.deepEqual(state.saved,[1,2]);assert.equal(state.sent,0);
});
test('不覆盖已有数字 0 和未填齐的答案',async()=>{
    const {run,state,controls}=fixture({auto:true,previous:[{paperQuestionId:1,answer:0},{paperQuestionId:2,answer:'[{"idx":"a","answer":"x"}]'}],
       qs:[{id:1,type:'judge_basic',stem:'Judge'}, {id:2,type:'fill_image',stem:'fill',extension:[{idx:'a'},{idx:'b'}]}]});
    const r=await run();assert.equal(r.reason,'incomplete');assert.deepEqual(state.solved,[]);
    assert.equal(controls.yun_hw_review.children.length,2);
    assert.match(controls.yun_hw_review.children[1].textContent,/第 2 题/);
});
test('旧版保留嵌套的已有答案',async()=>{
    const {run,state}=fixture({legacy:true,legacyExisting:{object:'{"type":1,"answer":"a"}'}});
    await run();assert.deepEqual(state.solved,[]);assert.deepEqual(state.saved,[]);
});
test('勾选重做后才覆盖原答案',async()=>{
    const {run,state}=fixture({redo:true,previous:[{paperQuestionId:1,answer:0}]});await run();assert.deepEqual(state.saved,[1]);
});
test('单选和多选检查合法编号',()=>{
    const {t}=fixture();const q={type:2,choices:[{id:'abc'},{id:'def'}]};
    assert.equal(t.legacyRecordComplete(q,{type:2,answer:['bad']}),false);
    assert.equal(t.legacyRecordComplete(q,{type:2,answer:['abc']}),true);
    assert.equal(t.legacyMapAiObject(q,{kind:'choice_multiple'},{choices:[1,3]}),null);
    assert.equal(t.ksMapAiObject({type:'choice_multiple',extension:[{idx:1}]},{kind:'choice_multiple'},{choices:[1,0]}),null);
});
test('跨作业停止保存',async()=>{
    const {t,run,state}=fixture({auto:true,onSolve:ctx=>ctx.location.pathname='/exam/do/56'});
    t.beginTask();await assert.rejects(run(),/STOPPED/);assert.deepEqual(state.saved,[]);assert.equal(state.sent,0);
});
test('须知未确认时停留，不能代替用户确认',async()=>{
    const {run,state}=fixture({notice:true,auto:true});assert.equal((await run()).reason,'notice');assert.equal(state.sent,0);assert.deepEqual(state.saved,[]);
});
test('旧版核验失败不能交卷',async()=>{
    const {run,state}=fixture({legacy:true,verifyFail:true,auto:true,allow:true});assert.equal((await run()).reason,'verification-failed');assert.equal(state.sent,0);
});
test('平台未确认时不再跳转或连交',async()=>{
    const {run,state}=fixture({auto:true,unconfirmed:true});assert.equal((await run()).reason,'unconfirmed');assert.equal(state.sent,1);assert.deepEqual(state.nav,[]);
});
test('等待期间关掉总开关即停止',async()=>{
    const {run,state,t}=fixture({auto:true,wait:true,onSleep:(_,c)=>{c.test.cfg.hwAutoSubmit=false}});
    t.beginTask();assert.equal((await run()).reason,'manual-submit');assert.equal(state.sent,0);
});
test('执行中打开总开关不追溯授权当前任务',async()=>{
    const {run,state,t}=fixture({onSolve:ctx=>{ctx.test.cfg.hwAutoSubmit=true}});
    t.beginTask();assert.equal((await run()).reason,'manual-submit');assert.equal(state.sent,0);
});

test('跨页去重，接口重复同一页时停止',async()=>{
    const {t}=fixture();let pages=0;
    const list=await t.homeworkPages(page=>{pages++;return {items:[{id:1},{id:page===1?2:3}],total:100}});
    assert.equal(list.length,3);assert.equal(pages,3);
});
test('列表覆盖超过 50 项的真实分页',async()=>{
    const {t}=fixture();const list=await t.homeworkPages(p=>({items:Array.from({length:p===3?2:50},(_,i)=>({id:(p-1)*50+i+1})), total:102}));
    assert.equal(list.length,102);assert.equal(list[101].id,102);
});
test('完成记录默认不重做并识别次数限制',()=>{
    const {t}=fixture();assert(!t.ksExamEligible({id:1,lastStatus:2,limitNum:0}));
    assert(t.ksExamEligible({id:1,lastStatus:1,limitNum:1,answeredNum:1}));
    t.cfg.redo=true;t.cfg.hwRedo=true;
    assert(!t.ksExamEligible({id:1,lastStatus:2,limitNum:2,answeredNum:1}));
    assert(!t.ksExamEligible({id:1,lastStatus:2,limitNum:1,answeredNum:1}));
});
test('秒、毫秒、ISO 日期一致',()=>{
    const {t}=fixture();assert.equal(t.parseLegacyTime('2024-01-01T00:00:00Z'),1704067200000);
    assert.equal(t.parseLegacyTime(1704067200),t.parseLegacyTime('1704067200000'));
});
test('组合题的阅读材料按层级继承',()=>{
    const {t}=fixture();
    const out=t.ksFlattenLeafQuestions({paperPartList:[{paperPartDescriptionList:[{material:'A',paperQuestionList:[{material:'B',children:[{id:1},{id:2}]}]}]}]});
    assert.equal(out.length,2);assert.equal(out[0].context,'A\nB');
    const old=t.flattenLegacyHomeworkSequence({homeworkList:[{itemType:3,object:{homeworkList:[{itemType:2},{itemType:3,object:'{"homeworkList":[{"itemType":1}]}'}]}}]});
    assert.equal(old.map(x=>x.kind).join(','),'groupStart,text,groupStart,exercise,groupEnd,groupEnd');
});
test('保留大整数，拒绝精度丢失的题号',()=>{
    const {t}=fixture();assert.equal(t.homeworkIdText('1234567890123456789'),'1234567890123456789');assert.equal(t.homeworkIdText(Number.MAX_SAFE_INTEGER+1),'');
});
test('重复题号在写入前停止',async()=>{
    const {run,state}=fixture({qs:[{id:8},{id:'8'}]});await assert.rejects(run(),/重复/);assert.equal(state.saved.length,0);
});
test('开关互锁且运行中不得重新授权交卷',()=>{
    const {t,controls}=fixture({auto:true,allow:true});t.beginTask();
    controls.set_hw_partial.checked=true;t.syncHomeworkSubmitControls();
    assert(controls.set_hw_partial.disabled);assert(!controls.set_hw_partial.checked);
    controls.set_hw_auto_submit.checked=true;t.syncHomeworkSubmitControls();assert(!t.canSubmitHomework());
    t.finishTask();assert(t.canSubmitHomework());assert(!t.canSubmitHomework(true));
});
for(const reason of ['ok','expired','wrong','stopped','newTask','stale','route']){
    test('续答校验 '+reason,async()=>{
        const {t,location,state,storage,timers}=fixture();
        t.setKsExamResume('single',reason==='wrong'?'ks/88':'ks/34');
        const key=[...storage.keys()][0];
        if(reason==='expired')storage.set(key,JSON.stringify({...JSON.parse(storage.get(key)),expires:1}));
        if(reason==='stale')storage.set(key,'auto');
        t.maybeResumeKsExam();
        if(reason==='stopped')t.stopTask();
        if(reason==='newTask'){t.beginTask();t.finishTask()}
        if(reason==='route')location.pathname='/exam/do/44';
        for(const cb of [...timers.values()])await cb();
        assert.equal(state.resumed,reason==='ok'?1:0);assert.equal(storage.size,0);
    });
}
test('恢复不能重新开启旧设置中的自动交卷',async()=>{
    const {t,timers,state,controls}=fixture();
    t.setKsExamResume('single','ks/34');t.cfg.hwAutoSubmit=true;controls.set_hw_auto_submit.checked=true;
    t.maybeResumeKsExam();for(const cb of [...timers.values()])await cb();
    assert.equal(state.resumed,1);assert.equal(t.cfg.hwAutoSubmit,false);
});
test('防止假空值及判断题 0 被误判',()=>{
    const {t}=fixture();
    for(const x of ['',null,'\u200b','[]','{}','{"answer":"","annex":[]}',[{idx:0,answer:''}]])assert(!t.hasHomeworkAnswer(x));
    for(const x of ['0',0,false,'[0]',{answer:'hi'},'{"answer":"0"}'])assert(t.hasHomeworkAnswer(x));
});
test('跟读检查是否缺句',()=>{
    const {t}=fixture();const q={type:'oral_follow_along',extension:{sentItems:[{idx:1},{idx:2}]}};
    assert(!t.ksAnswerComplete(q,'[]'));
    assert(!t.ksAnswerComplete(q,[{idx:1,answer:{url:'test'}}]));
    assert(t.ksAnswerComplete(q,[{idx:1,answer:{url:'test'}},{idx:2,answer:{url:'test'}}]));
});
test('无模板作文或随意替换的改错占位值',()=>{
    const {t}=fixture();
    assert(!src.includes('function buildLegacyBestEffort('));
    assert(!src.includes('function ksBuildBestEffortAnswer('));
});
test('数组长度与题目空位必须完全匹配',()=>{
    const {t}=fixture();
    const q={type:'fill_image',extension:[{idx:'a'},{idx:'b'}]};
    const task={kind:'fill_blanks',blanks:[{},{}]};
    for(const answers of [['a'],['a','b','c'],['a','']])assert.equal(t.ksMapAiObject(q,task,{answers}),null);
    assert(t.ksMapAiObject(q,task,{answers:['a','b']}).complete);
    assert(!t.ksAnswerComplete(q,[{idx:'a',answer:'yes'},{idx:'a',answer:'yes'}]));
});
test('AI 返回的转义引号和尾部说明',()=>{
    const {t}=fixture();const obj={text:'abc}{"}ok',a:{b:['}']}};
    assert.equal(JSON.stringify(t.extractLegacyJsonObject('json\n'+JSON.stringify(obj)+' note {2}')),JSON.stringify(obj));
    assert.equal(t.extractLegacyJsonObject('{"bad":false'),null);
});
test('AI 首次格式错误只重试一次',async()=>{
    const {t,state}=fixture({ai:['invalid','{"ok":true}']});
    const value=await t.solveHomeworkAiTask({kind:'choice_single'},obj=>({complete:obj.ok}));
    assert(value.complete);assert.equal(state.aiCalls,2);
});
test('AI 缺少材料时不重试',async()=>{
    const {t,state}=fixture({ai:['{"missing":true}']});
    assert.equal(await t.solveHomeworkAiTask({kind:'fill_blanks'},()=>{}),null);
    assert.equal(state.aiCalls,1);
});
test('AI 地址保留查询参数并拒绝远程明文',()=>{
    const {t}=fixture();
    t.cfg.aiBaseUrl='https://example.test/v1/?a=3';assert.equal(t.homeworkAiEndpoint(),'https://example.test/v1/chat/completions?a=3');
    t.cfg.aiBaseUrl='http://example.test/v1';assert.throws(t.homeworkAiEndpoint,/HTTPS/);
    t.cfg.aiBaseUrl='http://localhost:4001';assert.equal(t.homeworkAiEndpoint(),'http://localhost:4001/chat/completions');
});
for(const method of ['GET','PUT','POST']){
    test('暂时故障只重试读取 '+method,async()=>{
        const {t,state,timers}=fixture({fetch:(url,init,i)=>({status:i===1?503:200,text:async()=>'{}'})});
        const r=await t.homeworkFetch('test',{method},5000,1);
        assert.equal(state.calls,method==='GET'?2:1);assert.equal(r.res.status,method==='GET'?200:503);assert.equal(timers.size,0);
    });
}
test('停止取消正在等待的请求',async()=>{
    const {t,timers}=fixture({fetch:(url,init)=>new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(Error('abort'))))});
    t.beginTask();const pending=t.homeworkFetch('test',{method:'GET'});t.stopTask();await assert.rejects(pending,/STOPPED/);assert.equal(timers.size,0);
});
test('超时处理覆盖响应正文',async()=>{
    const {t,timers}=fixture({fetch:(url,init)=>({text:()=>new Promise((_,reject)=>init.signal.addEventListener('abort',()=>reject(Error('abort'))))})});
    const pending=t.homeworkFetch('test',{method:'POST'});
    await new Promise(resolve=>setImmediate(resolve));for(const cb of [...timers.values()])cb();
    await assert.rejects(pending,/超时/);assert.equal(timers.size,0);
});
test('错误 HTML 不当作旧版保存成功',async()=>{
    const {t}=fixture({fetch:()=>({ok:true,status:200,text:async()=>'<html>login</html>'})});
    await assert.rejects(t.realLegacy('PUT','draft',{}),/响应格式异常/);
});


test('核对不一致时阻止交卷',async()=>{
    const {run,state}=fixture({auto:true,notSaved:true});assert.equal((await run()).reason,'draft-mismatch');assert.equal(state.sent,0);
});
test('核对草稿时检测其他页面添加或修改的答案',()=>{
    const {t}=fixture();
    const example={examResultId:42,userAnswerList:[{paperQuestionId:'2',answer:'a'}]};
    assert(t.sameHomeworkDraft(example,42,[{paperQuestionId:2,answer:'a'}]));
    assert(!t.sameHomeworkDraft(example,43,[{paperQuestionId:2,answer:'a'}]));
    assert(!t.sameHomeworkDraft(example,42,[{paperQuestionId:2,answer:'b'}]));
    assert(!t.sameHomeworkDraft(example,42,[]));
});
test('存量记录结构不符不写入',async()=>{
    const {run,state}=fixture({previous:{other:123}});await assert.rejects(run(),/作答记录格式/);assert.deepEqual(state.saved,[]);
});
test('非重复题目也不可出现冲突作答',async()=>{
    const {run,state}=fixture({previous:[{paperQuestionId:1,answer:'0'},{paperQuestionId:1,answer:'1'}]});
    await assert.rejects(run(),/题号异常/);assert.deepEqual(state.saved,[]);
});
for(const legacy of [false,true]){
    for(const autostop of [false,true]){
        test('题型禁用 '+[legacy,autostop],async()=>{
            const {run,t,state}=fixture({legacy,auto:true,allow:true});t.cfg.autodo=[];t.cfg.autostop=autostop;
            const r=await run();assert.equal(r.reason,autostop?'disabled':'manual-submit');
            assert.deepEqual(state.solved,[]);assert.equal(state.sent,0);
        });
    }
    test('规则推测要核对 '+legacy,async()=>{
        const {run,state}=fixture({legacy,auto:true,source:'fallback'});const r=await run();
        assert.equal(r.reason,'incomplete');assert.equal(state.sent,0);assert.equal(r.incomplete.length,1);
    });
}
test('组合题内不覆盖被禁用题型',()=>{
    const {t}=fixture(); t.cfg.autodo=['auto_danxuan'];
    assert(t.homeworkTypeEnabled(16,{exerciseList:[{type:1}]}));assert(!t.homeworkTypeEnabled(16,{exerciseList:[{type:1},{type:2}]}));
});
test('两种平台交卷函数都要求显式授权',async()=>{
    const {t,state}=fixture();await assert.rejects(t.ksSubmitExam(34,{}),/已关闭/);
    await assert.rejects(t.submitLegacyHomework(34),/已关闭/);assert.equal(state.sent,0);
});
test('默认不启用规则补答和 AI',()=>{
    const {t}=fixture();assert(!t.cfg.aiEnabled);assert(!t.cfg.hwBestEffort);assert(!t.cfg.hwAutoSubmit);
});
test('选择列表不接收对象或越界值',()=>{
    const {t}=fixture();
    for(const value of [[{}],[0],[2],[-1],['1.1'],[true]])assert.equal(t.homeworkSelections(value,[{id:'a'}],'id').length,0);
});
test('AI 修改目标地址自动清除旧密钥',()=>{
    const {t,controls}=fixture();t.cfg.aiApiKey='not-real';controls.set_ai_base={value:'https://ai.example.test'};controls.set_ai_key={value:''};
    t.syncHomeworkAiSettings();assert.equal(t.cfg.aiApiKey,'');
    controls.set_ai_key.value='new';t.syncHomeworkAiSettings();assert.equal(t.cfg.aiApiKey,'new');assert.equal(controls.set_ai_key.value,'');
});
test('未勾选重做时即使旧版部分填写也不覆盖',async()=>{
    const {run,state}=fixture({legacy:true,legacyExisting:{object:{type:3,answer:{a:{content:'done'},b:{content:''}}}}});
    const r=await run();assert.equal(r.incomplete.length,1);assert.deepEqual(state.saved,[]);
});

test('解析平台长整数不丢末位',()=>{
    const {t}=fixture();const raw='{"id":9000000000000000123,"count":4}';
    const record=t.parseHomeworkJson(raw);
    assert.equal(record.id,'9000000000000000123');assert.equal(record.count,4);
    assert.equal(t.parseHomeworkJson('<html>'),null);
});
test('拒绝自动提交无作答的空卷',async()=>{
    const {t,run,state}=fixture({auto:true,allow:true});
    t.cfg.autodo=[];await run();assert.equal(state.sent,0);
});
test('AI 给出乱序或错误类型的内容时不保存',()=>{
    const {t}=fixture();assert.equal(t.ksMapAiObject({type:'essay_translate'},{kind:'text_answer'},{text:{}}),null);
    assert.equal(t.ksMapAiObject({type:'judge_basic'},{kind:'true_false'},{choice:true}),null);
});
test('退出后无待执行的续答',()=>{
    const {t,storage,timers}=fixture();t.setKsExamResume('auto','ks/34');t.maybeResumeKsExam();t.stopTask();
    assert.equal(timers.size,0);assert.equal(storage.size,0);
});


function listeningPaper() {
    const single = n => ({id:n,type:'judge_basic',stem:'Text'});
    const questions = Array.from({length:17},(_,i)=>single(i+1));
    questions.push({id:101,type:'combined_basic',children:Array.from({length:5},(_,i)=>({
        id:18+i, type:'choice_single', stem:'', instruction:'Question '+(i+1),
        extension:[{idx:'a'},{idx:'b'},{idx:'c'},{idx:'d'}]
    }))},single(23),single(24));
    return questions;
}
test('Unit 2 第 18 至 22 题无文字题干，不调用单题详情，不猜测听力答案',async()=>{
    const {run,state}=fixture({qs:listeningPaper(),detailError:'您已完成最后一题，可以交卷！'});
    const r=await run();
    assert.equal(state.details,0);assert.equal(state.sent,0);
    assert.equal(state.saved.at(-1),24);
    assert.equal(r.incomplete.length,5);
    assert(!state.saved.includes(18));
});
test('保留已有答案在前，空题干不再触发补取',async()=>{
    const {run,state}=fixture({qs:[{id:18,type:'choice_single',extension:[{idx:'a'}]}],previous:[{paperQuestionId:18,answer:'a'}],detailError:'您已完成最后一题，可以交卷！'});
    await run();assert.equal(state.details,0);assert.equal(state.sent,0);assert.equal(state.saved.length,0);
});
test('详情遇到末题提示，保留不可读题号，继续核对剩余题目，阻止自动提交',async()=>{
    const {run,state}=fixture({qs:[{id:18},{id:19},{id:20,type:'judge_basic',stem:'Text'}],detailError:'您已完成最后一题，可以交卷！',auto:true,allow:true});
    const r=await run();
    assert.equal(state.details,1);assert.equal(state.sent,0);assert.deepEqual(state.saved,[20]);
    assert.equal(r.incomplete.map(x=>x.number).join(','),'1,2');
});
test('非末题异常继续暂停，不能吞掉登录失效',async()=>{
    const {run,state}=fixture({qs:[{id:10}],detailError:'登录已失效',auto:true,allow:true});
    await assert.rejects(run(),/登录已失效/);assert.equal(state.sent,0);
});
test('缺题型且返回题号不匹配时中止',async()=>{
    const {run,state}=fixture({qs:[{id:10}],detailQuestion:{id:11,type:'judge_basic',stem:'x'},auto:true});
    await assert.rejects(run(),/题号不符/);assert.equal(state.sent,0);
});
test('单独题目缺少内容时仍可读取平台详情',async()=>{
    const {run,state}=fixture({qs:[{id:10}],detailQuestion:{id:10,type:'judge_basic',stem:'x'}});
    await run();assert.equal(state.details,1);assert.deepEqual(state.saved,[10]);
});
test('组合题不调用独立题目接口，未能识别的子题列为待核对',async()=>{
    const {run,state}=fixture({qs:[{id:100,children:[{id:3},{id:4,type:'judge_basic',stem:'abc'}]}]});
    const r=await run();assert.equal(state.details,0);assert.deepEqual(state.saved,[4]);assert.equal(r.incomplete.length,1);
});


// 同一份 24 题草稿。只统计求解器调用和草稿写入，不接触实际平台。
for (const legacy of [false,true]) {
    for (const mode of ['single','auto']) for (const redo of [false,true]) {
        test('18/24 已作答 '+[legacy,mode,redo],async()=>{
            const ids=Array.from({length:24},(_,i)=>i+1);
            const answered=ids.slice(0,18);
            const {t,run,state}=fixture({
                legacy,mode,redo,courseRedo:!redo,
                qs:ids.map(id=>({id,type:'judge_basic',stem:'Example'})),
                previous:answered.map(id=>({paperQuestionId:id,answer:'0'})),
                legacyList:ids.map(id=>({itemType:1,id})),
                legacyRecords:Object.fromEntries(answered.map(id=>[id,{object:{type:1,answer:'b'}}]))
            });
            assert(t.beginTask());
            const r=await run();
            assert.deepEqual(state.solved,redo?ids:ids.slice(18));
            assert.deepEqual(state.saved,redo?ids:ids.slice(18));
            assert.match(r.summary,redo?/重新处理 18 题/:/保留 18 题/);
            assert.equal(state.sent,0);
            assert.equal(t.cfg.redo,!redo);
            t.finishTask();
        });
    }
    for(const kind of ['partial','empty','fallback','same','invalid']){
        test('重做不覆盖已有答案 '+[legacy,kind],async()=>{
            const {state,run}=fixture({legacy,redo:true,partial:kind==='partial',empty:kind==='empty',invalid:kind==='invalid',
                source:kind==='fallback'?'fallback':'ai',
                legacyExisting:{object:{type:1,answer:kind==='same'?'a':'b'}},
                previous:[{paperQuestionId:1,answer:kind==='same'?'1':'0'}]});
            const r=await run();
            assert.deepEqual(state.solved,[1]);
            assert.deepEqual(state.saved,[]);
            assert.equal(state.sent,0);
            assert.match(r.summary,/重新处理 1 题/);
            assert.match(r.summary,/保留 1 题/);
        });
    }
}
test('旧版课程偏好不覆盖作业重做开关',async()=>{
    const {t,run,state}=fixture({courseRedo:true,previous:[{paperQuestionId:1,answer:'0'}]});
    assert.equal(t.cfg.hwRedo,false);await run();assert.deepEqual(state.solved,[]);
    t.updateUserConfig({hwRedo:'true'});assert.equal(t.cfg.hwRedo,false);
});
test('只跳过实际有答案的题号，允许交错作答记录',async()=>{
    const {state,run}=fixture({qs:[1,2,3,4].map(id=>({id,type:'judge_basic',stem:'text'})),
        previous:[{paperQuestionId:2,answer:0},{paperQuestionId:3,answer:' '},{paperQuestionId:4,answer:'1'}]});
    await run();assert.deepEqual(state.solved,[1,3]);
});
for(const redo of [true,false])test('列表跳转沿用当次作业重做开关 '+redo,async()=>{
    const {t,controls,state,timers}=fixture({redo});
    t.setKsExamResume('single','ks/34'); t.cfg.hwRedo=!redo;
    t.maybeResumeKsExam();
    for(const cb of [...timers.values()])await cb();
    assert.equal(state.resumed,1);
    assert.equal(t.cfg.hwRedo,redo);assert.equal(controls.set_hw_redo.checked,redo);
});
test('续答倒计时中关闭开关不会被历史设置重开',async()=>{
    const {t,controls,timers}=fixture({redo:true});
    t.setKsExamResume('single','ks/34');t.maybeResumeKsExam();
    controls.set_hw_redo.dataset.touched='1';controls.set_hw_redo.checked=false;t.cfg.hwRedo=false;
    for(const cb of [...timers.values()])await cb();
    assert.equal(t.cfg.hwRedo,false);
});

(async()=>{
    let failed=0;
    for(const [name,fn] of testCases){
        try{await fn()}catch(e){failed++;console.error(name,e.stack);if(failed>4)break}
    }
    if(failed)process.exitCode=1;
    else console.log(testCases.length+' offline tests passed');
})()
