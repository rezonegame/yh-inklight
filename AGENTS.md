# yh-inklight/ - yh-InkLight overlay annotation plugin for Obsidian reading
> L2 | 父级: /Users/epiphanyxiao/Documents/Playground/AGENTS.md

成员清单
.github/AGENTS.md: GitHub 自动化地图，描述 release workflow 的发布职责。
.gitignore: 发布仓库忽略规则，排除依赖、构建产物、本地 vault 数据。
LICENSE: MIT 开源许可证，满足 Obsidian 社区插件提交前置要求。
annotation-layout-mocks.html: 四种阅读注释布局的静态视觉 mock，用于决策便利贴显示策略。
docs/AGENTS.md: 文档资产地图，管理 README 使用的安装与使用流程图。
eslint.config.mjs: 官方 Obsidian 规则与商店提示级别，npm run verify 执行。
package.json: 插件工程依赖与脚本入口，定义构建、验证与开发命令。
manifest.json: Obsidian 插件清单，声明插件标识、版本与最低兼容版本。
versions.json: Obsidian 版本到插件版本的发布映射。
tsconfig.json: TypeScript 编译约束，收紧类型边界与构建目标。
esbuild.config.mjs: 使用 Node 内置模块列表，将 main.ts 编译为 Obsidian 可加载产物。
styles.css: 标注面板与阅读视图高亮样式。
main.ts: 插件主入口，装配 sidecar store、CM6 extension、Markdown 选区菜单、PDF 单次意图与草稿保护、只读诊断、手动定位、批注与资料库独立左侧入口、sidebar、settings 与改名即时排队、按来源定向刷新、Markdown 修改合并与修订校验等 vault 事件；卸载保留视图布局，单条撤销复查来源并使用兼容的 DocumentFragment。
README.md: 使用说明与非侵入式 sidecar 存储承诺。
README.zh-CN.md: 完整中文说明与历史版本记录，供英文社区目录 README 链接。
SUBMISSION_CHECKLIST.md: Obsidian Community 目录提交清单，核对发布材料、账号连接与自动审核。
scripts/AGENTS.md: 发布校验与安装脚本地图。
src/AGENTS.md: src 模块地图，描述 Markdown/PDF 注释通道与核心代码分层。

法则: overlay 优先·原文不动·服务单一·视图解耦

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
