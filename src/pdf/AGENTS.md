# pdf/
> L2 | 父级: /Users/epiphanyxiao/Documents/Playground/obsidian-annotation-plugin/src/AGENTS.md

成员清单
pdfSelection.ts: 校验同一原生查看器的页面和文字层，生成带来源校验的单次操作锚点。
textLayerAnchor.ts: 所属文档内的文字层节点索引和字符偏移。
pdfAnnotationLayer.ts: PDF 进度会话、单次选区意图、按页索引与可见区投影，局部观察当前 viewer，复用页坐标并隔离自身绘制，取消过期异步回写。
pdfViewerAdapter.ts: Obsidian 原生 PDF viewer 适配层，提供严格本地进度状态，封装当前文件、当前页、页面跳转、pdf.js eventBus 与页面生命周期。

法则: PDF 坐标独立·文件不写入·矩形投影·DOM 适配保守

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
