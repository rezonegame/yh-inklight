# storage/
> L2 | 父级: /Users/epiphanyxiao/Documents/Playground/obsidian-annotation-plugin/src/AGENTS.md

成员清单
anchorRepair.ts: 失联锚点关联校验与可逆补丁；由 annotationStore 原子比较更新 sidecar。
types.ts: sidecar JSON、注释、便签、代码选区标记、EPUB 阅读排版 profile（含本机字体覆盖字段）、阅读笔记绑定、设置和索引的类型真相源。
sidecarValidation.ts: 归一化前拒绝异常集合、锚点、进度、绑定与重复 ID，保留未知字段。
annotationDeletion.ts: 用卡片快照校验集合、稳定 ID、明示关联及回复变化；仅明确一对一允许整卡删除。
annotationRelations.ts: 按来源计算显式与唯一旧位置关联，识别跨集合冲突；只供展示和投影，不能作为删除授权。
annotationStore.ts: .obsidian-annotations 持久化入口，负责文件 JSON、index、导出、双路径排队与同路径原位迁移；按文件指纹复用索引摘要、限制非活动缓存、纯进度保存复用磁盘批注，无锚点 Markdown 修改不写入；资料库只读已有 sidecar、避免未读书籍哈希；PDF 新增在排队及落盘前复查目标；删除一次提交，写后不明按来源暂停与复核，写入前备份并严格回读校验，PDF/EPUB 批注成功变更后发出同步通知；筛选快照按来源和 ID 去重并编号另存；旧导出迁移跳过已绑定笔记。
exportDestination.ts: 规范化导出目录，区分默认位置、Vault 根目录与库内相对路径；导出仅更新来源/格式相同且未被编辑的受标记摘要。
documentMerge.ts: 线性保序三方合并器，按稳定 ID 及原始字段应用编辑与定位补丁，拒绝同字段冲突并保留磁盘上的并发记录与阅读笔记绑定。

法则: Markdown 只读·sidecar 持久·缓存加速·索引导航·损坏不覆盖·写前备份

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
