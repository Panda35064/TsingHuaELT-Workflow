'use strict';
// Offline only. The ASR fixtures are empty buffers of the observed lengths, without any recorded media.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const s=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','TsinghuaELT-0.7.9.user.js'),'utf8');
const code=new vm.Script(s.slice(0,s.lastIndexOf('// 启动入口'))+
    'Object.assign(api,{usesDeepSeekAsr:base=>{try{return homeworkAiRoute(base).id==="deepseek"}catch{return false}},homeworkPcmSegments,homeworkWav,mediaForHomework,changeHomeworkDraft,cfg:user_config});'+
    'ksGetPaperDetail=mocks.read;ksUpdateDoRecords=mocks.write;ksSubmitExam=mocks.forbid;updateMetaDisplay=()=>{};'+
    'decodeTo16kPcm=mocks.decode;})();');
function setup(t,o={}){
    const {window:w}=new JSDOM('<div class="toolbar-left">demo</div><div id="yun_status"></div><div id="dom_status"></div>',{url:'https://ks.izhixue.cn/exam/do/7'});
    t.after(()=>w.close());
    const api={},db=new Map(), writes=[], posts=[],counts=[], prompts=[];
    w.confirm=msg=>{prompts.push(msg);return !o.cancel};
    const paper={examResultId:'22',examPaperBase:{paperPartList:[{paperQuestionList:[
        {id:1,type:'choice_single'},{id:2,type:'fill_base'},{id:3,type:'oral_follow_along'},{id:4,type:'essay_translate'}
    ]}]},userAnswerList:[
        {paperQuestionId:1,answer:'a'}, {paperQuestionId:2,answer:'[{"idx":"x","answer":"test"}]'},
        {paperQuestionId:3,answer:'oral',isChivox:1}, {paperQuestionId:4,answer:'{"answer":"text","annex":["attachment"]}'}
    ]};
    let reads=0,forbidden=0;
    const mocks={
        read:async()=>{reads++; if(o.conflict && reads===2)paper.userAnswerList[0].answer='new';return structuredClone(paper)},
        write:async(exam,result,list)=>{
            if(exam!=='7'||result!=='22')throw Error('bad route');
            writes.push(structuredClone(list));
            if(!o.ignore)for(const row of list)paper.userAnswerList.find(x=>x.paperQuestionId===row.paperQuestionId).answer=row.answer;
        },
        forbid:()=>{forbidden++;throw Error('never submit')},
        decode:async()=>new ArrayBuffer(Math.round(o.seconds*16000)*2)
    };
    const req=opts=>{
        if(opts.method==='GET'){
            queueMicrotask(()=>opts.onload({status:200,response:new Blob([new Uint8Array(4)],{type:o.video?'video/mp4':'audio/mpeg'})}));
        }else{
            const i=posts.push(opts);
            queueMicrotask(()=>opts.onload({status:o.failure===i?413:200,responseText:JSON.stringify({text:'pass '+i})}));
        }
        return {abort(){}};
    };
    code.runInNewContext({api,mocks,window:w,document:w.document,location:w.location,sessionStorage:w.sessionStorage,
        DOMParser:w.DOMParser,AbortController,URL,Blob,FormData,GM_xmlhttpRequest:req,
        GM:{getValue:async(k,def)=>db.get(k)??def,setValue:async(k,v)=>{if(!o.noStorage)db.set(k,structuredClone(v))}},
        console:{log(){},error(){},warn(){}},setTimeout,clearTimeout,fetch:mocks.forbid});
    Object.assign(api.cfg,{aiEnabled:true,aiApiKey:'dummy',aiBaseUrl:'https://api.deepseek.com',hwAutoSubmit:true});
    const node=w.document.createElement(o.video?'video':'audio');
    node.src='https://vodbj.wqketang.com/lesson.'+(o.video?'mp4':'mp3')+'?signed=fake';
    const options={sources:{clips:new Map(),record:type=>counts.push(type)}};
    const transcribe=()=>api.mediaForHomework({images:[],clips:[node]},{images:false,clips:true},options);
    t.after(()=>assert.equal(forbidden,0));
    return {api,db,writes,posts,counts,transcribe,paper,prompts,status:()=>w.document.body.textContent};
}
test('select ASR only for official DeepSeek routes',t=>{
    const {api}=setup(t);
    for(const route of ['', '/', '/v1','/v1/','/v1/chat/completions','/chat/completions'])assert(api.usesDeepSeekAsr('https://api.deepseek.com'+route));
    for(const url of ['https://api.deepseek.com.example.org','https://example.org/v1','https://api.deepseek.com/proxy','http://api.deepseek.com'])assert(!api.usesDeepSeekAsr(url));
});
for(const [seconds,video,total] of [[94.44,true,1],[141.141141,true,2],[70.112653,false,1],[120,false,2]]){
    test('multipart WAV and cached recognition, '+seconds+' seconds',async t=>{
        const f=setup(t,{seconds,video});
        const result=await f.transcribe();await f.transcribe();
        assert.equal(f.posts.length,total);
        assert.equal(result.transcriptions[0],total===2?'pass 1\npass 2':'pass 1');
        assert.deepEqual(f.counts,[video?'videoAsr':'audioAsr']);
        let bytes=0;
        for(const r of f.posts){
            assert.equal(r.url,'https://api.deepseek.com/v1/tools/asr');
            assert.equal(r.anonymous,true);assert.equal(r.redirect,'error');
            assert.deepEqual([...r.data.keys()],['file']);
            assert.equal(r.headers.Authorization,'Bearer dummy');
            const file=r.data.get('file');assert.equal(file.type,'audio/wav');
            const blob=Buffer.from(await file.arrayBuffer());
            assert.equal(blob.toString('ascii',0,4),'RIFF');
            assert.equal(blob.readUInt32LE(4),blob.length-8);
            assert.equal(blob.toString('ascii',8,16),'WAVEfmt ');
            assert.equal(blob.readUInt16LE(22),1);assert.equal(blob.readUInt32LE(24),16000);
            assert.equal(blob.readUInt16LE(34),16);assert.equal(blob.readUInt32LE(40),blob.length-44);
            assert(blob.length<=8*1024*1024);assert((blob.length-44)/32000<=120);
            bytes+=blob.length-44;
        }
        assert.equal(bytes,Math.round(seconds*16000)*2);
    });
}
test('ASR failures do not return partial results',async t=>{
    const f=setup(t,{seconds:141.141141,video:true,failure:2});
    await assert.rejects(f.transcribe(),/HTTP 413/);assert.equal(f.counts.length,0);assert.equal(f.writes.length,0);
});
test('backup before clear, preserve voice and attachments, restore blanks only',async t=>{
    const f=setup(t);await f.api.changeHomeworkDraft(false);
    assert.match(f.status(),/已清空 2 \/ 2/);
    assert.deepEqual(f.writes[0].map(x=>x.paperQuestionId),[1,2]);
    assert.equal(f.paper.userAnswerList[2].answer,'oral');assert.match(f.paper.userAnswerList[3].answer,/attachment/);
    assert.equal(f.db.size,1);const backup=JSON.stringify([...f.db]);assert.doesNotMatch(backup,/dummy|attachment|oral/);
    f.paper.userAnswerList[0].answer='edited';
    await f.api.changeHomeworkDraft(true);
    assert.match(f.status(),/已恢复 1 \/ 1/);
    assert.equal(f.paper.userAnswerList[0].answer,'edited');
    assert.equal(f.paper.userAnswerList[1].answer,'[{"idx":"x","answer":"test"}]');
});
for(const condition of ['noStorage','cancel','conflict']){
    test('no changes on '+condition,async t=>{
        const f=setup(t,{[condition]:true});await f.api.changeHomeworkDraft(false);
        assert.equal(f.writes.length,0);assert.equal(f.prompts.length,1);
    });
}
test('server ignoring empty answers is reported as 0 cleared',async t=>{
    const f=setup(t,{ignore:true});await f.api.changeHomeworkDraft(false);
    assert.equal(f.writes.length,1);assert.match(f.status(),/已清空 0 \/ 2/);
});
