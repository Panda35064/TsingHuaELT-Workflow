const path = require('path');
const webpack = require('webpack');
const WebpackUserscript = require('webpack-userscript');
const pkg = require('./package.json');
let dev = false;

module.exports = {
    mode: dev ? 'development' : 'production',
    entry: path.resolve(__dirname, 'src', 'wk_v2.js'),
    output: {
        path: path.resolve(__dirname, 'dist'),
        filename: 'main.js'
    },
    devServer: {
        contentBase: path.join(__dirname, 'dist'),
        https: true,
        disableHostCheck: true,
        port: 9000
    },
    optimization: {
        minimize: false
    },
    module: {
        rules: [
            {
                test: /\.txt/,
                type: 'asset/source',
            }
        ]
    },
    plugins: [
        new webpack.DefinePlugin({
            __SCRIPT_VERSION__: JSON.stringify(pkg.version)
        }),
        new WebpackUserscript({
            headers(data) {
                return {
                    name: '清华社英语在线 - 自动答题 (新版适配)',
                    namespace: 'https://github.com/Panda35064/TsingHuaELT-Workflow',
                    supportURL: 'https://github.com/Panda35064/TsingHuaELT-Workflow/issues',
                    updateURL: 'https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.meta.js',
                    downloadURL: 'https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/dist/main.user.js',
                    match: ['*://www.tsinghuaelt.com/*'],
                    include: ['*://www.tsinghuaelt.com/*'],
                    'run-at': 'document-start',
                    grant: [
                        'GM.addStyle',
                        'GM.setValue',
                        'GM.getValue',
                        'GM.deleteValue',
                        'GM_xmlhttpRequest',
                        'unsafeWindow'
                    ],
                    version: data.version,
                    description: '适配最新 Vue3 版清华社英语在线课程学习与全题型自动答题/免麦口语评测',
                    author: 'Panda君',
                    license: 'GPL3.0',
                    tag: ['清华社', '刷课工具', '自动答题', '学习辅助'],
                    icon: 'https://raw.githubusercontent.com/Panda35064/TsingHuaELT-Workflow/main/docs/logo.png',
                    connect: [
                        'zhjyapi.tsinghuaelt.com',
                        'vodbj.wqketang.com',
                        'eltfile.tsinghuaelt.com',
                        'cloud.chivox.com',
                        'open.izhixue.cn',
                        'v4.gh-proxy.org',
                        'cdn.jsdelivr.net',
                        'raw.githubusercontent.com',
                        '*'
                    ]
                };
            },
            proxyScript: {
                baseUrl: 'https://localhost:9000',
                filename: 'main.proxy.user.js',
                enable: () => dev
            }
        })
    ],
    resolve: {
        fallback: {
            fs: false,
            path: false,
            os: false,
            crypto: false,
            stream: false,
            http: false,
            tls: false,
            zlib: false,
            https: false,
            net: false,
            worker_threads: false
        },
        modules: [path.resolve(__dirname, 'src'), 'node_modules/'],
        descriptionFiles: ['package.json'],
        extensions: ['.js', '.ts']
    }
};
