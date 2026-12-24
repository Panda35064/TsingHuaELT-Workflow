// 使用模拟油猴与接口，不连接作业平台或真实 AI 服务。
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const fs = require('node:fs');
const path = require('node:path');
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'TsinghuaELT-0.7.9.user.js'), 'utf8');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const ok = JSON.stringify({choices:[{message:{content:'OK'}}]});

async function fixture(options = {}) {
    const dom = new JSDOM('<!doctype html><main>private-assignment-marker</main>', {
        url: 'https://ks.izhixue.cn/exam/do/1234567', runScripts: 'outside-only'
    });
    const w = dom.window;
    const byId = id => w.document.getElementById(id);
    const config = {aiEnabled:true,aiBaseUrl:'https://api.test/v1',aiModel:'mock-model',aiApiKey:'saved-test-key',
        hwCloud:false, hwAutoSubmit:false, ...options.config};
    const calls = [], writes = [];
    w.GM = {getValue:async(k,fallback)=>k==='config'?{...config}:fallback, setValue:async(...args)=>writes.push(args),addStyle(){}};
    if (!options.fetch) w.GM_xmlhttpRequest = req => {calls.push(req);return {abort(){}}};
    w.fetch = async (url, init) => {
        if (!options.fetch) throw Error('Unexpected fetch');
        calls.push({url, ...init});
        return {status:200, text:async()=>ok};
    };
    function field(id, value) {
        byId(id).value = value;
        byId(id).dispatchEvent(new w.Event('input', {bubbles:true}));
    }
    async function untilReady() {
        for (let i=0;i<70;i++) {
            if (!byId('yun_hw_ai_test')?.disabled && byId('yun_hw_ai_test')) return;
            await wait(5);
        }
        assert.fail('AI test button remained disabled');
    }
    w.eval(src);
    await untilReady();
    return {close:()=>w.close(), byId, field, calls, writes, untilReady,
        click:()=>byId('yun_hw_ai_test').click(), result:()=>byId('yun_hw_ai_test_result').textContent};
}

test('one small request uses the saved credential and never reads the assignment or saves settings', async t => {
    const f = await fixture();
    t.after(f.close);
    assert.equal(f.byId('set_ai_key').value,'');
    f.field('set_ai_model','edited-model');
    f.click();
    assert.equal(f.byId('yun_hw_ai_test').disabled,true);
    assert.equal(f.byId('yun_doone').disabled,true);
    f.click();
    assert.equal(f.calls.length,1);
    const req = f.calls[0];
    assert.equal(req.url,'https://api.test/v1/chat/completions');
    assert.equal(req.headers.Authorization,'Bearer saved-test-key');
    assert.equal(req.timeout,15000);
    assert.equal(req.redirect,'error');
    assert.equal(req.anonymous,true);
    assert(!req.data.includes('private-assignment-marker'));
    assert.deepEqual(JSON.parse(req.data), {model:'edited-model',messages:[{role:'user',content:'Reply with only OK.'}],
        temperature:0.2,stream:false,max_tokens:256});
    req.onload({status:200,responseText:ok});
    await f.untilReady();
    assert.match(f.result(),/^文字模型连通 · \d+ 毫秒$/);
    assert.deepEqual(f.writes,[]);
    assert.equal(f.byId('set_hw_auto_submit').checked,false);
    f.field('set_ai_model','new-model');
    assert.equal(f.result(),'');
});

test('switching providers never carries the saved key over to the new address', async t => {
    const f = await fixture();
    t.after(f.close);
    f.field('set_ai_base','https://another.test/v1/');
    f.click();
    await f.untilReady();
    assert.match(f.result(),/未填写 AI API Key/);
    assert.equal(f.calls.length,0);
    f.field('set_ai_key','one-time-test-key');
    f.click();
    assert.equal(f.calls[0].url,'https://another.test/v1/chat/completions');
    assert.equal(f.calls[0].headers.Authorization,'Bearer one-time-test-key');
    f.calls[0].onload({status:200,responseText:ok});
    await f.untilReady();
    assert.equal(f.byId('set_ai_key').value,'one-time-test-key');
    assert.deepEqual(f.writes,[]);
});

test('a remote HTTP URL is rejected before any credential is sent', async t => {
    const f = await fixture();
    t.after(f.close);
    f.field('set_ai_base','http://api.test/v1');
    f.field('set_ai_key','typed-test-key');
    f.click();
    await f.untilReady();
    assert.match(f.result(),/使用 HTTPS 或本机地址/);
    assert.equal(f.calls.length,0);
});

for (const [description, respond, expectation] of [
    ['permission rejection',r=>r.onerror({error:'Request was blocked by the user, saved-test-key'}),/阻止了请求/],
    ['generic network failure',r=>r.onerror({}),/网络请求失败.*接口域名/],
    ['timeout',r=>r.ontimeout(),/请求超时/],
    ['invalid key',r=>r.onload({status:401,responseText:'saved-test-key'}),/HTTP 401.*API Key/],
    ['missing model or route',r=>r.onload({status:404,responseText:'saved-test-key'}),/HTTP 404.*模型名称/],
    ['rate limit',r=>r.onload({status:429,responseText:'saved-test-key'}),/HTTP 429.*额度/],
    ['HTML instead of JSON',r=>r.onload({status:200,responseText:'<p>saved-test-key</p>'}),/未返回有效 JSON/],
    ['valid JSON with no generated text',r=>r.onload({status:200,responseText:'{"choices":[]}'}),/未返回文字/]
]) {
    test(description + ' is reported without exposing credentials or raw server text', async t => {
        const f = await fixture();
        t.after(f.close);
        f.click();
        respond(f.calls[0]);
        await f.untilReady();
        assert.match(f.result(),expectation);
        assert(!f.result().includes('saved-test-key'));
        assert.deepEqual(f.writes,[]);
    });
}

test('fetch fallback uses the same endpoint and keeps cookies and redirects disabled', async t => {
    const f = await fixture({fetch:true});
    t.after(f.close);
    f.click();
    await f.untilReady();
    assert.match(f.result(),/^文字模型连通/);
    assert.equal(f.calls[0].credentials,'omit');
    assert.equal(f.calls[0].redirect,'error');
    assert.equal(f.calls[0].url,'https://api.test/v1/chat/completions');
});

test('a typed key is cleared on provider change and provider hints update without sending requests',async t=>{
    const f=await fixture();
    t.after(f.close);
    f.field('set_ai_key','unsaved-test-key');
    f.field('set_ai_base','https://api.deepseek.com');
    assert.equal(f.byId('set_ai_key').value,'');
    assert.match(f.byId('yun_hw_provider').textContent,/DeepSeek ASR/);
    f.field('set_ai_base','https://api.anthropic.com/v1');
    assert.match(f.byId('yun_hw_provider').textContent,/未适配语音/);
    assert.equal(f.calls.length,0);
    f.click();await f.untilReady();
    assert.equal(f.calls.length,0);
    assert.match(f.result(),/API Key/);
});
test('an empty model does not silently send a request using a fallback',async t=>{
    const f=await fixture();
    t.after(f.close);
    f.field('set_ai_model','   ');
    f.click();await f.untilReady();
    assert.equal(f.calls.length,0);
    assert.match(f.result(),/主模型/);
});
