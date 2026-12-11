/**
 * Notebook 侧的 v2.1 文档适配（不属于内核）
 *
 * `src/laupv2` 是纯 v2.1 内核，只认 `compileLaup` 与它自己的格声明；
 * 而 Notebook 的格模型是旧 v2 的（`[input]/[output]/[references]/%%lang` + 宿主变量池）。
 * 这一层就是两者之间的翻译，**只服务 notebook**，不汄染内核：
 *
 *   · 格切分与声明分类沿用 Notebook 的口径；
 *   · `[references]` 格 → reference.txt，宿主 variables → var.txt；
 *   · 一次调用内的编号、文献、变量交给 v2.1 的语义 pass；
 *   · 产物始终来自 v2.1 的 render/html.js，这里不复制任何排版逻辑。
 */

import { compileLaup } from "@/laupv2/index.js";
import { renderHtml } from "@/laupv2/render/html.js";

const CELLBREAK_START = /^[ \t]*\\cellbreak[ \t]*(?:=[ \t]*\[[ \t]*)?$/;
const LANG_DECL = /^\[([A-Za-z0-9+#-]{1,16})\]$/;

/** 格内声明 → 栏位（不是代码格） */
const PANE_DECLS = new Map([
  ["input", "input"],
  ["output", "output"],
  ["references", "references"],
]);

/** 旧版 [var] 变量格：v2 已移除，这里只把声明行剥掉，正文按普通 Laup 处理 */
const RESERVED_DECLS = new Set(["var"]);

function stripMagic(source) {
  return String(source).replace(/^[ \t]*%%[A-Za-z0-9_+#.-]{1,24}[ \t]*\r?\n?/, "");
}

function classifyCell(source) {
  const text = String(source ?? "").replace(/\r\n?/g, "\n");
  const firstLine = text.split("\n")[0] ?? "";
  const head = firstLine.trim();

  const magic = /^%%([A-Za-z0-9_+#.-]{1,24})\b/.exec(head);
  if (magic) {
    return { type: "code", lang: magic[1].toLowerCase(), source: text, body: stripMagic(text) };
  }

  const declared = LANG_DECL.exec(head);
  if (declared) {
    const name = declared[1].toLowerCase();
    const body = text.slice(firstLine.length).replace(/^\n/, "");

    if (RESERVED_DECLS.has(name)) {
      return { type: "laup", source: body, body, reservedDecl: name };
    }
    if (PANE_DECLS.has(name)) {
      return { type: "laup", pane: PANE_DECLS.get(name), source: text, body };
    }
    // [cpp] / [python] … 展示型代码格
    return { type: "code", pane: null, lang: name, source: text, body };
  }

  return { type: "laup", source: text };
}

/**
 * 拆格：字符串按 `\cellbreak` 切；数组直接按宿主给的 type/source。
 * @param {string|Array<{type:'laup'|'code', source:string, lang?:string}>} source
 */
export function parseCells(source) {
  if (Array.isArray(source)) {
    return source.map((cell) => {
      const text = String(cell.source ?? "");
      if (cell.type === "laup") return { ...classifyCell(text), sourceType: "laup" };
      if (cell.type !== "code") throw new TypeError(`未知的格类型：${cell.type}`);
      const firstLine = text.split(/\r\n?|\n/, 1)[0];
      const magic = /^%%([A-Za-z0-9_+#.-]{1,24})\b/.exec(firstLine.trim());
      const lang = magic ? magic[1].toLowerCase() : cell.lang || "python";
      return {
        type: "code",
        sourceType: "code",
        pane: null,
        lang,
        source: text,
        body: magic ? stripMagic(text) : text,
      };
    });
  }

  const lines = String(source ?? "").replace(/\r\n?/g, "\n").split("\n");
  const groups = [[]];
  let skippingBreak = false;
  let fence = null;

  for (const line of lines) {
    if (skippingBreak) {
      if (/^[ \t]*\][ \t]*$/.test(line)) skippingBreak = false;
      continue;
    }

    const open = /^[ \t]{0,3}(`{3,}|~{3,})/.exec(line);
    const close = /^[ \t]{0,3}(`{3,}|~{3,})[ \t]*$/.exec(line);
    if (fence) {
      if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
      groups[groups.length - 1].push(line);
      continue;
    }
    if (open) {
      fence = open[1];
      groups[groups.length - 1].push(line);
      continue;
    }

    if (CELLBREAK_START.test(line)) {
      skippingBreak = /\[[ \t]*$/.test(line);
      groups.push([]);
      continue;
    }
    groups[groups.length - 1].push(line);
  }

  return groups
    .map((group) => group.join("\n").replace(/^\n+|\n+$/g, ""))
    .filter((text) => text.trim() !== "")
    .map(classifyCell);
}

/** 参考文献格 → 条目数组（一行一条，空行忽略） */
export function readReferenceCell(cell) {
  if (!cell) return [];
  if (Array.isArray(cell.entries)) return cell.entries.map((line) => String(line).trim()).filter(Boolean);
  return String(cell.body ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

// ── 翻译：宿主 variables → var.txt ────────────────────────────────────
function varTxtFrom(variables) {
  if (!variables || typeof variables !== "object") return "";
  const lines = [];
  for (const [key, value] of Object.entries(variables)) {
    if (value == null) continue;
    const text =
      typeof value === "string"
        ? value
        : typeof value === "object"
          ? JSON.stringify(value)
          : String(value);
    lines.push(`${key} = ${text.replace(/\r?\n/g, " ")}`);
  }
  return lines.join("\n");
}

/** 把所有格拼成一篇 v2.1 文档源码（参考文献格不参与排版） */
function docSourceFrom(cells) {
  const parts = [];
  for (const cell of cells) {
    if (cell.pane === "references") continue;
    if (cell.type === "code") {
      parts.push(`[code]\n${String(cell.body ?? "").replace(/\s+$/, "")}`);
    } else {
      parts.push(String(cell.source ?? "").replace(/\s+$/, ""));
    }
  }
  return parts.join("\n\\cellbreak\n");
}

/** v2.1 产物外面有一层 <article class="laup-doc">，旧接口给的是片段 */
function stripArticle(html) {
  return String(html ?? "")
    .replace(/^\s*<article class="laup-doc">\s*/, "")
    .replace(/\s*<\/article>\s*$/, "");
}

/** 关掉文献列表：v2.1 默认在文末汇总，非展示格要把它剥掉 */
function stripReferencesSection(html) {
  return String(html).replace(/<section class="laup-references">[\s\S]*?<\/section>/, "");
}

/**
 * 渲染一份 Notebook 源码（单格或整篇）。
 *
 * @param {string|Array<{type:'laup'|'code', source:string, lang?:string}>} source
 * @param {{
 *   variables?: Record<string, unknown>,
 *   referencePool?: string[],
 *   showReferences?: boolean,
 *   codeLang?: string,
 *   varTxt?: string,
 *   includeTxt?: string,
 * }} [options]
 * @returns {{ html: string, diagnostics: Array<object> }}
 */
export function typesetCells(source, options = {}) {
  const cells = parseCells(source);

  // 宿主给了全局文献池（工程级 reference.txt + 所有 [references] 格）就直接用，
  // 不再把本格条目重复算一遍；没给才退回本格自收集。
  const refs = Array.isArray(options.referencePool)
    ? [...options.referencePool]
    : cells.filter((cell) => cell.pane === "references").flatMap((cell) => readReferenceCell(cell));

  // 工程级 var.txt 在前，宿主运行作用域在后（同名时运行期变量优先）
  const varTxt = [options.varTxt, varTxtFrom(options.variables)]
    .filter((text) => typeof text === "string" && text.trim())
    .join("\n");

  const firstCode = cells.find((cell) => cell.type === "code" && cell.lang);
  const codeLang = options.codeLang || firstCode?.lang || "text";

  const docSource = docSourceFrom(cells);

  // 纯 [references] 格（或工程级 reference.txt 的汇总格）：正文为空，只排版文献列表
  if (!docSource.trim()) {
    if (!refs.length || options.showReferences === false) return { html: "", diagnostics: [] };
    const only = compileLaup({
      source: "",
      configTxt: `code.lang = ${codeLang}`,
      varTxt,
      referenceTxt: refs.join("\n"),
      includeTxt: options.includeTxt || "",
    });
    return {
      html: stripArticle(renderHtml(only.ast, { cellActions: false })),
      diagnostics: only.diagnostics || [],
    };
  }

  const compiled = compileLaup({
    source: docSource,
    configTxt: `code.lang = ${codeLang}`,
    varTxt,
    referenceTxt: refs.join("\n"),
    includeTxt: options.includeTxt || "",
  });

  let html = stripArticle(
    renderHtml(compiled.ast, {
      // 站点自己的界面里不出现格内「运行」按钮（运行由 Notebook 工具条负责）
      cellActions: false,
    }),
  );

  if (options.showReferences === false) html = stripReferencesSection(html);

  return { html, diagnostics: compiled.diagnostics || [] };
}
