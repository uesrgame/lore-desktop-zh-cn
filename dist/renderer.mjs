// Lore Desktop 简体中文（汉化）插件 —— 渲染进程入口。
//
// 双通道汉化：
//   A. 正规通道：找到宿主的 i18next 实例，注入 zh-CN 资源包后 changeLanguage，
//      宿主自己的 useTranslation 会把整个界面就地重渲染成中文。
//   B. 兜底通道：即使找不到宿主 i18n 实例，也把 DOM 里出现的英文原文直接替换成
//      中文（只替换“整段文本完全等于字典键”的节点，不做模糊匹配，避免误伤）。
//
// 另外提供「中 / EN」工具栏切换按钮与「中文术语」仓库页。

import * as React from "react";
import { definePluginRenderer } from "@lore-vcs/desktop-plugins-sdk/renderer";
import zhCN from "./zh-CN.mjs";
import EN from "./en.mjs";
import { GLOSSARY, PLUGIN_FACTS } from "./glossary.mjs";

const h = React.createElement;

const LANGUAGE = "zh-CN";
const STORAGE_KEY = "lore-zh-cn:enabled";
const LOG_PREFIX = "[lore-zh-cn]";

// 诊断标记：写进 localStorage（持久化到 profile 的 Local Storage），
// 即使渲染进程 console 看不到，也能在外部确认入口/register/activate 走到了哪一步。
function mark(kind, detail) {
  try {
    localStorage.setItem(`lore-zh-cn:${kind}`, String(detail === undefined ? Date.now() : detail).slice(0, 300));
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- 偏好设置

function readPreference() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}

function writePreference(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    /* 忽略：隐私模式等场景下不可写 */
  }
}

// ---------------------------------------------------------------- 状态与订阅

const state = {
  enabled: readPreference(),
  ready: false,
  error: null,
  mode: "pending",
};

const listeners = new Set();

function notify() {
  for (const listener of [...listeners]) {
    try {
      listener();
    } catch {
      /* 单个订阅者出错不影响其它 */
    }
  }
}

let i18nInstance = null;
let applying = null;

// 宿主注入的插件日志（register/activate 时拿到）；不可用时退回 console。
const consoleLog = {
  info: (...args) => console.log(...args),
  warn: (...args) => console.warn(...args),
  error: (...args) => console.error(...args),
  debug: (...args) => console.debug(...args),
};
let pluginLog = consoleLog;

function looksLikeHostI18n(value) {
  return (
    !!value &&
    typeof value === "object" &&
    typeof value.t === "function" &&
    typeof value.changeLanguage === "function" &&
    typeof value.addResourceBundle === "function" &&
    typeof value.language === "string"
  );
}

function withTimeout(promise, ms, label) {
  return new Promise((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      pluginLog.debug?.(`${LOG_PREFIX} ${label} 超时（${ms}ms），改用兜底方案`);
      resolve(null);
    }, ms);
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(null);
      },
    );
  });
}

function collectModuleUrls() {
  const seen = new Set();
  const urls = [];
  const add = (raw) => {
    if (!raw) return;
    try {
      const abs = new URL(raw, document.baseURI).href;
      if (seen.has(abs)) return;
      seen.add(abs);
      urls.push(abs);
    } catch {
      /* 非 URL，忽略 */
    }
  };
  for (const script of document.querySelectorAll('script[type="module"][src]')) {
    add(script.getAttribute("src"));
  }
  return urls;
}

// 找出宿主 i18next 实例。优先尝试名字像主入口/i18n 的 chunk，其次全部。
async function findHostI18n(log) {
  const urls = collectModuleUrls();
  const likely = urls.filter((u) => /\/assets\/(index|i18n)[^/]*\.js$/i.test(u));
  const ordered = [...likely, ...urls.filter((u) => !likely.includes(u))];

  for (const url of ordered) {
    try {
      const mod = await import(/* @vite-ignore */ url);
      if (!mod) continue;
      for (const key of ["i", "i18nInstance", "default"]) {
        if (looksLikeHostI18n(mod[key])) {
          log.info(`${LOG_PREFIX} 找到宿主 i18n：${url} (导出名 ${key})`);
          return mod[key];
        }
      }
    } catch (error) {
      log.debug?.(`${LOG_PREFIX} 跳过模块 ${url}：${error && error.message}`);
    }
  }
  return null;
}

async function ensureI18n(log) {
  if (i18nInstance) return i18nInstance;
  for (let attempt = 0; attempt < 3 && !i18nInstance; attempt += 1) {
    // 宿主的 chunk 体积很大，动态 import 偶尔会卡住；这里给每次探测设上限，
    // 超时就落到 DOM 兜底，保证按钮点击后界面一定会变。
    i18nInstance = await withTimeout(findHostI18n(log), 2500, "探测宿主 i18n");
    if (!i18nInstance) await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return i18nInstance;
}

function injectBundle(i18n) {
  const has = typeof i18n.hasResourceBundle === "function" ? i18n.hasResourceBundle(LANGUAGE, "translation") : false;
  if (!has) {
    i18n.addResourceBundle(LANGUAGE, "translation", zhCN, true, true);
  }
  // 若宿主限制了支持语言列表，把 zh-CN 补进去，避免 changeLanguage 被拒。
  const options = i18n.options || (i18n.options = {});
  if (Array.isArray(options.supportedLngs) && !options.supportedLngs.includes(LANGUAGE)) {
    options.supportedLngs = [...options.supportedLngs, LANGUAGE];
  }
}

// ---------------------------------------------------------------- DOM 兜底翻译

const REVERSE = (() => {
  const map = new Map();
  for (const [key, en] of Object.entries(EN)) {
    const zh = zhCN[key];
    if (typeof en !== "string" || typeof zh !== "string") continue;
    if (!en || en.includes("{{") || en.includes("<") || zh.includes("<")) continue;
    const src = en.trim();
    const dst = zh.trim();
    if (!src || !dst || src.length > 160 || src === dst) continue;
    if (!map.has(src)) map.set(src, dst);
  }
  return map;
})();

let domObserver = null;
let domTimer = 0;
let domCount = 0;

function isSkipped(el) {
  for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
    const cls = n.classList;
    if (cls && (cls.contains("lzc-page") || cls.contains("lzc-btn"))) return true;
    if (n.hasAttribute && n.hasAttribute("data-lzc-skip")) return true;
    const tag = n.tagName;
    if (tag === "CODE" || tag === "PRE" || tag === "SCRIPT" || tag === "STYLE") return true;
    if (cls && cls.contains("monaco-editor")) return true;
  }
  return false;
}

function translateTextNode(node) {
  if (!node || node.nodeType !== 3) return 0;
  const raw = node.nodeValue;
  if (!raw) return 0;
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  const hit = REVERSE.get(trimmed);
  if (!hit) return 0;
  if (!node.parentElement || isSkipped(node.parentElement)) return 0;
  const next = raw.replace(trimmed, hit);
  if (next === raw) return 0;
  node.nodeValue = next;
  return 1;
}

function translateOneEl(el) {
  if (!el || el.nodeType !== 1 || isSkipped(el)) return 0;
  let n = 0;
  for (const attr of ["placeholder", "title", "aria-label", "alt"]) {
    const v = el.getAttribute(attr);
    if (!v) continue;
    const hit = REVERSE.get(v.trim());
    if (hit && hit !== v) {
      el.setAttribute(attr, hit);
      n += 1;
    }
  }
  return n;
}

function translateAttributes(root) {
  if (!root) return 0;
  let n = translateOneEl(root);
  if (root.querySelectorAll) {
    for (const el of root.querySelectorAll("[placeholder],[title],[aria-label],[alt]")) n += translateOneEl(el);
  }
  return n;
}

function translateSubtree(root) {
  if (!root) return 0;
  if (root.nodeType === 3) return translateTextNode(root);
  if (root.nodeType !== 1) return 0;
  if (isSkipped(root)) return 0;
  let n = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) n += translateTextNode(node);
  n += translateAttributes(root);
  return n;
}

function startDomFallback(log = pluginLog) {
  if (!document.body) return 0;
  // 每次都重新扫一遍：从英文切回中文时，React 已经把文本重新渲染成英文了。
  const added = translateSubtree(document.body);
  if (added > 0) domCount += added;
  if (!domObserver) {
    domObserver = new MutationObserver((records) => {
      clearTimeout(domTimer);
      domTimer = setTimeout(() => {
        let added = 0;
        for (const record of records) {
          if (record.type === "characterData") added += translateTextNode(record.target);
          else if (record.type === "attributes") added += translateOneEl(record.target);
          else for (const node of record.addedNodes) added += translateSubtree(node);
        }
        if (added > 0) {
          domCount += added;
          mark("dom", domCount);
        }
      }, 60);
    });
    domObserver.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["placeholder", "title", "aria-label", "alt"],
    });
  }
  mark("dom", domCount);
  log.info(`${LOG_PREFIX} DOM 兜底翻译已启用（累计替换 ${domCount} 处）`);
  return domCount;
}

function stopDomFallback() {
  if (domObserver) {
    domObserver.disconnect();
    domObserver = null;
  }
  clearTimeout(domTimer);
  domTimer = 0;
}

// ---------------------------------------------------------------- 语言应用

function applyPreferredLanguage(log = pluginLog) {
  if (applying) return applying;
  applying = (async () => {
    let i18nOk = false;
    try {

    if (state.enabled) {
      // 先立刻做 DOM 直译：不依赖宿主是否暴露语言实例，界面马上变中文；
      // 随后再尝试拿到 i18next 做“正规”切换，成功的话由宿主自己重渲染。
      const replaced = startDomFallback(log);
      document.documentElement.setAttribute("lang", LANGUAGE);
      state.mode = replaced > 0 ? "dom" : "none";
      state.ready = replaced > 0;
      mark("activate", `dom-first replaced=${replaced}`);
      notify();

      const i18n = await ensureI18n(log);
      if (i18n) {
        injectBundle(i18n);
        try {
          await i18n.changeLanguage(LANGUAGE);
          i18nOk = i18n.language === LANGUAGE;
        } catch (error) {
          log.warn(`${LOG_PREFIX} changeLanguage 失败：${error && error.message}`);
        }
      }
      if (i18nOk) state.mode = "i18n";
      state.ready = i18nOk || replaced > 0;
      state.error = i18nOk || replaced > 0 ? null : "未能汉化：既找不到宿主语言实例，也没匹配到界面文本";
      mark("activate", `${state.mode} i18n=${i18nOk} dom=${replaced}`);
      log.info(`${LOG_PREFIX} 汉化完成，模式=${state.mode}，DOM 替换=${replaced}`);
    } else {
      stopDomFallback();
      state.mode = "english";
      state.ready = false;
      state.error = null;
      mark("activate", "english");
    }

    } catch (error) {
      log.error(`${LOG_PREFIX} 应用语言失败：${(error && error.stack) || error}`);
      state.error = String((error && error.message) || error);
      mark("apply-error", state.error);
    } finally {
      applying = null;
      notify();
    }
    return state.ready;
  })();
  return applying;
}

// ---------------------------------------------------------------- 样式

const CSS = `
.lzc-btn{display:inline-flex;align-items:center;justify-content:center;height:26px;min-width:36px;margin-left:8px;padding:0 9px;
  border-radius:6px;border:1px solid #34343d;background:#1b1b21;color:#e9e9ec;
  font:600 11px/1 "Segoe UI","Microsoft YaHei",system-ui,sans-serif;letter-spacing:.06em;cursor:pointer}
.lzc-btn:hover{background:#26262e;border-color:#45454f}
.lzc-btn[data-pending="1"]{opacity:.55;cursor:progress}
.lzc-btn[data-error="1"]{border-color:#a63c2b}

.lzc-page{position:absolute;inset:0;overflow:auto;box-sizing:border-box;padding:22px 30px 48px;
  background:#0f0f13;color:#e7e7ea;font:13px/1.6 "Segoe UI","Microsoft YaHei",system-ui,sans-serif}
.lzc-page h1{margin:0 0 4px;font-size:20px;font-weight:650;letter-spacing:.01em}
.lzc-page .lzc-sub{margin:0 0 18px;color:#9a9aa4;font-size:12px}
.lzc-page .lzc-sub code{background:#1c1c22;border:1px solid #2c2c34;border-radius:4px;padding:1px 5px;color:#c9c9d1}
.lzc-tools{position:sticky;top:0;z-index:2;display:flex;gap:10px;align-items:center;padding:8px 0 12px;background:linear-gradient(#0f0f13 70%,rgba(15,15,19,0))}
.lzc-search{flex:1;max-width:340px;height:30px;padding:0 10px;border-radius:6px;border:1px solid #303039;background:#15151b;color:#e7e7ea;font:13px "Segoe UI","Microsoft YaHei",sans-serif;outline:none}
.lzc-search:focus{border-color:#4a6fa5}
.lzc-count{color:#83838d;font-size:12px}
.lzc-group{margin:0 0 26px;border:1px solid #26262e;border-radius:10px;overflow:hidden;background:#131318}
.lzc-group h2{margin:0;padding:10px 14px;font-size:12px;font-weight:650;letter-spacing:.08em;color:#a9b4c6;
  background:#17171d;border-bottom:1px solid #26262e;text-transform:none}
.lzc-row{display:grid;grid-template-columns:minmax(150px,220px) minmax(120px,180px) 1fr;gap:14px;align-items:baseline;
  padding:9px 14px;border-top:1px solid #1e1e25}
.lzc-row:first-of-type{border-top:0}
.lzc-row:hover{background:#17171e}
.lzc-en{font-family:ui-monospace,Consolas,"Cascadia Mono",monospace;font-size:12px;color:#8db2e8}
.lzc-zh{font-weight:600;color:#f0f0f3}
.lzc-note{color:#9a9aa4;font-size:12px}
.lzc-empty{padding:26px 4px;color:#83838d}
.lzc-facts{margin:30px 0 0;padding:14px 16px;border:1px dashed #2c2c36;border-radius:10px;color:#a3a3ad;font-size:12px}
.lzc-facts li{margin:4px 0}
@media (max-width:900px){.lzc-row{grid-template-columns:1fr}.lzc-en{font-size:12px}}
`;

function ensureCss() {
  if (document.getElementById("lore-zh-cn-css")) return;
  const style = document.createElement("style");
  style.id = "lore-zh-cn-css";
  style.textContent = CSS;
  (document.head || document.documentElement).appendChild(style);
}

// ---------------------------------------------------------------- React 组件

function usePluginState() {
  const [snapshot, setSnapshot] = React.useState({
    enabled: state.enabled,
    ready: state.ready,
    error: state.error,
    mode: state.mode,
  });
  React.useEffect(() => {
    const update = () => setSnapshot({ enabled: state.enabled, ready: state.ready, error: state.error, mode: state.mode });
    listeners.add(update);
    update();
    return () => listeners.delete(update);
  }, []);
  return snapshot;
}

function LanguageToggle() {
  const { enabled, ready, error, mode } = usePluginState();
  const [pending, setPending] = React.useState(false);

  const onClick = React.useCallback(() => {
    if (pending) return;
    setPending(true);
    state.enabled = !state.enabled;
    writePreference(state.enabled);
    mark("toggle", state.enabled ? "zh" : "en");
    // 切回英文时，DOM 兜底已经改写过文本节点，最稳妥的办法是重载页面让宿主重新渲染英文。
    if (!state.enabled) {
      stopDomFallback();
      window.location.reload();
      return;
    }
    // 清掉可能卡住的旧任务，保证这一次一定重新走一遍汉化流程。
    applying = null;
    notify();
    void applyPreferredLanguage().finally(() => setPending(false));
  }, [pending]);

  const tooltip = error
    ? `汉化未生效：${error}（点击重试）`
    : enabled
      ? ready
        ? `当前：简体中文界面（${mode === "i18n" ? "语言包" : mode === "dom" ? "界面直译" : "…"}）—— 点击切回英文`
        : "正在应用简体中文…"
      : "当前：English —— 点击切换为简体中文";

  return h(
    "button",
    {
      type: "button",
      className: "lzc-btn",
      title: tooltip,
      "data-pending": pending ? "1" : undefined,
      "data-error": error ? "1" : undefined,
      onClick,
    },
    enabled ? "EN" : "中",
  );
}

function matches(item, query) {
  if (!query) return true;
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    item.en.toLowerCase().includes(q) ||
    item.zh.toLowerCase().includes(q) ||
    (item.note && item.note.toLowerCase().includes(q))
  );
}

function GlossaryPage() {
  const [query, setQuery] = React.useState("");

  const groups = React.useMemo(
    () =>
      GLOSSARY.map((group) => ({
        title: group.title,
        items: group.items.filter((item) => matches(item, query)),
      })).filter((group) => group.items.length > 0),
    [query],
  );

  const total = groups.reduce((sum, group) => sum + group.items.length, 0);

  return h(
    "div",
    { className: "lzc-page" },
    h("h1", null, "中文术语对照表"),
    h(
      "p",
      { className: "lzc-sub" },
      "Lore Desktop 的界面已由本插件汉化。下表把界面上出现的英文术语与中文含义一一对应，",
      "方便你对照着操作、或向同事解释。点击工具栏右侧的 ",
      h("code", null, "中 / EN"),
      " 可随时切回英文界面。",
    ),
    h(
      "div",
      { className: "lzc-tools" },
      h("input", {
        className: "lzc-search",
        type: "search",
        placeholder: "搜索英文或中文，例如 branch / 冲突 / stage",
        value: query,
        onChange: (event) => setQuery(event.currentTarget.value),
        spellCheck: false,
      }),
      h("span", { className: "lzc-count" }, `${total} 条`),
    ),
    groups.length === 0
      ? h("div", { className: "lzc-empty" }, "没有匹配的术语，换个关键词试试。")
      : groups.map((group) =>
          h(
            "section",
            { className: "lzc-group", key: group.title },
            h("h2", null, group.title),
            group.items.map((item) =>
              h(
                "div",
                { className: "lzc-row", key: item.en },
                h("span", { className: "lzc-en" }, item.en),
                h("span", { className: "lzc-zh" }, item.zh),
                h("span", { className: "lzc-note" }, item.note || ""),
              ),
            ),
          ),
        ),
    h(
      "ul",
      { className: "lzc-facts" },
      PLUGIN_FACTS.map((fact) => h("li", { key: fact }, fact)),
    ),
  );
}

// ---------------------------------------------------------------- 插件入口

// 调试钩子（仅用于本地排查，不影响插件行为）
try {
  window.__lzc = { applyPreferredLanguage, ensureI18n, findHostI18n, state, startDomFallback, withTimeout };
} catch {
  /* 忽略 */
}

mark("entry", new Date().toISOString());

export default definePluginRenderer(() => {
  mark("define", "ok");
  ensureCss();
  return {
    register(reg) {
      mark("register", "called");
      if (reg && reg.log) pluginLog = reg.log;
      reg.provide("toolbar.right", () => h(LanguageToggle, null), { mode: "append", order: 10 });
      reg.provide("page:lore-zh-cn-glossary", () => h(GlossaryPage, null), {
        nav: {
          scope: "repository-tabs",
          label: "中文术语",
          icon: "InfoCircleIcon",
          priority: 40,
          description: "版本控制术语中英对照（汉化插件）",
        },
      });
      mark("register", "provided 2");
      // 兜底：即使宿主从不调用 activate（或在很久以后才调用），注册完也先把界面直译过来。
      if (state.enabled) {
        setTimeout(() => {
          try {
            startDomFallback(pluginLog);
          } catch (error) {
            pluginLog.warn(`${LOG_PREFIX} DOM 兜底启动失败：${error && error.message}`);
          }
        }, 0);
      }
    },
    activate(ctx) {
      mark("activate", "called");
      if (ctx && ctx.log) pluginLog = ctx.log;
      pluginLog.info(`${LOG_PREFIX} activate: enabled=${state.enabled}`);
      void applyPreferredLanguage(pluginLog);
    },
    deactivate() {
      stopDomFallback();
    },
  };
});
