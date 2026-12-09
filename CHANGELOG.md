# Changelog

## 1.1.0 — 2026-12-09

- 修复从英文切回中文时可能永远卡住的问题：i18n 探测增加超时（2.5s × 3），失败自动降级为 DOM 直译。
- 切换语言时清理残留任务；`applyPreferredLanguage` 用 `try/finally` 保证状态一致。
- 切回中文不再依赖页面重载，立即就地重渲染；`startDomFallback` 每次都会重扫现有文本节点。
- 按钮增加 `data-error` 标记，失败原因写入 `localStorage`（`lore-zh-cn:apply-error`）。
- 新增 `dist/en.mjs`（英文原文），供 DOM 兜底做英→中反查。

## 1.0.0 — 2026-12-08

- 首个版本：548 条界面文案汉化、`中 / EN` 切换按钮、中文术语对照页（54 条）。
- 通过宿主插件 SDK 的 `toolbar.right` 与 `page:*` 贡献点挂载 UI，不修改 `app.asar`。
