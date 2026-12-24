// 只用内存题库、模拟课堂页面和本地模拟接口。无真实授权或提交请求。
'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const src=fs.readFileSync(process.argv[2] || path.join(__dirname,'..','TsinghuaELT-0.7.9.user.js'),'utf8');
const code=new vm.Script(src.slice(0,src.lastIndexOf('// 启动入口')) +
'Object.assign(api,{createHwSources,computeQuestionHash,hwStrictAnswer,solveKsQuestion,solveLegacyExercise,runKsExamDo,collectHomeworkMedia,taskMediaNeeded,homeworkPageInfo,mediaURL,importLocalBankJson,cfg:user_config,readHwMedia,hwBookId,ksAnswerComplete,setMocks(){decodeTo16kPcm=async()=>new ArrayBuffer(64);ksRequest=mock.ksRequest;ksGetPaperDetail=mock.paper;ksUpdateDoRecords=mock.save;sleep=async()=>{};}});})();');
const cases=[];
const test=(title,check)=>cases.push([title,check]);
const choice=(n=7,stem='What do you like?')=>({id:n,type:'choice_single',stem,extension:[{idx:'x',val:'x'}, {idx:'y',val:'y'}]});
function make(opts={}) {
    const {window:w}=new JSDOM('<div class="content-left"></div><div id="yun_hw_sources"></div><details id="yun_hw_review"></details>',{url:'https://ks.izhixue.cn/exam/do/34'});
    const db=new Map(),events=[],saved=[],api={};
    const bookId='12345',local='bank_local_'+bookId,remote='bank_remote_'+bookId;
    const mock={
        paper:async()=>({examResultId:'42',examPaperBase:{paperPartList:[{paperQuestionList:opts.qs||[choice()]}]},userAnswerList:opts.old||[]}),
        save:async(id,result,items)=>saved.push(...items),
        ksRequest:async(method,url)=>{
            if(method==='GET'&&url.endsWith('/cheat/setting'))return {data:{}};
            throw Error('unexpected platform request '+method);
        }
    };
    const request=o=>{
        const url=new URL(o.url);let response;
        const data=d=>({status:200,responseText:JSON.stringify(d)});
        if(['api.example.test','api.openai.com'].includes(url.hostname)){
            assert.equal(o.headers.Authorization,'Bearer dummy');
            if(url.pathname.endsWith('/audio/transcriptions')){
                const file=o.data.get('file');events.push(['speech',file.name,o.data.get('model')]);
                response=opts.failSpeech?{status:404}:data({text:'The answer is y.'});
            }else{
                const body=JSON.parse(o.data);events.push(['ai',body]);
                const reply=opts.reply || {choice:2};
                response=data({choices:[{message:{content:JSON.stringify(reply)}}]});
            }
        }else if(url.hostname==='vodbj.wqketang.com'){
            events.push(['clip',url.pathname]);
            assert(!o.headers?.Authorization);
            const mime=url.pathname.endsWith('.mp4')?'video/mp4':url.pathname.endsWith('.jpg')?'image/jpeg':'audio/mpeg';
            response={status:200,response:mime.startsWith('image')?new w.Blob([url.pathname],{type:mime}):new Blob([url.pathname],{type:mime})};
        }else if(url.pathname.endsWith('index.json')){
            events.push(['index']);response=data({books:opts.index||{[bookId]:{bookTitle:'class'}}});
        }else if(url.pathname.endsWith('/banks/'+bookId+'.json')){
            events.push(['bank']);response=opts.remoteFail?{status:503}:data({bookId,questions:opts.bank||{}});
        }else throw Error('unexpected external request '+url.hostname);
        queueMicrotask(()=>o.onload(response));
        return {abort(){}};
    };
    vm.runInNewContext('void 0',{});
    code.runInNewContext({api,window:w,document:w.document,location:w.location,DOMParser:w.DOMParser,TypeError,
        GM:{getValue:async(k,d)=>db.has(k)?db.get(k):d,setValue:async(k,v)=>db.set(k,v)},GM_xmlhttpRequest:request,
        mock,console:{log(){},warn(){},error(){}},AbortController,URL,Blob,FormData,FileReader:w.FileReader,
        setTimeout,clearTimeout,fetch:()=>{throw Error('network forbidden')}});
    api.setMocks();
    Object.assign(api.cfg,{hwBookId:bookId,aiApiKey:'dummy',aiBaseUrl:'https://api.example.test/v1',aiModel:'text-model',
        aiEnabled:true,hwCloud:true,
        hwAutoSubmit:false, ...opts.config});
    const run=()=>api.runKsExamDo();
    const localSet=(questions,removed=[])=>db.set(local,{bookId,questions,removedQuestionIds:removed});
    const setCache=(questions,time=Date.now())=>db.set(remote,{fetchedAt:time,data:{bookId,questions}});
    const media=(i,html)=>{const div=w.document.createElement('div');div.className='exercise-item';
        div.innerHTML='<div class="stem-top">'+i+'.</div>'+html;w.document.querySelector('.content-left').appendChild(div);return div};
    return {w,run,media,api,db,events,saved,bookId,local,remote,localSet,setCache,types:()=>events.map(e=>e[0])};
}
const row=(answer='x',hash='')=>({type:'choice_single',answer,hash});
test('本地指纹优先于云端同题号与平台答案',async()=>{
    const q={...choice(),answer:'y'};const f=make({qs:[q],bank:{7:row('y')}});
    f.localSet({99:row('x',f.api.computeQuestionHash(q))});await f.run();
    assert.equal(f.saved[0].answer,'x');assert.deepEqual(f.events,[]);assert.match(f.w.document.querySelector('#yun_hw_sources').textContent,/本地 1/);
});
test('本地错误编号不命中，云端只拉一次，平台答案排第三',async()=>{
    const f=make({qs:[{...choice(),answer:'y'},choice(8)],bank:{7:row('x'),8:row('y')}});
    f.localSet({7:row('z')});await f.run();assert.deepEqual(f.types(),['bank']);assert.deepEqual(f.saved.map(x=>x.answer),['x','y']);
});
test('缓存命中不发起 AI 或下载',async()=>{const f=make();f.setCache({7:row()});await f.run();assert.deepEqual(f.types(),[]);assert.equal(f.saved[0].answer,'x')});
test('云端超时复用过期缓存',async()=>{const f=make({remoteFail:true});f.setCache({7:row()},1);await f.run();assert.equal(f.saved[0].answer,'x');assert(!f.types().includes('ai'))});
test('本地删除标记禁止从远端恢复',async()=>{const f=make({bank:{7:row()},qs:[{...choice(),answer:'y'}]});f.localSet({},['7']);await f.run();assert.deepEqual(f.types(),[]);assert.equal(f.saved[0].answer,'y')});
test('无题库答案，优先用平台',async()=>{const f=make({qs:[{...choice(),answer:'x'}]});await f.run();assert.deepEqual(f.types(),['bank']);assert.equal(f.saved[0].answer,'x')});
test('同号不同内容不覆盖，进入文字 AI',async()=>{const f=make();f.localSet({7:row('x','bad_hash')});await f.run();assert.deepEqual(f.types(),['bank','ai']);assert.equal(f.saved[0].answer,'y')});
test('指纹冲突不能任意选取答案',async()=>{const f=make({config:{hwCloud:false}});const hash=f.api.computeQuestionHash(choice());f.localSet({1:row('x',hash),2:row('y',hash)});await f.run();assert.deepEqual(f.types(),['ai'])});
test('导入题库后不手填 ID 也能按内容匹配',async()=>{
    const f=make({config:{hwBookId:''}});await f.api.importLocalBankJson(JSON.stringify({bookId:f.bookId,questions:{99:row('x',f.api.computeQuestionHash(choice()))}}));
    await f.run();assert.deepEqual(f.types(),[]);assert.equal(f.saved[0].answer,'x')
});
test('未指定教程时自动按目录中唯一教程的指纹查找',async()=>{
    const bank={};const f=make({config:{hwBookId:''},bank});bank[888]=row('x',f.api.computeQuestionHash(choice()));await f.run();
    assert.deepEqual(f.types(),['index','bank']);assert.equal(f.saved[0].answer,'x');
});
test('不确定哪本书时不扫描所有题库',async()=>{const f=make({config:{hwBookId:'',aiEnabled:false},index:{11:{},22:{}}});await f.run();assert.deepEqual(f.types(),['index']);assert.equal(f.saved.length,0)});
test('未开重做时保留已答，连云端都不查',async()=>{const f=make({old:[{paperQuestionId:7,answer:'x'}]});await f.run();assert.deepEqual(f.types(),[]);assert.equal(f.saved.length,0)});
test('听力题在媒体过滤前查本地题库',async()=>{
    const f=make({qs:[choice(18,'Question 1')],config:{aiEnabled:false}});f.localSet({18:row()});await f.run();
    assert.equal(f.saved[0].answer,'x');assert.deepEqual(f.types(),[]);
});
test('未知服务不上传听力或用选项乱猜',async()=>{
    const f=make({config:{hwCloud:false},qs:[choice(18,'Question 1')]});f.media(1,'<audio src="https://vodbj.wqketang.com/a.mp3"></audio>');
    const result=await f.run();assert.equal(result.incomplete.length,1);assert.deepEqual(f.types(),[]);assert.equal(f.saved.length,0);
});
test('文字 AI 无题库时按题请求并按选项编号保存',async()=>{
    const f=make({config:{hwCloud:false}});await f.run();assert.deepEqual(f.types(),['ai']);
    assert.equal(f.events[0][1].model,'text-model');assert.equal(f.saved[0].answer,'y');
});
test('AI 明确不确定时不写草稿、不触发交卷',async()=>{
    const f=make({config:{hwCloud:false,hwAutoSubmit:true,hwAllowPartialSubmit:true},reply:{choice:2,uncertain:true}});
    await f.run();assert.deepEqual(f.types(),['ai']);assert.equal(f.saved.length,0);
});
test('缺少必要材料不覆盖已有答案',async()=>{
    const f=make({old:[{paperQuestionId:7,answer:'x'}],config:{hwCloud:false,hwRedo:true},reply:{missing:true}});
    const out=await f.run();assert.equal(f.saved.length,0);assert.equal(out.incomplete.length,1);
});
test('无效编号只重试一次，规则开关不会写入猜测',async()=>{
    const f=make({config:{hwCloud:false,hwBestEffort:true},reply:{choice:99}});await f.run();assert.deepEqual(f.types(),['ai','ai']);assert.equal(f.saved.length,0)
});
for(const ext of ['mp3','mp4'])test(ext+' 同一段课程材料转写一次，原始签名不发往 AI',async()=>{
    const f=make({config:{hwCloud:false,aiBaseUrl:'https://api.openai.com/v1'},qs:[choice(1,'Question 1'),choice(2,'Question 2')]});
    const tag=ext==='mp3'?'audio':'video';
    for(const i of [1,2])f.media(i,'<'+tag+' src="https://vodbj.wqketang.com/demo.'+ext+'?auth_key=private"></'+tag+'>');
    await f.run();assert.deepEqual(f.types(),['clip','speech','ai','ai']);assert.equal(f.saved.length,2);
    assert.equal(f.events[1][2],'gpt-transcribe');assert.match(JSON.stringify(f.events[2]),/The answer is y/);
    assert(!JSON.stringify(f.events).includes('private'));
});
test('父级听力供所有子题复用，不串用兄弟题音频',async()=>{
    const f=make();const zone=f.w.document.querySelector('.content-left');
    zone.innerHTML='<div class="exercise-content"><audio src="shared"></audio><div class="exercise-item"><audio src="one"></audio></div><div class="exercise-item"><audio src="two"></audio></div></div>';
    const media=f.api.collectHomeworkMedia(zone.querySelector('.exercise-item'));
    assert.deepEqual(Array.from(media.clips,x=>x.getAttribute('src')),['shared','one']);
});
test('转写服务不支持时不猜、不覆盖',async()=>{
    const f=make({failSpeech:true,config:{hwCloud:false,aiBaseUrl:'https://api.openai.com/v1'},qs:[choice(18,'Question 1')]});f.media(1,'<audio src="https://vodbj.wqketang.com/a.mp3"></audio>');
    const r=await f.run();assert.deepEqual(f.types(),['clip','speech']);assert.equal(f.saved.length,0);assert.match(r.incomplete[0].reason,/404/);
});
test('跨域未知素材和空题图地址不下载',async()=>{
    const f=make({config:{hwCloud:false}});f.media(1,'<img src="https://bad.test/file.png">');
    await f.run();assert.deepEqual(f.types(),[]);assert.equal(f.saved.length,0);
});
test('图片识别依页面顺序，使用主模型并核对配对编号',async()=>{
    const f=make({config:{hwCloud:false},qs:[{id:1,type:'matching_imagedropdown',stem:'Match the pictures',extension:{
        topic:[{idx:'p1'},{idx:'p2'}],option:[{idx:'a',text:'Breakfast'},{idx:'b',text:'Dinner'}]}}],reply:{choices:[2,1]}});
    f.media(1,'<img src="https://vodbj.wqketang.com/one.jpg"><img src="https://vodbj.wqketang.com/two.jpg">');
    await f.run();assert.deepEqual(f.types(),['clip','clip','ai']);assert.equal(f.events[2][1].model,'text-model');
    const content=f.events[2][1].messages[1].content;
    assert.deepEqual(content.filter(x=>x.type==='image_url').map(x=>Buffer.from(x.image_url.url.split(',')[1],'base64').toString()),['/one.jpg','/two.jpg']);
    assert.deepEqual(JSON.parse(f.saved[0].answer).map(x=>x.answer),['b','a']);
});
test('作业题库拒绝选项错位或填空缺项',()=>{
    const f=make();assert.equal(f.api.hwStrictAnswer(choice(),'z'),null);
    assert.equal(f.api.hwStrictAnswer({type:'fill_image',extension:[{idx:'a'},{idx:'b'}]},[{idx:'a',answer:'part'}]),null);
});
test('旧平台本地和云端匹配优先于已有参考答案',async()=>{
    const f=make({bank:{3:row('x')}});f.localSet({1:row('x')});const sources=f.api.createHwSources();
    for(const id of [1,3]){
        const r=await f.api.solveLegacyExercise({id,type:1,choices:[{id:'x',text:'one'},{id:'y',text:'two'}],answer:'y'},{sources});
        assert.equal(r.source,id===1?'local':'remote');assert.equal(r.record.answer,'x');
    }
    assert.deepEqual(f.types(),['bank']);
});

test('旧版组合题在没有 AI 时仍逐个查本地题库',async()=>{
    const f=make({config:{aiEnabled:false}});
    f.localSet({1:row('y'),2:row('x')});const sources=f.api.createHwSources();
    const r=await f.api.solveLegacyExercise({type:16,exerciseList:[1,2].map(id=>({id,type:1,choices:[{id:'x',text:'one'},{id:'y',text:'two'}],answer:'x'}))},{sources});
    assert(r.complete);assert.equal(r.record.answer['1'].answer,'y');
    assert.equal(r.record.answer['2'].answer,'x');assert.equal(f.events.length,0);
});
test('题卡数量异常停止，不上传课程素材',async()=>{
    const f=make();f.w.document.body.insertAdjacentHTML('beforeend','<div class="answer-card"><div class="progress-section">0/24</div></div>');
    const result=await f.run();assert.equal(result.reason,'page-mismatch');assert.equal(f.events.length,0);assert.equal(f.saved.length,0);
});
test('图片数量错位转人工，不向视觉接口发请求',async()=>{
    const f=make({config:{hwCloud:false},qs:[{id:1,type:'matching_imagedropdown',stem:'label pictures',extension:{
      topic:[{idx:'first'},{idx:'next'}],option:[{idx:'a',text:'A'},{idx:'b',text:'B'}]}}]});
    f.media(1,'<img src="https://vodbj.wqketang.com/a.jpg">');
    assert.equal((await f.run()).incomplete.length,1);assert.equal(f.saved.length,0);assert.equal(f.events.length,0);
});
test('新作答里不把上道题的材料误当成当前题',async()=>{
    const f=make({config:{hwCloud:false},qs:[choice(18,'Question 1'),choice(20,'Second regular question')]});
    f.media(1,'<audio src="https://vodbj.wqketang.com/a.mp3"></audio>');f.media(2,'<p>text</p>');
    const out=await f.run();assert.equal(out.incomplete.length,1);assert.deepEqual(f.types(),['ai']);assert.equal(f.saved[0].paperQuestionId,20);
});
test('主观题材料中的网页链接和签名不随请求发送',async()=>{
    const f=make({config:{hwCloud:false},qs:[choice(1,'Please choose https://abc.example/clip.mp3?auth_key=private')]});
    await f.run();assert(!JSON.stringify(f.events).includes('private'));
});
(async()=>{
    let failed=0;
    for(const [title,fn] of cases){try{await fn()}catch(e){failed++;console.error(title,e.stack)}}
    if(failed)process.exitCode=1;
    else console.log(cases.length+' source / media tests passed');
})();
