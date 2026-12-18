import {defineConfig} from 'vitepress'
// https://vitepress.dev/reference/site-config
export default defineConfig({
    title: "xAdmin",
    description: "可快速开发的全栈管理系统",
    appearance: 'dark',
    outDir: './dist',
    // ignoreDeadLinks:true,
    themeConfig: {

        search: {
            provider: 'local'
        },
        darkModeSwitchLabel: '主题',
        sidebarMenuLabel: '菜单',
        returnToTopLabel: '返回顶部',
        // https://vitepress.dev/reference/default-theme-config
        nav: [
            {text: '首页', link: '/'},
            {text: '指南', link: '/guide/'},
            {text: '演示平台', link: 'https://xadmin.dvcloud.xin/'},
            {text: '前端代码', link: 'https://github.com/nineaiyu/xadmin-client'},
            {text: '后端代码', link: 'https://github.com/nineaiyu/xadmin-server'},
            {text: '捐赠', link: '/donate'},
        ],


        sidebar: [
            {
                text: '快速开始',
                items: [
                    {
                        text: '简介',
                        link: '/guide/index'
                    },
                    {
                        text: '项目介绍',
                        link: '/guide/introduction'
                    },
                    {
                        text: '功能特性总览',
                        link: '/guide/features'
                    },
                    {
                        text: '快速体验（一键启动）',
                        link: '/guide/quick-start'
                    },

                ]
            },
            {
                text: '安装部署',
                items: [
                    {
                        text: '一键部署',
                        link: '/guide/demo'
                    },
                    {
                        text: '容器化部署',
                        link: '/guide/installation-docker'
                    },
                    {
                        text: '本地部署',
                        link: '/guide/installation-local'
                    }, {
                        text: 'NGINX部署',
                        link: '/guide/installation-nginx'
                    },{
                        text: 'MariaDB本地安装部署(可选)',
                        link: '/guide/installation-mariadb'
                    },
                    {
                        text: '版本升级与回滚（总览）',
                        link: '/guide/upgrade'
                    },
                    {
                        text: '升级 · 安装器（自动）',
                        link: '/guide/upgrade-installer'
                    },
                    {
                        text: '升级 · 手动（compose / 源码）',
                        link: '/guide/upgrade-manual'
                    },
                ]
            },
            {
                text: '开发指南',
                items: [
                    {
                        text: '服务端开发之容器',
                        link: '/devguidelines/server'
                    },
                    {
                        text: '客户端开发',
                        link: '/devguidelines/client'
                    },
                    {
                        text: '前端 UI 开发规范',
                        link: '/devguidelines/client-ui'
                    },
                    {
                        text: '服务端开发之Windows平台',
                        link: '/devguidelines/windows'
                    }
                ]
            },
            {
                text: '入门Demo示例',
                items: [
                    {
                        text: '后端操作',
                        link: '/example/new-app-api'
                    }, {
                        text: '前端操作',
                        link: '/example/new-app-client'
                    }, {
                        text: '添加菜单',
                        link: '/example/new-app-menu'
                    }, {
                        text: '添加权限',
                        link: '/example/new-app-data-permission'
                    }, {
                        text: '测试效果',
                        link: '/example/new-app-test'
                    },
                ]
            },
            {
                text: '进阶开发',
                items: [
                    {
                        text: '主题索引',
                        link: '/advanced/'
                    },
                    {
                        text: '权限体系（速览）',
                        link: '/advanced/permission'
                    }, {
                        text: '第三方存储',
                        link: '/advanced/storages'
                    },
                    {
                        text: '表单上传协议（FormData v1）',
                        link: '/advanced/form-data-upload'
                    },
                    {
                        text: '功能裁剪（模块化）',
                        link: '/advanced/module-trim'
                    },
                    {
                        text: '二开插件（不改宿主源码）',
                        link: '/advanced/plugin',
                        items: [
                            { text: '快速上手（15 分钟）', link: '/advanced/plugin/quickstart' },
                            { text: '开发规范与清单字段', link: '/advanced/plugin/development' },
                            { text: '信任、授权与隔离', link: '/advanced/plugin/security' },
                            { text: '打包分发与运维', link: '/advanced/plugin/distribution' },
                            { text: 'API / CLI / 错误码速查', link: '/advanced/plugin/api-reference' },
                            { text: '排障与边界（FAQ）', link: '/advanced/plugin/faq' }
                        ]
                    },
                    {
                        text: '二开任务处方索引',
                        link: '/advanced/recipes'
                    }
                ]
            },{
                text: '组件库',
                items: [
                    {
                        text: '组件库总览',
                        link: '/components/'
                    },
                    {
                        text: '组件最小可用示例（二开向）',
                        link: '/components/quick-start'
                    },
                    {
                        text: '页面容器与数据展示',
                        link: '/components/containers'
                    },
                    {
                        text: '表单、输入与弹层',
                        link: '/components/forms'
                    },
                    {
                        text: 'AI 与聊天域组件',
                        link: '/components/ai-chat'
                    }
                ]
            },{
                text: '常见问题',
                items: [
                    {
                        text: '常见问题',
                        link: '/problem/one'
                    },
                    {
                        text: '安装器 FAQ',
                        link: '/problem/installer'
                    }
                ]
            },
        ],

        socialLinks: [
            {icon: 'github', link: 'https://github.com/nineaiyu/xadmin-server'}
        ],
        footer:
            {
                message: 'MIT Licensed.',
                copyright:
                    'Copyright © 2023-present isummer <a class="miit-link" style="color: var(--vp-c-brand);" href="https://beian.miit.gov.cn" class="fake-link black-70 ph1">\n' +
                    '豫ICP备15004336号-3</a>'
            }
        ,

    },
    markdown: {
        lineNumbers: true,
        config: (md) => {
            // 图片统一挂 data-fancybox="gallery"（fancybox 灯箱分组）。
            // 原用 markdown-it-custom-attrs，其唯一传递依赖 lodash.pick@4.4.0
            // 全版本无补丁（pnpm audit 常驻 high，无升级路径）；此处内联等价实现
            // （仅包裹 image 渲染规则），即移除该依赖、清账 audit。
            const defaultImageRule = md.renderer.rules.image
            md.renderer.rules.image = (tokens, idx, options, env, self) => {
                tokens[idx].attrSet("data-fancybox", "gallery")
                return defaultImageRule
                    ? defaultImageRule(tokens, idx, options, env, self)
                    : self.renderToken(tokens, idx, options)
            }
        }
    },
    head: [
        ["link", {rel: "stylesheet", href: "/static/fancybox.css"}],
        ["link", {rel: "stylesheet", href: "/static/styles.css"}],
        ["script", {src: "/static/fancybox.umd.js"}],
    ]
})
