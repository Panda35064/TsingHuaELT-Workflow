// 同一时间只运行一个任务。停止取消当前任务，关闭面板还会取消后台读取。
const panelLifetime = new AbortController();
let taskController = null;

export function openTaskScope() {
    checkNotStopped(panelLifetime.signal);
    taskController = new AbortController();
}

export function cancelTaskScope() {
    taskController?.abort();
}

export function releaseTaskScope() {
    const stopped = taskController?.signal.aborted;
    cancelTaskScope();
    taskController = null;
    return stopped;
}

export function closePanelScope() {
    panelClosed = true;
    cancelTaskScope();
    panelLifetime.abort();
}

export let panelClosed = false;

export function currentSignal() {
    return taskController?.signal || panelLifetime.signal;
}

export function checkNotStopped(signal = currentSignal()) {
    if (panelClosed || signal.aborted) throw new Error('STOPPED');
}

export function cancellable(operation, signal = currentSignal()) {
    return new Promise((resolve, reject) => {
        let cancel;
        let settled = false;
        const finish = (fn, value) => {
            if (settled) return;
            settled = true;
            signal.removeEventListener('abort', stop);
            fn(value);
        };
        const stop = () => {
            if (settled) return;
            finish(reject, new Error('STOPPED'));
            try { cancel?.(); } catch {}
        };
        if (panelClosed || signal.aborted) return stop();
        signal.addEventListener('abort', stop, { once: true });
        try {
            cancel = operation(v => finish(resolve, v), e => finish(reject, e));
        } catch (err) { finish(reject, err); }
    });
}

export function sleep(ms, signal = currentSignal()) {
    return cancellable(resolve => {
        const timer = setTimeout(resolve, ms);
        return () => clearTimeout(timer);
    }, signal);
}

export async function scopedFetch(url, init = {}) {
    const signal = currentSignal();
    checkNotStopped(signal);
    try {
        const response = await fetch(url, { ...init, signal });
        checkNotStopped(signal);
        return response;
    } catch (err) {
        checkNotStopped(signal);
        throw err;
    }
}

export function scopedGmRead(options, signal = currentSignal()) {
    return cancellable((resolve, reject) => {
        const request = GM_xmlhttpRequest({
            ...options,
            onload: resolve,
            onerror: () => reject(new Error('网络错误')),
            ontimeout: () => reject(new Error('请求超时')),
            onabort: () => reject(new Error('STOPPED'))
        });
        return () => request?.abort?.();
    }, signal);
}

export function fetchBinaryWithFallback(url) {
    return scopedFetch(url)
        .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.arrayBuffer();
        })
        .catch(() => {
            checkNotStopped();
            if (typeof GM_xmlhttpRequest !== 'function') {
                throw new Error(`无法下载音频: ${url}`);
            }
            return scopedGmRead({ method: 'GET', url, responseType: 'arraybuffer' }).then(e => {
                if (e.status === 200 && e.response) return e.response;
                throw new Error('音频读取失败');
            });
        });
}
