// 下方时间你可以根据你的网络情况酌情调整（旧版 Angular 兼容模式使用）
const submitDelayBase = 3600;       // Submit 之后的等待时间（平台有约 3 秒防重复提交锁）
const pageNextDelayBase = 3500;     // 换页 之后的等待时间
const inputDelayBase = 500;         // 输入 之后的等待时间

// 随机 Submit 之后的等待时间（保证 >= 3300ms 避开平台 3 秒重复提交校验）
function submitDelay(MAX = submitDelayBase + 800, MIN = submitDelayBase - 300) {
    return Math.floor(Math.random() * (MAX - MIN) + MIN);
}

// 随机 换页 之后的等待时间
function pageNextDelay(MAX = pageNextDelayBase + 1000, MIN = pageNextDelayBase - 500) {
    return Math.floor(Math.random() * (MAX - MIN) + MIN);
}

// 随机 输入 之后的等待时间
function inputDelay(MAX = inputDelayBase + 100, MIN = inputDelayBase - 100) {
    return Math.floor(Math.random() * (MAX - MIN) + MIN);
}

// 两档答题模式（默认 bank 题库优先，未命中自动回退试错）
const ANSWER_MODES = {
    bank: {
        id: 'bank',
        label: '题库模式',
        desc: '查云端/本地题库1次满分，未命中自动试错'
    },
    trial: {
        id: 'trial',
        label: '试错模式',
        desc: '按课程显答次数自动试错拿标准答案'
    }
};

// 三档答题节奏配置（默认 balanced 甜品均衡档）
const SPEED_PROFILES = {
    fast: {
        id: 'fast',
        label: '极速',
        desc: '单页爆发快，连刷间歇冷却',
        minGapMs: 4200,
        jitterMs: 600,
        windowMs: 63000,
        maxPerWindow: 8,
        defaultDelay: 5000
    },
    balanced: {
        id: 'balanced',
        label: '均衡',
        desc: '匀速防限频，默认推荐',
        minGapMs: 6800,
        jitterMs: 1700,
        windowMs: 65000,
        maxPerWindow: 8,
        defaultDelay: 8000
    },
    steady: {
        id: 'steady',
        label: '稳健',
        desc: '慢速近真人，适合多开挂机',
        minGapMs: 9200,
        jitterMs: 2800,
        windowMs: 65000,
        maxPerWindow: 6,
        defaultDelay: 15000
    }
};

const allauto = [
    'auto_tiankong',   // 填空（基础/对话/选词/M选N）
    'auto_luyin',      // 录音/口语（跟读/单词/口语简答）
    'auto_lytk',       // 图片填空/写作/翻译/问答
    'auto_roleplay',   // 角色扮演
    'auto_danxuan',    // 单选
    'auto_duoxuan',    // 多选
    'auto_panduan',    // 判断（基础/高级）
    'auto_dropchoose', // 下拉选择（图片/段落）
    'auto_drag',       // 拖拽匹配（一对一/一对多/拖拽填空）
    'auto_gaicuo',     // 改错
    'auto_video'       // 音视频/学习页
];

const DEFAULT_CONFIG = {
    autodo: [...allauto],
    autotryerr: true,
    autostop: false,
    autorecord: true,
    redo: false,
    answerMode: 'bank',
    speedMode: 'balanced',
    delay: SPEED_PROFILES.balanced.defaultDelay,
    loop: 0 // 0 表示自动按课程 errorNumShow 试错
};

const user_config = {
    ...DEFAULT_CONFIG,
    autodo: [...allauto]
};

function getSpeedProfile(mode = user_config.speedMode) {
    return SPEED_PROFILES[mode] || SPEED_PROFILES.balanced;
}

function updateUserConfig(saved) {
    if (!saved || typeof saved !== 'object') return user_config;
    Object.assign(user_config, DEFAULT_CONFIG, saved);
    if (!Array.isArray(user_config.autodo)) {
        user_config.autodo = [...allauto];
    } else {
        // 自动补全新版本新增题型勾选项（若用户是旧版 v0.4.x 升级而来，默认勾选新增类型）
        const newlyAdded = ['auto_panduan', 'auto_gaicuo'];
        if (!saved._v5Migrated) {
            for (const id of newlyAdded) {
                if (!user_config.autodo.includes(id)) user_config.autodo.push(id);
            }
            // 旧版默认 loop=1 在新版 errorNumShow=3 课程下会自动按课程配置自适应
            if (Number(saved.loop) === 1) {
                user_config.loop = 0;
            }
            user_config._v5Migrated = true;
        }
    }
    if (!ANSWER_MODES[user_config.answerMode]) {
        user_config.answerMode = DEFAULT_CONFIG.answerMode;
    }
    if (!SPEED_PROFILES[user_config.speedMode]) {
        user_config.speedMode = DEFAULT_CONFIG.speedMode;
    }
    // 从无 speedMode 的旧版升级且仍为旧默认 5000ms 时，平滑切到均衡档默认 8000ms
    if (!saved.speedMode && Number(saved.delay) === 5000) {
        user_config.delay = SPEED_PROFILES.balanced.defaultDelay;
    }
    user_config.delay = Math.max(1000, Number(user_config.delay) || DEFAULT_CONFIG.delay);
    user_config.loop = Math.max(0, Number(user_config.loop) || 0);
    return user_config;
}

export {
    submitDelay,
    pageNextDelay,
    inputDelay,
    ANSWER_MODES,
    SPEED_PROFILES,
    getSpeedProfile,
    allauto,
    DEFAULT_CONFIG,
    user_config,
    updateUserConfig
};
