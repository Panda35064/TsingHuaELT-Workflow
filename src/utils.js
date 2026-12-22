export function input_in(e, txt) {
    if (!e) return;
    if (e.type === 'textarea' || e.tagName === 'INPUT' || e.tagName === 'TEXTAREA') {
        e.value = txt;
    } else {
        e.innerText = txt;
    }

    ['input', 'keyup', 'change'].forEach((type) => {
        try {
            e.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }));
        } catch {
            const ev = document.createEvent('HTMLEvents');
            ev.initEvent(type, true, true);
            e.dispatchEvent(ev);
        }
    });
}

export function mouseEvent(div, type, pos) {
    if (!div) return;
    const mousedown = document.createEvent('MouseEvents');
    let x = 0;
    let y = 0;
    if (pos === undefined) {
        const rect = div.getBoundingClientRect();
        x = (rect.x * 2 + rect.width) / 2;
        y = (rect.y * 2 + rect.height) / 2;
    } else {
        x = pos.x;
        y = pos.y;
    }
    const win = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    mousedown.initMouseEvent(type, true, true, win, 0, x, y, x, y, false, false, false, false, 0, null);
    div.dispatchEvent(mousedown);
}

export async function dragTo(from, to) {
    const dragBlock = document.querySelector('.lib-drag-block');
    await sleep(200);
    mouseEvent(from, 'mousedown');
    await sleep(100);
    mouseEvent(to, 'mousemove');
    await sleep(10);
    mouseEvent(to, 'mousemove');
    mouseEvent(to, 'mouseup');
    await sleep(400);
    if (dragBlock) {
        document.documentElement.scrollTop = dragBlock.offsetTop;
        const offset = to.offsetTop + to.clientHeight - dragBlock.offsetTop;
        dragBlock.scrollTop = offset;
    }
    await sleep(200);
}

export function stripHtml(html) {
    if (!html) return '';
    try {
        const doc = new DOMParser().parseFromString(String(html), 'text/html');
        return (doc.body.textContent || '').replace(/\u00a0/g, ' ').replace(/\u200b/g, '').trim();
    } catch {
        return String(html).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
    }
}

export function safeJsonParse(val, fallback = null) {
    if (val == null || val === '') return fallback;
    if (typeof val !== 'string') return val;
    try {
        return JSON.parse(val);
    } catch {
        return fallback;
    }
}

export function extendConsole(consoleObj, isDebug) {
    'use strict';
    if (!consoleObj) return;

    function typeColor(type) {
        switch (type || '') {
            case 'primary': return '#2d8cf0';
            case 'success': return '#19be6b';
            case 'warning': return '#ff9900';
            case 'error': return '#ed4014';
            case 'text': return '#000000';
            default: return '#515a6e';
        }
    }

    consoleObj.capsule = function (title, info, type = 'primary', ...args) {
        consoleObj.log(
            `%c ${title} %c ${info} %c`,
            'background:#35495E; padding: 1px; border-radius: 3px 0 0 3px; color: #fff;',
            `background:${typeColor(type)}; padding: 1px; border-radius: 0 3px 3px 0; color: #fff;`,
            'background:transparent',
            ...args
        );
    };
    consoleObj.colorful = function (value, style, ...args) {
        consoleObj.log(`%c ${value || ''}`, `${style || ''}`, ...args);
    };
    consoleObj.default = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('default')};`, ...args);
    };
    consoleObj.primary = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('primary')};`, ...args);
    };
    consoleObj.success = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('success')};`, ...args);
    };
    consoleObj.warning = function (value, ...args) {
        consoleObj.colorful(value, `color: ${typeColor('warning')};`, ...args);
    };

    if (!isDebug) {
        for (const key in consoleObj) {
            if (typeof consoleObj[key] === 'function') consoleObj[key] = function () {};
        }
    }
}

const vocabulary = [
    'fantastic', 'error', 'whatsoever', 'arouse', 'magnificent', 'remarkable', 'schoolwork', 'ease',
    'devil', 'factor', 'outstanding', 'infinite', 'infinitely', 'accomplish', 'accomplished',
    'mission', 'investigate', 'mysterious', 'analysis', 'peak', 'excellence', 'credit',
    'responsibility', 'amount', 'entertain', 'alternative', 'irregular', 'grant', 'cease',
    'concentration', 'adapt', 'weird', 'profit', 'alter', 'performance', 'echo', 'hallway',
    'await', 'database', 'available', 'indecision', 'ban', 'predict', 'breakthrough', 'fate',
    'host', 'pose', 'instance', 'expert', 'surgery', 'naval', 'aircraft', 'target', 'spoonful',
    'navigation', 'numerous', 'fluent', 'mechanic', 'advertise', 'advertising', 'waken', 'enormous',
    'enormously', 'oversleep', 'survey', 'best-selling', 'filmmaker', 'prosperous', 'involve'
];
const phrases = [
    'Yes, I agree with this point of view.',
    'This is very helpful and interesting.',
    'Yes, it is.',
    'No, it is not.'
];

const RANDOM_VOCABULARY_SET = new Set(vocabulary);
const RANDOM_PHRASE_SET = new Set(phrases);

const getRanWord = () => vocabulary[Math.floor(Math.random() * vocabulary.length)];
const getRanPhrase = () => phrases[Math.floor(Math.random() * phrases.length)];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// 兼容旧版 Angular 页面提交/重试按钮
const click_btn = async () => {
    const retryBtns = Array.from(document.querySelectorAll('button.wy-btn.ng-star-inserted'));
    const retry = retryBtns.find((b) => (b.textContent || '').includes('Retry'));
    if (retry) {
        console.log('[Yun] Legacy Retry');
        retry.click();
        return;
    }
    console.log('[Yun] Legacy Submit');
    document.querySelectorAll('button.wy-btn.mg-l.ng-star-inserted').forEach((e) => {
        if ((e.innerText || '').includes('Submit')) e.click();
    });
    const smBtn = document.getElementById('SM_TXT_1');
    if (smBtn) smBtn.click();
    await sleep(2000);
};

export { RANDOM_VOCABULARY_SET, RANDOM_PHRASE_SET, getRanWord, getRanPhrase, sleep, click_btn };
