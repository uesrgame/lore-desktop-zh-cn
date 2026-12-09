# Lore Desktop 简体中文插件

给 **Epic Games Lore Desktop**（虚幻引擎官方版本控制客户端）用的**非官方**简体中文界面插件。

> Lore Desktop 自身没有任何语言设置，界面 548 条文案全部硬编码为英文（i18next，只有 `en` 一个语言包）。
> 本插件在运行时把简体中文注入宿主的 i18next 实例并切换语言，因此：

- ✅ 不改安装目录、不碰 `app.asar` —— 应用自动更新后插件依然有效
- ✅ 汉化范围覆盖主界面、对话框、设置页、插件页、提示与错误信息
- ✅ 工具栏右侧有 `中 / EN` 一键切换，选择会被记住
- ✅ 仓库页多出 **「中文术语」** 标签：54 条版本控制术语中英对照，可搜索

| 中文界面 | 中文术语对照表 |
| --- | --- |
| ![仓库列表](docs/screenshots/repositories.png) | ![术语表](docs/screenshots/glossary.png) |

## 功能

- **界面汉化**：注入 `zh-CN` 语言包后调用 `i18n.changeLanguage()`，react-i18next 的 `useTranslation` 订阅了 `languageChanged`，整个界面就地重渲染，无需重启（安装后首次生效仍需重启一次应用）。
- **兜底直译**：如果宿主某个版本把 i18n 实例藏得太深（动态 `import()` 探测失败），插件会自动退化为「按英文原文逐段替换」的 DOM 方案，保证界面仍然变中文。
- **中英切换**：`toolbar.right` 插槽注册按钮，点一下切语言，偏好存 `localStorage`。
- **术语对照页**：`page:*` 注册独立页面，挂在仓库标签栏，内置分组（核心概念 / 文件与改动 / 提交与同步 / 分支与合并 / 冲突处理 / 服务器与团队）。
- **零后端权限**：插件 `access` 为空，不读文件、不联网、不碰仓库数据。

## 安装

### 方式一：zip 安装（推荐）

1. 完全退出 Lore Desktop（含托盘）。
2. 打开 Lore Desktop → 左下角 **Settings → Plugins**。
3. 点 **Install plugin**，选择 `lore-desktop-zh-cn.zip`（zip 根目录必须直接是 `package.json`，不能套一层文件夹）。
4. 出现 **Restart to apply** 后，重启应用。
5. 界面即为中文；工具栏右侧出现 `EN` 按钮，点它可切回英文。

> 没有现成 zip 时：下载本仓库，在仓库根目录执行
> `Compress-Archive -Path * -DestinationPath lore-desktop-zh-cn.zip -Force`，
> 再按上面步骤安装（Windows 资源管理器右键「压缩为 ZIP」也可以，注意别多套一层目录）。

### 方式二：开发目录模式（改代码时用）

```powershell
lore-desktop.exe --plugin-dev-path "D:\path\to\lore-desktop-zh-cn"
```

`--plugin-dev-path` 可重复传多个；卸载插件即恢复英文。

## 使用

- 切英文：点工具栏 `EN`；切回中文：点 `中`（会重载渲染进程）。
- 术语表：进入任意仓库 → 顶部标签 **中文术语**，支持中英文关键词搜索。
- 彻底卸载：Settings → Plugins → **Lore 简体中文** → Uninstall → 重启。

## 兼容性

| 项目 | 版本 |
| --- | --- |
| Lore Desktop | 0.14.0（2026-11 构建，Electron 45.2.1 / Chromium 156） |
| 插件格式 | `plugin.main` + `plugin.renderer`（Lore 插件 SDK，`engines.lore: >=0.9.0-0 <1.0.0`） |
| 平台 | Windows x64（渲染层实现是平台无关的） |

宿主升级换 chunk 哈希不影响插件：i18n 实例是通过扫描 `index.html` 的 module script 动态找出来的，不写死文件名。

## 原理

1. 渲染进程入口导出一个 `definePluginRenderer(() => entry)` 对象，在 `register(reg)` 里注册两个贡献点：
   - `reg.provide("toolbar.right", ...)` —— 中英切换按钮；
   - `reg.provide("page:lore-zh-cn-glossary", ..., { nav: { scope: "repository-tabs", ... } })` —— 术语页。
2. `activate(ctx)` 时：读偏好 → 扫描 `<script type="module" src>` 逐个 `import()` → 找到导出了 i18n 实例的 chunk → `addResourceBundle("zh-CN", ...)` → `changeLanguage("zh-CN")`。
3. 每次探测都有超时上限（2.5s×3），失败自动降级到 DOM 直译，避免切换任务卡死。
4. 主进程入口（`main.cjs`）只负责 `activateEagerly()` —— 让宿主在启动时就激活插件，否则贡献点不会挂到界面上。

目录：

```
lore-desktop-zh-cn/
├─ package.json          # 插件清单（id / version / engines / plugin 入口）
├─ dist/
│  ├─ main.cjs           # 主进程入口：注册并急切激活
│  ├─ renderer.mjs       # 渲染进程入口：找 i18n → 注入 → 切换 → 注册 UI
│  ├─ zh-CN.mjs          # 简体中文词典（548 条）
│  ├─ en.mjs             # 英文原文词典（DOM 兜底反查用）
│  └─ glossary.mjs       # 术语表数据
├─ docs/screenshots/
├─ CHANGELOG.md
└─ LICENSE
```

## 已知限制

- **Monaco 编辑器**自身的右键菜单、查找框、命令面板由编辑器内置语言包控制，插件覆盖不到，保持英文。
- 极少数由第三方无障碍组件（如 react-aria 的 `dismiss`）直接输出的文案保持原样。
- 插件依赖宿主内部结构（i18n 实例、插槽名）。Lore 大版本改动插槽协议时可能需要适配，属于预期成本。
- 词典是基于 0.14.0 的英文文案翻译的；新版本新增文案会以英文原文显示，直到词典补齐。

## 常见问题

**装完没变化？**
确认 Settings → Plugins 里插件为 Enabled，并且**完全重启**过应用（不是关窗口，是退出进程）。

**工具栏没有 `EN` 按钮？**
说明渲染进程入口没跑起来。查看 `%APPDATA%\lore-desktop\logs\main.log`，搜 `[lore-plugin]` / `renderer entry failed`。
（本插件日志前缀是 `[lore-zh-cn]`。）

**界面是中文，但个别词还是英文？**
那是新版本新增的文案，欢迎提 Issue 或在 `dist/zh-CN.mjs` 里补条目后提 PR。

**想自己改翻译？**
`dist/zh-CN.mjs` 就是普通 ES 模块，导出 `{ "i18n.key": "译文" }`，按 key 对照 `dist/en.mjs` 修改即可，改完重启应用生效。

## 法律声明

- 本项目是社区作品，与 Epic Games 无关，未获其授权或背书。
- 插件不修改、不分发 Lore Desktop 本体；`dist/en.mjs` 中的英文界面文案版权归 Epic Games 所有，仅用于本地化对照。
- 仓库内容（你的代码、提交历史）始终只在你自己的机器与你自己配置的远程服务器上，插件不读取、不上传任何仓库数据。
- 使用本插件造成的任何问题由使用者自行承担。

## License

[MIT](LICENSE)

---

## English

Unofficial Simplified Chinese localization plugin for **Epic Games Lore Desktop**. It injects a `zh-CN` resource bundle into the host's i18next instance at runtime, so the app itself is never patched. Adds a `中 / EN` toolbar toggle and a searchable bilingual glossary tab. Requires Lore Desktop 0.14.x (Electron 45). Install via Settings → Plugins → Install plugin (zip with `package.json` at root). MIT licensed; not affiliated with Epic Games.
