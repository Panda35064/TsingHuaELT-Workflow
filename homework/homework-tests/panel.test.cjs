// 可选的面板测试，依赖 jsdom 26。只加载本地脚本，平台、油猴和网络均为模拟对象。
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');
const src = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'TsinghuaELT-0.7.9.user.js'), 'utf8');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function check(site, width=1184) {
    const errors=[];
    const vc=new VirtualConsole();
    vc.on('jsdomError', e=>errors.push(e));
    const dom = new JSDOM('<!doctype html><html><head></head><body><main>mock homework</main></body></html>',{
        runScripts:'outside-only',url:site,virtualConsole:vc
    });
    const {window:w}=dom;
    Object.defineProperty(w,'innerWidth',{value:width,configurable:true});
    const byId=id=>w.document.getElementById(id);
    let storage={hwCloud:false,redo:true,hwAllowPartialSubmit:true,aiApiKey:'test-fake-key'};
    let requests=0;
    try{
        w.GM={getValue:async(key,d)=>key==='config'?structuredClone(storage):d,setValue:async(k,v)=>{storage=structuredClone(v)},addStyle(css){const style=w.document.createElement('style');style.textContent=css;w.document.head.appendChild(style)}};
        const writes=[];
        const ks=site.includes('ks.');
        w.localStorage.setItem('examUserToken','offline-test');
        w.fetch=async(url,init)=>{
            requests++;
            const u=new URL(url,site);
            let data={};
            if(init.method!=='GET')writes.push([init.method,u.pathname]);
            if(ks){
                if(u.pathname.endsWith('/paper'))data={examResultId:'1234567890123456789',examPaperBase:{id:'22',paperPartList:[{paperPartDescriptionList:[{paperQuestionList:Array.from({length:24},(_,i)=>({id:String(123+i),stem:'Example '+i,type:'judge_basic',answer:'0'}))}]}]},userAnswerList:Array.from({length:23},(_,i)=>({paperQuestionId:String(124+i),answer:'0'}))};
                else if(u.pathname.endsWith('/submit/question')){
                    const payload=JSON.parse(init.body);
                    assert.equal(payload.resultItemList[0].answer,'0');
                }else if(!u.pathname.endsWith('/cheat/setting'))throw Error('Unexpected request');
            }else{
                if(u.pathname.endsWith('/basic_detail_student'))data={homeworkList:[{itemType:1,id:42}]};
                else if(u.pathname.endsWith('/exercise_detail'))data={hwItem:{object:{type:1,id:42,choices:[{id:'a',text:'one'}]}},doRecord:{object:{type:1,answer:'a'}}};
                else if(u.pathname.endsWith('/do_record_verify'))data={verifyResult:1};
                else throw Error('Unexpected request');
            }
            return {status:200,ok:true,text:async()=>JSON.stringify({code:200,data})};
        };
        w.GM_xmlhttpRequest=()=>{requests++;throw new Error('network disabled')};
        const main=w.document.querySelector('main');
        if(ks){
            main.innerHTML='<div class="preview-container"><div class="toolbar-left">Unit 2 作业</div></div><div class="content-left"></div><div class="answer-card"><div class="progress-section">0/24</div></div>';
            for(let i=1;i<=24;i++){
                const row=w.document.createElement('section');
                row.innerHTML='<div class="stem-top">'+i+'.</div>'+(i>=17 && i<=22?'<audio></audio>':i===23?'<video></video>':'');
                main.querySelector('.content-left').append(row);
                main.querySelector('.answer-card').insertAdjacentHTML('beforeend','<div class="question-number unanswered">'+i+'</div>');
            }
        }
        w.eval(src);
        await wait(45);
        assert.deepEqual(errors.map(e=>e.message),[]);
        assert.equal(byId('yun_panel_root').style.display,'block');
        assert.equal(byId('yun_mode_badge').textContent,'作业');
        const panel=byId('yun_panel_root');
        assert(panel.classList.contains('yun-hw'));
        assert.equal(panel.classList.contains('yun-collapsed'),width<=760);
        if(width<=760)byId('yun_toggle').click();
        assert.equal(panel.querySelectorAll('details[data-hw-group]').length,4);
        assert.equal(panel.querySelectorAll('details[data-hw-group][open]').length,0);
        for(const id of ['yun_bank_export','yun_bank_verify','yun_bank_import','yun_bank_refresh','set_loop','set_delay','set_tryerr','auto_video','yun_answer_mode_group','yun_speed_group','yun_reset']){
            const section=byId(id).closest('.yun-course-only');
            assert(section,id);assert.equal(w.getComputedStyle(section).display,'none',id);
        }
        const redo=byId('set_hw_redo');
        assert(!redo.closest('details'));assert.equal(redo.getAttribute('role'),'switch');
        assert.equal(redo.checked,false);assert.equal(redo.disabled,false);
        assert.match(byId('yun_redo_hint').textContent,/只做未答题/);
        assert.equal(byId('set_redo').checked,true);
        assert.equal(w.getComputedStyle(byId('set_redo').parentElement).display,'none');
        redo.click();
        assert.equal(redo.checked,true);
        assert.match(byId('yun_redo_hint').textContent,/替换/);
        assert.equal(byId('set_hw_auto_submit').checked,false);
        assert.equal(requests,0);
        byId('yun_save').click();await wait(5);
        assert.equal(storage.hwRedo,true);assert.equal(storage.redo,true);
        redo.click();byId('yun_save').click();await wait(5);
        assert.equal(storage.hwRedo,false);assert.equal(storage.redo,true);
        assert(byId('yun_start').hidden);
        assert.equal(byId('yun_hw_check').hidden,!ks);
        if(ks){
            byId('yun_hw_check').click();
            assert.match(byId('yun_hw_check_result').textContent,/识别 24 题/);
            assert.match(byId('yun_hw_check_result').textContent,/17、18、19、20、21、22、23/);
            assert.equal(requests,0);assert.equal(writes.length,0);
            assert.equal(byId('yun_meta').querySelector('strong').textContent,'Unit 2 作业');
        }
        assert.equal(byId('yun_hw_cloud').checked,false);
        for(const id of ['yun_hw_media','yun_hw_media_settings','yun_hw_speech','yun_hw_vision','yun_hw_ds_asr'])assert.equal(byId(id),null);
        assert(byId('yun_hw_ai_fields').hidden);
        byId('set_ai_enabled').click();assert(!byId('yun_hw_ai_fields').hidden);
        assert.deepEqual([...byId('yun_hw_ai_fields').querySelectorAll('input')].map(n=>n.id),['set_ai_base','set_ai_key','set_ai_model']);
        assert(byId('yun_hw_services').options.length>=20);
        assert.match(byId('yun_hw_provider').textContent,/DeepSeek ASR/);
        assert.match(byId('yun_hw_ai_note').textContent,/费用/);
        byId('set_ai_enabled').click();assert(byId('yun_hw_ai_fields').hidden);
        assert.equal(byId('set_hw_auto_submit').checked,false);
        assert.equal(byId('set_hw_partial').disabled,true);
        assert.equal(byId('set_ai_key').value,'');
        assert.equal(w.document.body.textContent.includes('test-fake-key'),false);
        byId('set_hw_auto_submit').click();
        assert.equal(byId('set_hw_partial').disabled,false);
        assert(!byId('yun_hw_warning').hidden);assert(!byId('yun_start').hidden);
        assert.equal(byId('yun_doone').textContent,'作答并交卷');
        byId('set_hw_partial').click();
        byId('set_hw_auto_submit').click();
        assert.equal(byId('set_hw_partial').checked,false);
        assert(byId('yun_hw_warning').hidden);
        assert.equal(byId('yun_doone').textContent,'作答并保存');
        byId('yun_save').click();await wait(5);
        assert.equal(storage.hwAutoSubmit,false);assert.equal(storage.hwAllowPartialSubmit,false);
        assert.equal(storage.aiApiKey,'test-fake-key');
        byId('set_ai_base').value='https://other.test';
        byId('yun_save').click();await wait(5);
        assert.equal(storage.aiApiKey,'');
        byId('set_ai_key').value='offline-only';
        byId('yun_save').click();await wait(5);
        assert.equal(byId('set_ai_key').value,'');assert.equal(storage.aiApiKey,'offline-only');
        byId('yun_hw_key_clear').click();
        byId('yun_save').click();await wait(5);
        assert.equal(storage.aiApiKey,'');
        assert.equal(requests,0);
        const goodSave=w.GM.setValue;
        w.GM.setValue=async()=>{throw Error('offline storage unavailable')};
        byId('yun_save').click();await wait(5);
        assert.match(byId('yun_status').textContent,/未能保存/);
        w.GM.setValue=goodSave;
        assert.equal(byId('yun_hw_coverage').hidden,!ks);
        if (ks) {
            byId('yun_hw_coverage').click();
            for(let i=0;i<30&&byId('yun_hw_coverage').disabled;i++)await wait(15);
            assert.equal(requests,1);
            assert.equal(writes.length,0);
            assert.match(byId('yun_status').textContent,/24 \/ 24/);
            assert.match(byId('yun_hw_sources').textContent,/平台 24/);
            assert.equal(byId('set_hw_auto_submit').checked,false);
        }

        byId('yun_doone').click();
        assert.equal(redo.disabled,true);
        for(let i=0;i<100&&byId('yun_doone').disabled;i++)await wait(15);
        assert.match(byId('yun_status').textContent,/未交卷/,byId('dom_status').textContent);
        assert.equal(requests,ks?4:3);
        assert.deepEqual(writes,ks?[['POST','/ks/exam/1234567890123456789/submit/question']]:[]);
        assert.equal(w.location.href,site);
        assert.equal(byId('yun_doone').disabled,false);
        assert.equal(redo.disabled,false);
        w.history.pushState({},'',site.includes('ks.')?'/exam/do/999/result':'/legacy/course-student/22/homework-detail-stu-done/8');
        await wait(220);
        assert.equal(byId('yun_panel_root').style.display,'none');
        assert.deepEqual(errors.map(e=>e.message),[]);
        if(!ks){
            w.history.pushState({},'', '/course_center/my_course/22/manage/2');
            await wait(220);
            assert(!panel.classList.contains('yun-hw'));
            assert.equal(panel.querySelectorAll('details[data-hw-group][open]').length,4);
            assert.notEqual(w.getComputedStyle(byId('yun_bank_export').closest('.yun-course-only')).display,'none');
            assert.equal(byId('yun_doone').textContent,'做当前页');
        }
        assert.deepEqual(errors.map(e=>e.message),[]);
        console.log('OK',site,width);
    }finally{w.close()}
}
(async()=>{
    await check('https://ks.izhixue.cn/exam/do/1234567890123456789');
    await check('https://ks.izhixue.cn/exam/do/1234567890123456789',639);
    await check('https://www.tsinghuaelt.com/legacy/course-student/22/homework-detail-stu/8');
    await check('https://www.tsinghuaelt.com/legacy/#/course-student/22/homework-detail-stu/8');
})().catch(e=>{console.error(e);process.exitCode=1});
