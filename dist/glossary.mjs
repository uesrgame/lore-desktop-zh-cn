// Lore Desktop 汉化插件 —— 术语中英对照表（插件内“中文术语”页面的数据源）。
// 说明：界面文案本身由 zh-CN.mjs 语言包翻译；本表用于查“这个英文词到底是什么意思”，
// 并可离线阅读 / 截图给同事。

export const GLOSSARY = [
  {
    title: "核心概念",
    items: [
      { en: "Repository", zh: "仓库", note: "受 Lore 管理的项目目录；克隆或新建一个仓库就是把这个项目纳入版本控制。" },
      { en: "Local repository", zh: "本地仓库", note: "在你电脑上的那份仓库副本，你的修改先落在这里。" },
      { en: "Remote repository / Remote server", zh: "远程仓库 / 远程服务器", note: "团队共享的服务器端仓库；同步、推送都是和它打交道。" },
      { en: "Clone", zh: "克隆", note: "把远程仓库完整复制一份到本地，第一次拿到项目时用。" },
      { en: "Branch / Branches", zh: "分支", note: "从某个修订分出来的独立开发线；分支页里可以创建、切换、合并、归档分支。" },
      { en: "Revision / Revisions", zh: "修订 / 修订历史", note: "一次提交产生的不可变快照；修订页就是提交历史，可回退、拣选、对比差异。" },
      { en: "Changes", zh: "更改", note: "工作区里相对当前修订被改动过的文件列表。" },
      { en: "Workspace", zh: "工作区", note: "你实际编辑文件的地方，也就是仓库目录本身。" },
      { en: "Base revision", zh: "基础修订", note: "分支或合并操作所基于的起点修订。" },
      { en: "Tag", zh: "标签", note: "给某个修订起的固定名字，常用于发布版本（如 v1.2.0）。" },
      { en: "Archive", zh: "归档", note: "把分支标记为不再使用（不删除历史）。" },
      { en: "File Browser", zh: "文件浏览器", note: "仓库页左侧的文件树，用来查看/暂存/还原单个文件。" },
      { en: "LFS file", zh: "LFS 文件", note: "大文件存储（Large File Storage）管理的大体积资源文件。" },
    ],
  },
  {
    title: "提交与同步（最常用）",
    items: [
      { en: "Submit", zh: "提交", note: "把暂存区里的更改写成一个新的修订（相当于 Git 的 commit）。" },
      { en: "Commit message", zh: "提交信息", note: "提交时填的说明；Summary 是标题行，Description 是详细描述。" },
      { en: "Stage / Stage all", zh: "暂存 / 全部暂存", note: "把改动放进“待提交”清单；只有暂存过的文件才会被提交。" },
      { en: "Unstage / Unstage all", zh: "取消暂存 / 全部取消暂存", note: "把文件从待提交清单里撤出，改动仍保留在工作区。" },
      { en: "Revert / Revert all", zh: "还原 / 全部还原", note: "丢弃工作区改动，把文件恢复成当前修订里的样子（不可撤销，慎用）。" },
      { en: "Sync / Force sync", zh: "同步 / 强制同步", note: "与远程仓库对齐：拉取别人的新修订并推送自己的；强制同步会覆盖本地未同步状态。" },
      { en: "Push / Force push", zh: "推送 / 强制推送", note: "把本地修订上传到远程；强制推送会改写远程历史，团队协作中慎用。" },
      { en: "Pull", zh: "拉取", note: "把远程的新修订取回本地。" },
      { en: "Fetch", zh: "获取", note: "只查询远程有哪些新修订，不改变本地工作区。" },
    ],
  },
  {
    title: "冲突处理",
    items: [
      { en: "Conflict", zh: "冲突", note: "同一处被两边改过，Lore 无法自动合并，需要人工选择保留哪一边。" },
      { en: "Merge", zh: "合并", note: "把一个分支的改动并入当前分支；合并过程中可能产生冲突。" },
      { en: "Resolve / Mark as resolved", zh: "解决 / 标记为已解决", note: "人工处理完冲突文件后，告诉 Lore 这个文件已经处理好了。" },
      { en: "Unresolve", zh: "取消解决", note: "把文件重新标回“未解决”，方便再检查一遍。" },
      { en: "Accept current", zh: "接受当前（本地）版本", note: "冲突时保留你当前分支这一侧的改动。" },
      { en: "Accept incoming", zh: "接受传入（对方）版本", note: "冲突时采用即将合入的这一侧的改动。" },
      { en: "Base version", zh: "基础版本", note: "两边修改之前的共同原始内容，可作为参照。" },
      { en: "Result", zh: "合并结果", note: "冲突解决后最终写入文件的合并内容预览。" },
      { en: "Abort merge", zh: "中止合并", note: "放弃本次合并，回到合并前的状态。" },
    ],
  },
  {
    title: "文件状态",
    items: [
      { en: "Modified", zh: "已修改", note: "文件内容或权限发生了变化。" },
      { en: "Added", zh: "新增", note: "新加入仓库、尚未提交的文件。" },
      { en: "Deleted", zh: "已删除", note: "文件被删除（提交后才会真正从修订里消失）。" },
      { en: "Renamed", zh: "已重命名", note: "文件被改名或移动。" },
      { en: "Untracked / Ignored", zh: "未跟踪 / 已忽略", note: "未跟踪=还没纳入版本控制；已忽略=被规则排除，不会出现在提交列表里。" },
      { en: "Locked", zh: "已锁定", note: "文件被别人锁定，避免二进制资源同时被多人修改。" },
      { en: "Out of view / Hidden folders", zh: "视图外 / 隐藏文件夹", note: "被筛选或忽略规则排除、当前文件树里不显示的内容。" },
    ],
  },
  {
    title: "账户与权限",
    items: [
      { en: "Sign in / Sign out", zh: "登录 / 退出登录", note: "使用 Epic 账户登录 Lore。" },
      { en: "Token / Access token", zh: "令牌 / 访问令牌", note: "代替密码的凭据，用于命令行或自动化访问。" },
      { en: "Permissions", zh: "权限", note: "谁可以读、写、锁定、管理仓库。" },
      { en: "Read-only", zh: "只读", note: "只能查看和同步，不能提交。" },
      { en: "Invite", zh: "邀请", note: "邀请成员加入仓库。" },
    ],
  },
  {
    title: "界面与设置",
    items: [
      { en: "Settings", zh: "设置", note: "应用设置入口，含 Preferences / Plugins / About 等菜单。" },
      { en: "Plugins", zh: "插件", note: "插件管理页；本汉化插件就装在这里。" },
      { en: "Install plugin", zh: "安装插件", note: "选择/拖入 .zip 插件包安装。" },
      { en: "Restart to apply", zh: "重启以生效", note: "改动插件后需要重启 Lore Desktop。" },
      { en: "Local / Remote", zh: "本地 / 远程", note: "仓库列表的两种来源。" },
      { en: "Filters", zh: "筛选", note: "按状态/路径过滤文件或分支。" },
      { en: "List view", zh: "列表视图", note: "以列表方式显示分支（另一种是分组视图）。" },
      { en: "Copy / Copied", zh: "复制 / 已复制", note: "复制修订哈希、路径等文本。" },
      { en: "Get started", zh: "开始使用", note: "没有仓库时首页的引导区。" },
      { en: "Create a new local repository", zh: "创建新的本地仓库", note: "把本地已有目录变成受控仓库。" },
      { en: "Clone a repository", zh: "克隆仓库", note: "从远程拉取一个仓库到本地。" },
    ],
  },
];

// 插件作者/维护者常用：
export const PLUGIN_FACTS = [
  "汉化方式：运行时向宿主 i18n 注入 zh-CN 资源包，并切换界面语言（不改动安装目录文件，应用更新后依然有效）。",
  "切换语言：仓库页右上角工具栏的「中 / EN」按钮；选择会被记住。",
  "代码编辑器（Monaco）自身的右键菜单等由编辑器内置语言包控制，不在本插件覆盖范围内。",
];
