'use strict';
// Isolated checks. All transport callbacks are mocks, including the media download.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {JSDOM}=require('jsdom');
const src=fs.readFileSync(process.argv[2]||path.join(__dirname,'..','TsinghuaELT-0.7.9.user.js'),'utf8');
const code=new vm.Script(src.slice(0,src.lastIndexOf('// 启动入口'))+
    'Object.assign(api,{homeworkAiRoute,homeworkProviderHint,mediaForHomework,requestHomeworkAiCompletion,solveKsQuestion,updateUserConfig,services:HW_AI_SERVICES,cfg:user_config});'+
    'decodeTo16kPcm=mockDecode;})();');
function fixture(t,base='https://api.deepseek.com',op={}){
    const {window:w}=new JSDOM('<div></div>',{url:'https://ks.izhixue.cn/exam/do/321'});
    t.after(()=>w.close());
    const api={},calls=[],counts=[];
    class Reader {
        async readAsDataURL(blob){
            this.result='data:'+blob.type+';base64,'+Buffer.from(await blob.arrayBuffer()).toString('base64');
            this.onload();
        }
    }
    function send(o){
        const url=new URL(o.url);
        const data=typeof o.data==='string'?JSON.parse(o.data):o.data;
        calls.push({...o,data});
        if(o.method==='GET'){
            queueMicrotask(()=>o.onload({status:200,response:new Blob([new Uint8Array(1)],{type:url.pathname.endsWith('.jpg')?'image/jpeg':'audio/mpeg'})}));
            return {abort(){}};
        }
        const msg = o.data instanceof FormData || data?.input_audio ? {text:'recognized'} :
            url.hostname==='generativelanguage.googleapis.com'?{candidates:[{content:{parts:[{text:'hidden thoughts',thought:true},{text:'recognized'}]}}]}:
            url.hostname==='api.anthropic.com'?{content:[{type:'thinking',thinking:'hidden'},{type:'text',text:'recognized'}]}:
            {choices:[{message:{content:'recognized'}}]};
        queueMicrotask(()=>o.onload({status:op.status||200,responseText:JSON.stringify(msg)}));
        return {abort(){}};
    }
    code.runInNewContext({api,window:w,document:w.document,location:w.location,DOMParser:w.DOMParser,URL,Blob,AbortController,FormData,FileReader:Reader,
        GM_xmlhttpRequest:send,fetch:()=>{throw Error('no network')},setTimeout,clearTimeout,
        console:{log(){},error(){},warn(){}},mockDecode:async()=>new ArrayBuffer((op.seconds||1)*32000)});
    const cfg=api.cfg;
    Object.assign(cfg,{aiEnabled:true,aiApiKey:'dummy-not-real',aiBaseUrl:base,aiModel:op.model||'main-model',hwCloud:false});
    const img='data:image/png;base64,AQID';
    const chat=()=>api.requestHomeworkAiCompletion([{role:'system',content:'system'},{role:'user',content:[{type:'text',text:'example'},{type:'image_url',image_url:{url:img}}]}],
        {model:cfg.aiModel,apiKey:cfg.aiApiKey,baseUrl:cfg.aiBaseUrl});
    const clip=w.document.createElement('video');
    clip.src='https://vodbj.wqketang.com/lesson.mp4?auth_key=secret-token';
    const opts={sources:{clips:new Map(),record:s=>counts.push(s)}};
    const listen=()=>api.mediaForHomework({images:[],clips:[clip]},{images:false,clips:true},opts);
    return {api,chat,listen,calls,clip,counts,cfg,w};
}
const cases=[
    ['api.deepseek.com','deepseek','/v1','/tools/asr',null],
    ['api.openai.com','openai','/v1','/audio/transcriptions','gpt-transcribe'],
    ['dashscope.aliyuncs.com','qwen','/compatible-mode/v1','/chat/completions','qwen3-asr-flash'],
    ['demo.cn-beijing.maas.aliyuncs.com','qwen','/compatible-mode/v1','/chat/completions','qwen3-asr-flash'],
    ['ark.cn-beijing.volces.com','doubao','/api/v3','/chat/completions','main-model'],
    ['api.moonshot.cn','kimi','/v1'],
    ['open.bigmodel.cn','glm','/api/paas/v4','/audio/transcriptions','glm-asr-2512'],
    ['api.z.ai','glm','/api/paas/v4','/audio/transcriptions','glm-asr-2512'],
    ['api.minimax.cn','minimax','/v1','/speech_to_text','asr-1.0'],
    ['api.minimax.io','minimax','/v1','/speech_to_text','asr-1.0'],
    ['api.x.ai','grok','/v1','/stt','grok-voice-transcribe-2.0'],
    ['api.grok.com','grok','/v1','/stt','grok-voice-transcribe-2.0'],
    ['api.anthropic.com','claude','/v1'],
    ['generativelanguage.googleapis.com','gemini','/v1beta','/models/main-model:generateContent'],
    ['api.groq.com','groq','/openai/v1','/audio/transcriptions','whisper-large-v3-turbo'],
    ['api.siliconflow.cn','silicon','/v1','/audio/transcriptions','FunAudioLLM/SenseVoiceSmall'],
    ['api.mistral.ai','mistral','/v1','/audio/transcriptions','voxtral-mini-latest'],
    ['openrouter.ai','openrouter','/api/v1','/audio/transcriptions','openai/whisper-1'],
    ['qianfan.baidubce.com','qianfan','/v2'],
    ['api.hunyuan.cloud.tencent.com','hunyuan','/v1'],
    ['tokenhub.tencentmaas.com','hunyuan','/v1'],
    ['api-inference.modelscope.cn','modelscope','/v1']
];
for(const [host,id,base,stt,model] of cases)test('routing, prompt, media, auth for '+host,async t=>{
    const f=fixture(t,'https://'+host);
    const route=f.api.homeworkAiRoute();
    assert.equal(route.id,id);
    const path=id==='claude'?'/messages':id==='gemini'?'/models/main-model:generateContent':'/chat/completions';
    for(const suffix of ['',base,base+'/',base+path]){
        const r=f.api.homeworkAiRoute('https://'+host+suffix);
        assert.equal(r.endpoint,'https://'+host+base+path);
    }
    assert.equal(await f.chat(),'recognized');
    const c=f.calls[0];
    assert.equal(c.url,route.endpoint);
    if(id==='gemini'){
        assert.equal(c.headers['x-goog-api-key'],f.cfg.aiApiKey);
        assert(!c.headers.Authorization);
        assert.equal(c.data.systemInstruction.parts[0].text,'system');
        assert.equal(c.data.contents[0].parts[1].inlineData.mimeType,'image/png');
    }else if(id==='claude'){
        assert.equal(c.headers['x-api-key'],f.cfg.aiApiKey);
        assert(!c.headers.Authorization);
        assert.equal(c.data.model,f.cfg.aiModel);
        assert.equal(c.data.system,'system');
        assert.equal(c.data.messages[0].content[1].source.data,'AQID');
    }else{
        assert.equal(c.headers.Authorization,'Bearer '+f.cfg.aiApiKey);
        assert.equal(c.data.model,'main-model');
        assert.equal(c.data.messages[1].content[1].image_url.url,'data:image/png;base64,AQID');
    }
    if(stt){
        assert.equal((await f.listen()).transcriptions[0],'recognized');
        f.clip.src='https://vodbj.wqketang.com/lesson.mp4?auth_key=refreshed';
        await f.listen();
        assert.equal(f.calls.length,3);
        assert.equal(f.calls[1].method,'GET');
        assert(!f.calls[1].headers?.Authorization);
        const speech=f.calls[2];
        assert.equal(speech.url,'https://'+host+base+stt);
        assert.deepEqual(f.counts,['videoAsr']);
        if(id==='gemini'){
            const a=speech.data.contents[0].parts[1].inlineData;
            assert.equal(a.mimeType,'audio/wav');assert(a.data.startsWith('UklG'));
        }else if(id==='openrouter'){
            assert.equal(speech.headers['Content-Type'],'application/json');
            assert.equal(speech.data.model,model);
            assert.equal(speech.data.input_audio.format,'wav');
            assert(speech.data.input_audio.data.startsWith('UklG'));
        }else if(id==='qwen'||id==='doubao'){
            assert.equal(speech.data.model,model);
            const block=speech.data.messages[0].content.find(i=>i.type==='input_audio');
            if(id==='qwen')assert(block.input_audio.data.startsWith('data:audio/wav;base64,UklG'));
            else {assert.equal(block.input_audio.format,'wav');assert(block.input_audio.data.startsWith('UklG'));}
        }else{
            assert.equal(speech.data.get('model'),model);
            assert.equal(speech.data.get('file').type,'audio/wav');
            assert.equal([...speech.data.keys()].at(-1),'file');
        }
    }else{
        await assert.rejects(f.listen(),/未适配语音转写/);
        assert.equal(f.calls.length,1);
    }
    for(const req of f.calls.filter(r=>r.method==='POST')){
        assert.equal(req.anonymous,true);assert.equal(req.redirect,'error');
        assert.equal(new URL(req.url).hostname,host);
        assert(!req.url.includes(f.cfg.aiApiKey));
        assert(!JSON.stringify(req.data).includes('secret-token'));
    }
});
test('all provider presets have explicit @connect permissions and valid endpoints',t=>{
    const {api}=fixture(t);
    const hosts=new Set(src.split('// ==/UserScript==')[0].split('\n').filter(l=>l.includes('@connect')).map(l=>l.trim().split(/\s+/).at(-1)));
    for(const service of api.services)for(const host of service.hosts){
        assert(hosts.has(host),host);
        assert.equal(api.homeworkAiRoute('https://'+host+service.base).id,service.id);
    }
});
test('GLM segments remain below 30 seconds',async t=>{
    const f=fixture(t,'https://open.bigmodel.cn',{seconds:71});
    await f.listen();
    const files=f.calls.filter(c=>c.method==='POST').map(c=>c.data.get('file'));
    assert(files.every(x=>x.size<30*32000+44));assert.equal(files.reduce((n,v)=>n+v.size-44,0),71*32000);
});
test('do not infer a speech provider from a model, path or suffix',async t=>{
    const f=fixture(t,'https://proxy.example.test/v1',{model:'deepseek-flash'});
    for(const address of ['https://api.deepseek.com.example.org','https://proxy.example.org/api.openai.com','https://api.openai.com:2454/v1','https://api.deepseek.com/proxy','https://dashscope.aliyuncs.com.example/compatible-mode/v1']){
        f.cfg.aiBaseUrl=address;
        assert.equal(f.api.homeworkAiRoute().id,'custom');await assert.rejects(f.listen(),/未适配语音/);
    }
    assert.equal(f.calls.length,0);
});
test('legacy config keeps primary model and drops hidden overrides',t=>{
    const f=fixture(t);
    f.api.updateUserConfig({aiEnabled:true,aiModel:'foo',hwSpeechModel:'old',hwVisionModel:'old',hwMedia:false,hwAutoSubmit:false});
    assert.equal(f.cfg.aiModel,'foo');assert.equal(f.cfg.aiEnabled,true);assert.equal(f.cfg.hwAutoSubmit,false);
    for(const k of ['hwMedia','hwSpeechModel','hwVisionModel'])assert(!Object.hasOwn(f.cfg,k));
});
test('AI off prevents any media transmission',async t=>{
    const f=fixture(t);f.cfg.aiEnabled=false;
    await assert.rejects(f.listen(),/未开启/);assert.equal(f.calls.length,0);
});
test('known text-only model does not receive an image',async t=>{
    const f=fixture(t,'https://api.deepseek.com/v1',{model:'deepseek-v4-pro'});
    await assert.rejects(f.api.mediaForHomework({images:[{}],clips:[]},{images:true},{}),/不支持图片/);
    assert.equal(f.calls.length,0);
});
test('voice service errors do not pass incomplete evidence to the answer model',async t=>{
    const f=fixture(t,'https://api.openai.com/v1',{status:403});
    await assert.rejects(f.listen(),/HTTP 403/);assert.equal(f.calls.length,2);
    assert.deepEqual(f.counts,[]);
});
test('generic service preserves custom path and avoids sending audio or falling back to text',async t=>{
    const f=fixture(t,'https://model.test/gateway/v1');
    assert.equal(f.api.homeworkAiRoute().endpoint,'https://model.test/gateway/v1/chat/completions');
    const q={type:'choice_single',stem:'Question 1',extension:[{idx:'x',val:'X'},{idx:'y',val:'Y'}]};
    const out=await f.api.solveKsQuestion(q,{media:{images:[],clips:[f.clip]},need:{required:true,clips:true}});
    assert(out.manual);assert.equal(out.answer,null);assert.match(out.reason,/未适配语音/);assert.equal(f.calls.length,0);
});
