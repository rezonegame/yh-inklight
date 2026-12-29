# .github/
> L2 | 父级: /Users/epiphanyxiao/Documents/Playground/obsidian-annotation-plugin/AGENTS.md

成员清单
workflows/build.yml: 仅在面向 main 的 PR 上执行 Ubuntu 验证和产物一致性检查，推送 main 不重复构建。
workflows/release.yml: GitHub Actions 发布流水线，正式版本 tag 触发一次 Ubuntu 校验和构建，仅交付 main.js、manifest.json、styles.css。

法则: tag 等于 manifest 版本·release 附带 main.js/manifest.json/styles.css

[PROTOCOL]: 变更时更新此头部，然后检查 AGENTS.md
