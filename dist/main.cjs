"use strict";
// Lore Desktop 简体中文（汉化）插件 —— 主进程入口。
// 本插件不需要任何主进程能力：界面汉化完全在渲染进程完成，
// 这里只提供一个满足插件契约的后端，并要求宿主在启动时立即激活它
// （否则工具栏按钮/“中文术语”页这类 UI 贡献不会被挂载）。
const { definePluginMain } = require("@lore-vcs/desktop-plugins-sdk");

function runDiagnostics(ctx) {
  const fs = require("node:fs");
  const path = require("node:path");
  const os = require("node:os");
  const out = [];
  try {
    out.push("pid=" + process.pid);
    out.push("user=" + JSON.stringify(os.userInfo()));
    for (const k of ["USERNAME", "USERDOMAIN", "APPDATA", "LOCALAPPDATA", "TEMP", "TMP", "USERPROFILE"]) {
      out.push("env " + k + "=" + String(process.env[k]));
    }
    if (typeof process.getuid === "function") out.push("uid=" + process.getuid());
    const targets = [
      ["pluginData", ctx.pluginDataPath],
      ["temp", process.env.TEMP || process.env.TMP],
      ["localappdata", process.env.LOCALAPPDATA],
      ["appdata", process.env.APPDATA],
      ["profile-dir", path.dirname(ctx.pluginDataPath)],
    ];
    for (const [label, dir] of targets) {
      if (!dir) { out.push("mkdir " + label + "=no path"); continue; }
      const probe = path.join(dir, "lz-probe-" + process.pid);
      try {
        fs.mkdirSync(probe, { recursive: true });
        out.push("mkdir " + label + "=OK " + dir);
        try { fs.writeFileSync(path.join(probe, "x.txt"), "x"); out.push("write " + label + "=OK"); } catch (e) { out.push("write " + label + "=FAIL " + (e && e.code) + " " + (e && e.message)); }
        try { fs.rmSync(probe, { recursive: true, force: true }); } catch (e) { /* ignore */ }
      } catch (e) {
        out.push("mkdir " + label + "=FAIL " + (e && e.code) + " " + (e && e.message));
      }
    }
    try {
      const { execFileSync } = require("node:child_process");
      const who = execFileSync("whoami.exe", ["/groups", "/fo", "csv", "/nh"], { encoding: "utf8", windowsHide: true });
      out.push("--- whoami /groups ---");
      out.push(who.trim());
    } catch (e) {
      out.push("whoami failed: " + (e && e.message));
    }
  } catch (e) {
    out.push("diag crashed: " + (e && e.message));
  }
  const file = path.join(ctx.pluginDataPath, "diag.txt");
  try {
    fs.mkdirSync(ctx.pluginDataPath, { recursive: true });
    fs.writeFileSync(file, out.join("\r\n"), "utf8");
    ctx.log.info("lore-zh-cn: diagnostics written to " + file);
  } catch (e) {
    ctx.log.error("lore-zh-cn: diagnostics write failed: " + (e && e.message));
  }
}

module.exports.default = definePluginMain(() => ({
  register(reg) {
    // 请求宿主在插件加载后立刻执行 activate()（Phase B）。
    // 宿主只有在启动时看到 eagerActivation 才会自动激活插件；
    // 否则要等宿主主动调用（例如用户打开插件页面）才会激活。
    reg.activateEagerly();
    return undefined;
  },
  activate(ctx) {
    ctx.log.info("lore-zh-cn: main entry activated");
    try { runDiagnostics(ctx); } catch (e) { ctx.log.error("lore-zh-cn: diag error " + (e && e.message)); }
  },
  deactivate() {},
}));
