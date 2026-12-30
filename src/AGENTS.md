# src/
> L2 | 父级: /Users/epiphanyxiao/Documents/Playground/obsidian-annotation-plugin/AGENTS.md

成员清单
anchor/textAnchor.ts: 文本锚点生成与恢复，维护 offset、selectedText、prefix、suffix 与 isCode 的定位语义。
anchor/fuzzyMatch.ts: 精确候选与近似计算共享预算，严格模式拒绝低置信结果。
editor/highlightExtension.ts: CM6 按编辑增量映射装饰，来源或批注更新时重建。
editor/readingViewHighlight.ts: 单轮文本索引、视觉模糊预算、右到左绘制及观察器暂停的阅读投影，延迟回调读取最新批注。
editor/selectionToolbar.ts: 选中文本后的工具栏，桌面显示在选区附近，移动端固定在底部安全区，提供颜色、便签、复制和总览入口。
pdf/pdfSelection.ts: 原生 PDF 文字层与页面归属检查、值锚点和一次提交的来源校验。
pdf/pdfAnnotationLayer.ts: 选区意图生命周期、当前原生 PDF viewer 的局部观察、可见页矩形投影、坐标复用、自身变更隔离及过期渲染取消。
storage/types.ts: sidecar JSON、设置、锚点、高亮、笔记、标签字段、代码选区标记、索引的类型真相源。
storage/sidecarValidation.ts: 旧数据兼容、磁盘记录结构校验与坏文件隔离。
storage/annotationDeletion.ts: 依明确父子关系核对删除范围，拒绝重号、误连删与过期记录。
storage/annotationStore.ts: .obsidian-annotations 持久化后端，按修订提交锚点补丁、按来源核验一次删除，按来源校验文件 JSON 与全局 index；资料库只读取已有 sidecar，避免新书哈希。
storage/exportDestination.ts: 校验独立的批注导出文件夹设置，保留默认位置与 Vault 根目录选项。
storage/documentMerge.ts: storage 纯逻辑三方合并器，保护跨设备新增、删除、修改和阅读进度。
readingNotes/readingNoteBinding.ts: PDF/电子书阅读笔记的路径、初始模板、同名冲突处理与显式 sidecar 绑定。
readingNotes/readingNoteIdentity.ts: 阅读笔记来源 frontmatter 校验与源文件改名时的最小内容迁移。
readingNotes/readingNoteLifecycle.ts: 阅读笔记及源文件改名/删除的显式绑定迁移。
readingNotes/readingNoteProjection.ts: PDF/EPUB 批注分组、去重、稳定回链和受管区保护的纯逻辑投影。
readingNotes/readingNoteSync.ts: 标识正在同步的阅读笔记，避免空锚点重复刷新；300ms 防抖和按笔记路径串行的自动同步编排。
tags/tagDomain.ts: 统一语义标签的默认值、名称校验、旧字段映射与显示解析。
views/annotationPopover.ts: 窄屏与阅读模式弹层，点击高亮后展示 sidecar 中的高亮和便签内容。
views/sidebarView.ts: 来源保持与派生卡片缓存的批注总览；每页 40 条，删除菜单明示范围，标签入口常显，支持搜索/排序/导出和移动抽屉状态保持。
settings/settingsTab.ts: 插件设置页，管理默认颜色、统一标签、EPUB 阅读排版 profile、作者和迁移策略。
epub/EpubProgressManager.ts: 单书前台阅读计时，保留暂停前不足一秒的累计值。
epub/EpubReaderView.ts: 窄屏底部翻页及选区避让，EPUB FileView 生命周期、目录/搜索覆盖面板、进度、批注业务、尺寸变化恢复、电子墨水作用域与控制器装配；正常开书后异步缓存封面，SVG 高亮通过导出的 shadow parts 使用外部 CSS。
epub/EpubSearch.ts: EPUB 侧栏唯一搜索入口、结果标准化、过期查询保护与搜索监听清理。
epub/EpubSelectionController.ts: foliate iframe 选区监听、CFI/坐标转换和事件释放。
epub/EpubNavigationController.ts: 正文容器与 iframe 的方向键、分页滚轮和限幅连续滚动、章节边界接续、编辑控件保护及事件释放。
epub/EpubLayoutController.ts: foliate flow、间距、正文宽度、预设/本机字体、电子墨水黑白规则和阅读外观 CSS 应用。
epub/EpubReadingSettingsModal.ts: EPUB 书内预设字体、本机字体、字号、行距、宽度、对齐、流模式、主题和电子墨水设置。
epub/EpubDeviceProfileStore.ts: 按桌面/平板/手机隔离 EPUB 排版覆盖值，只写本机 localStorage。
epub/ReaderTools.ts: 目录层级、过滤、精确定位、章节回顾与会话返回栈。
epub/EpubPreviews.ts: 已加载文档的脚注（桌面 CSS 类定位）、插图预览和监听清理。
epub/EpubBookshelfView.ts: 保留旧视图 ID、使用原生标签页的阅读资料库侧栏，可见列表项读取缓存封面，独立详情按钮；展示电子书和 PDF 进度，提供内存检索与设备本地列表/封面网格切换；按来源更新进度摘要与关闭清理，按 40 本增量加载；条目使用自适应高度的可键盘操作容器。
epub/readingLibrary.ts: 统一资料库只读模型、进度状态计算、纯内存查询派生及视图模式归一化。
epub/BookCoverCache.ts: 按键读取且关闭后不重开的 IndexedDB 设备本地封面缓存；mtime 校验、数量/体积限制、删除清理与不可用回退。

法则: 类型单一真相·标签集中解析·业务不懂存储·渲染只做投影·UI 只做交互·总览优先于常驻叠层

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
