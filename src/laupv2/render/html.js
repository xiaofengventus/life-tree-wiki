// 下面两份文件已完全对齐 laupv2.1 的全部语义期 AST 节点
// （含 Code 的 runnable: true/false 区分、ExecOutput、Sample、Todo、
// Card、TreeEmbed、Equation、EqRef、Cite、Footnotes、References、Toc、
// Env 以及 XSS 转义安全策略）。











/**
 * Laup v2.1 —— HTML 渲染器 (Stage 6: HTML Target Renderer)
 *
 * 特点：
 *   1. 纯函数、零 DOM 依赖（Node 服务端与浏览器 Vue 端通用）
 *   2. 严格 XSS 转义，禁止原始 HTML 注入
 *   3. 区分 可执行代码格 ([code], runnable: true) 与 静态展示代码 ([cpp] / ```cpp)
 *   4. 数学公式保留标准语义属性 (data-tex)，方便前端挂载 KaTeX / MathJax 渲染
 *   5. 所有样式全部通过 CSS 类名与 CSS 变量外置到 laup2.1.css
 */

import { walk, plainText } from "../ast.js";

const ESCAPE_MAP = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(str) {
  return String(str ?? "").replace(/[&<>"']/g, (ch) => ESCAPE_MAP[ch]);
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/\r?\n/g, " ");
}

/**
 * 清理颜色值，防止通过 style="color:..." 注入分号或表达式
 */
function sanitizeColor(val) {
  const s = String(val ?? "").trim();
  if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s)) return s;
  if (/^[a-zA-Z]{1,32}$/.test(s)) return s;
  return "";
}

/**
 * 清理链接 / 图片地址：拦掉 javascript:、data:text/html 这类可执行协议。
 * 空地址退化成占位，不让 XSS 从 Markdown 语法进来。
 */
function sanitizeUrl(val, { image = false } = {}) {
  const s = String(val ?? "").trim();
  if (!s) return image ? "" : "#";
  if (/^(?:javascript|vbscript|file|data:text\/html)/i.test(s)) return image ? "" : "#";
  if (image && /^data:/i.test(s) && !/^data:image\//i.test(s)) return "";
  return s;
}

/**
 * 收集文档内所有 Heading 用于渲染 \toc 目录
 */
export function collectHeadings(docNode) {
  const list = [];
  walk(docNode, (node) => {
    if (node.type === "Heading") {
      list.push({
        level: node.attrs?.level || 1,
        id: node.attrs?.id || "",
        title: plainText(node).trim(),
      });
    }
  });
  return list;
}

/**
 * 渲染整篇语义期 AST 为 HTML 字符串
 *
 * @param {import('../ast.js').AstNode} docNode - semantic.js 产出的语义期 AST
 * @param {object} [options]
 * @param {string} [options.className="laup-doc"] - 根容器类名
 * @param {(tex: string, display: boolean) => string} [options.renderMath] - 可选服务端/同步 KaTeX 渲染钩子
 * @param {(node: object, ctx: object) => string|null} [options.renderPlugin] - 可选扩展包组件渲染钩子（如 plotly）
 * @param {Array<{level:number,id:string,title:string}>} [options.headings] - 分格渲染时传入整篇标题表，保证 \toc 不只剩本格
 * @param {boolean} [options.cellActions=true] - 是否输出格内「▶ 运行」按钮（分格卡片由外壳提供按钮时置 false）
 * @returns {string}
 */
export function renderHtml(docNode, options = {}) {
  const {
    className = "laup-doc",
    renderMath = null,
    renderPlugin = null,
    headings: headingsOverride = null,
    cellActions = true,
  } = options;

  const headings = Array.isArray(headingsOverride) ? headingsOverride : collectHeadings(docNode);
  let runnableCellIdx = 0;

  function renderChildren(children) {
    if (!Array.isArray(children) || children.length === 0) return "";
    return children.map(renderNode).join("");
  }

  function renderMathHtml(tex, display) {
    if (typeof renderMath === "function") {
      return renderMath(tex, display);
    }
    const safeTex = escapeAttr(tex);
    const body = escapeHtml(display ? `$$${tex}$$` : `$${tex}$`);
    return display
      ? `<div class="laup-math laup-math-display" data-tex="${safeTex}">${body}</div>`
      : `<span class="laup-math laup-math-inline" data-tex="${safeTex}">${body}</span>`;
  }

  function renderToc() {
    if (headings.length === 0) {
      return `<nav class="laup-toc laup-toc-empty">暂无目录</nav>`;
    }
    const items = headings
      .map(
        (h) =>
          `<li class="laup-toc-item laup-toc-l${h.level}"><a href="#${escapeAttr(h.id)}">${escapeHtml(h.title)}</a></li>`
      )
      .join("");
    return `<nav class="laup-toc"><div class="laup-toc-title">目录</div><ul class="laup-toc-list">${items}</ul></nav>`;
  }

  function renderNode(node) {
    if (!node) return "";
    const attrs = node.attrs || {};

    // 允许外部扩展包（如 std/plotly-vue）优先接管渲染
    if (typeof renderPlugin === "function") {
      const custom = renderPlugin(node, { renderChildren, escapeHtml, escapeAttr });
      if (typeof custom === "string") return custom;
    }

    switch (node.type) {
      case "Doc":
        return `<article class="${escapeAttr(className)}">${renderChildren(node.children)}</article>`;

      // ── 块级节点 ──────────────────────────────────────────────────────────
      case "Heading": {
        const level = Math.min(6, Math.max(1, Number(attrs.level) || 1));
        const idAttr = attrs.id ? ` id="${escapeAttr(attrs.id)}"` : "";
        return `<h${level} class="laup-heading laup-h${level}"${idAttr}>${renderChildren(node.children)}</h${level}>`;
      }

      case "Para":
        return `<p class="laup-para">${renderChildren(node.children)}</p>`;

      case "List": {
        const tag = attrs.ordered ? "ol" : "ul";
        const startAttr =
          attrs.ordered && attrs.start && attrs.start !== 1
            ? ` start="${Number(attrs.start)}"`
            : "";
        return `<${tag} class="laup-list"${startAttr}>${renderChildren(node.children)}</${tag}>`;
      }

      case "Item":
        return `<li class="laup-list-item">${renderChildren(node.children)}</li>`;

      case "Quote":
        return `<blockquote class="laup-quote">${renderChildren(node.children)}</blockquote>`;

      case "Center":
        return `<div class="laup-center">${renderChildren(node.children)}</div>`;

      case "Hr":
        return `<hr class="laup-hr" />`;

      case "Code": {
        const lang = escapeAttr(attrs.lang || "text");
        const codeHtml = escapeHtml(attrs.value || "");
        const isRunnable = Boolean(attrs.runnable);

        if (isRunnable) {
          const cellIndex = runnableCellIdx++;
          const runButton = cellActions
            ? `<button type="button" class="laup-run-btn" data-action="run-cell" data-cell-index="${cellIndex}">▶ 运行</button>`
            : "";
          return [
            `<div class="laup-code-block laup-code-runnable" data-lang="${lang}" data-cell-index="${cellIndex}">`,
            `<div class="laup-code-header">`,
            `<span class="laup-code-lang">${escapeHtml(attrs.lang || "code")}</span>`,
            runButton,
            `</div>`,
            `<pre class="laup-pre"><code class="language-${lang}">${codeHtml}</code></pre>`,
            `</div>`,
          ].join("");
        }

        return [
          `<div class="laup-code-block laup-code-static" data-lang="${lang}">`,
          attrs.lang ? `<div class="laup-code-badge">${escapeHtml(attrs.lang)}</div>` : "",
          `<pre class="laup-pre"><code class="language-${lang}">${codeHtml}</code></pre>`,
          `</div>`,
        ].join("");
      }

      case "ExecOutput": {
        const meta = escapeHtml(attrs.rawMeta || "output");
        return [
          `<div class="laup-exec-output">`,
          `<div class="laup-exec-output-header">运行输出 · <span>${meta}</span></div>`,
          `<div class="laup-exec-output-body">${renderChildren(node.children)}</div>`,
          `</div>`,
        ].join("");
      }

      case "Sample": {
        const panes = Array.isArray(attrs.panes) ? attrs.panes : [];
        const panesHtml = panes
          .map((p) => {
            const label = p.kind === "input" ? "输入 (Input)" : "输出 (Output)";
            return [
              `<div class="laup-sample-pane laup-sample-${escapeAttr(p.kind)}">`,
              `<div class="laup-sample-label">${label}</div>`,
              `<pre class="laup-sample-pre">${escapeHtml(p.value || "")}</pre>`,
              `</div>`,
            ].join("");
          })
          .join("");
        return `<div class="laup-sample">${panesHtml}</div>`;
      }

      case "Math":
        return renderMathHtml(attrs.tex || "", Boolean(attrs.display));

      case "Equation": {
        const num = attrs.number != null ? `(${attrs.number})` : "";
        const idAttr = attrs.id ? ` id="${escapeAttr(attrs.id)}"` : "";
        return [
          `<div class="laup-equation"${idAttr}>`,
          `<div class="laup-equation-body">${renderMathHtml(attrs.tex || "", true)}</div>`,
          `<div class="laup-equation-number">${escapeHtml(num)}</div>`,
          `</div>`,
        ].join("");
      }

      case "Image": {
        const src = escapeAttr(sanitizeUrl(attrs.src, { image: true }));
        const alt = escapeAttr(attrs.alt || "");
        const title = attrs.title ? ` title="${escapeAttr(attrs.title)}"` : "";
        // 独占一段的块级图由解析器补 caption；行内图不带图注，保持行内排版
        const caption = attrs.caption || "";
        if (!src) return "";
        if (caption) {
          return `<figure class="laup-figure"><img class="laup-img" src="${src}" alt="${alt}"${title} /><figcaption class="laup-figcaption">${escapeHtml(caption)}</figcaption></figure>`;
        }
        return `<img class="laup-img" src="${src}" alt="${alt}"${title} />`;
      }

      case "Cover": {
        const src = escapeAttr(sanitizeUrl(attrs.src, { image: true }));
        const cap = attrs.caption ? `<div class="laup-cover-caption">${escapeHtml(attrs.caption)}</div>` : "";
        if (!src) return "";
        return `<div class="laup-cover"><img src="${src}" alt="${escapeAttr(attrs.caption || "cover")}" />${cap}</div>`;
      }

      case "Table": {
        const aligns = Array.isArray(attrs.align) ? attrs.align : String(attrs.align || "").split("");
        const ths = (attrs.head || [])
          .map((cell, idx) => {
            const align = aligns[idx] ? ` style="text-align:${aligns[idx]}"` : "";
            return `<th${align}>${Array.isArray(cell) ? renderChildren(cell) : escapeHtml(cell)}</th>`;
          })
          .join("");
        const trs = (attrs.rows || [])
          .map((row) => {
            const tds = row
              .map((cell, idx) => {
                const align = aligns[idx] ? ` style="text-align:${aligns[idx]}"` : "";
                return `<td${align}>${Array.isArray(cell) ? renderChildren(cell) : escapeHtml(cell)}</td>`;
              })
              .join("");
            return `<tr>${tds}</tr>`;
          })
          .join("");
        const cap = attrs.caption ? `<caption>${escapeHtml(attrs.caption)}</caption>` : "";
        return `<div class="laup-table-wrap"><table class="laup-table">${cap}<thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
      }

      case "Toc":
        return renderToc();

      case "Todo": {
        const items = (attrs.items || [])
          .map(
            (it) =>
              `<li class="laup-todo-item ${it.done ? "is-done" : ""}"><input type="checkbox" disabled ${it.done ? "checked" : ""} /><span>${escapeHtml(it.text || "")}</span></li>`
          )
          .join("");
        return `<ul class="laup-todo">${items}</ul>`;
      }

      case "Card": {
        const color = sanitizeColor(attrs.color) || "#0284c7";
        const titleHtml = Array.isArray(attrs.name) ? renderChildren(attrs.name) : escapeHtml(attrs.name || "分类卡片");
        const rowsHtml = (attrs.rows || [])
          .map(
            (r) =>
              `<div class="laup-card-row"><span class="laup-card-label">${escapeHtml(r.label)}</span><span class="laup-card-value">${renderChildren(r.value)}</span></div>`
          )
          .join("");
        return [
          `<div class="laup-card" style="--card-accent:${color}">`,
          `<div class="laup-card-header">${titleHtml}</div>`,
          `<div class="laup-card-body">${rowsHtml}</div>`,
          `</div>`,
        ].join("");
      }

      case "TreeEmbed": {
        const id = escapeAttr(attrs.id || "");
        const title = escapeHtml(attrs.title || attrs.id || "查看研究树");
        return `<div class="laup-tree-embed"><a class="laup-tree-link" href="/life-tree/${id}">🌿 ${title}</a></div>`;
      }

      case "Env": {
        const envName = escapeAttr(attrs.name || "env");
        const tone = attrs.tone && attrs.tone !== attrs.name ? ` laup-env-${escapeAttr(attrs.tone)}` : "";
        if (attrs.mode === "raw") {
          return `<pre class="laup-env laup-env-raw laup-env-${envName}${tone}">${escapeHtml(attrs.value || "")}</pre>`;
        }
        return `<div class="laup-env laup-env-${envName}${tone}">${renderChildren(node.children)}</div>`;
      }

      case "Broken":
        return `<span class="laup-broken" title="${escapeAttr(attrs.message || "")}">⚠ ${escapeHtml(attrs.message || "语法错误")}</span>`;

      case "Footnotes": {
        const items = Array.isArray(node.children) ? node.children : [];
        if (items.length === 0) return "";
        const listHtml = items
          .map(
            (fn) =>
              `<li id="fn-${fn.number}" class="laup-footnote-item">${renderChildren(fn.children)} <a class="laup-footnote-back" href="#fnref-${fn.number}">↩</a></li>`
          )
          .join("");
        return `<section class="laup-footnotes"><hr class="laup-hr" /><ol class="laup-footnotes-list">${listHtml}</ol></section>`;
      }

      case "References": {
        const entries = Array.isArray(attrs.entries) ? attrs.entries : [];
        if (entries.length === 0) return "";
        const listHtml = entries
          .map((entry, idx) => `<li id="ref-${idx + 1}" class="laup-ref-item">${escapeHtml(entry)}</li>`)
          .join("");
        return `<section class="laup-references"><h2 class="laup-references-title">参考文献</h2><ol class="laup-references-list">${listHtml}</ol></section>`;
      }

      // ── 行内节点 ──────────────────────────────────────────────────────────
      case "Text":
        return escapeHtml(attrs.value || "");

      case "Strong":
        return `<strong>${renderChildren(node.children)}</strong>`;

      case "Em":
        return `<em>${renderChildren(node.children)}</em>`;

      case "Del":
        return `<del>${renderChildren(node.children)}</del>`;

      case "Underline":
        return `<u>${renderChildren(node.children)}</u>`;

      case "CodeInline":
        return `<code class="laup-code-inline">${escapeHtml(attrs.value || "")}</code>`;

      case "Link": {
        const href = escapeAttr(sanitizeUrl(attrs.href));
        const title = attrs.title ? ` title="${escapeAttr(attrs.title)}"` : "";
        return `<a class="laup-link" href="${href}" target="_blank" rel="noopener noreferrer"${title}>${renderChildren(node.children)}</a>`;
      }

      case "Color": {
        const styles = [];
        const fg = sanitizeColor(attrs.color);
        const bg = sanitizeColor(attrs.bg);
        if (fg) styles.push(`color:${fg}`);
        if (bg) styles.push(`background-color:${bg};padding:0 4px;border-radius:3px`);
        const styleAttr = styles.length ? ` style="${styles.join(";")}"` : "";
        return `<span class="laup-color"${styleAttr}>${renderChildren(node.children)}</span>`;
      }

      case "Size": {
        const px = Math.min(72, Math.max(8, Number(attrs.size) || 14));
        return `<span class="laup-size" style="font-size:${px}px">${renderChildren(node.children)}</span>`;
      }

      case "Break":
        return `<br />`;

      case "FootnoteRef": {
        const num = attrs.number ?? "?";
        return `<sup id="fnref-${num}" class="laup-footnote-ref"><a href="#fn-${num}">[${num}]</a></sup>`;
      }

      case "EqRef": {
        const num = attrs.number != null ? `(${attrs.number})` : `(?)`;
        const href = attrs.id ? `#${escapeAttr(attrs.id)}` : "#";
        return `<a class="laup-eqref" href="${href}">${escapeHtml(num)}</a>`;
      }

      case "Cite": {
        const nums = Array.isArray(attrs.numbers) && attrs.numbers.length ? attrs.numbers : attrs.ids || [];
        if (nums.length === 0) return "";
        const links = nums
          .map((n) => `<a href="#ref-${escapeAttr(n)}">${escapeHtml(n)}</a>`)
          .join(", ");
        return `<sup class="laup-cite">[${links}]</sup>`;
      }

      case "Var":
        return `<span class="laup-var-unresolved">{{${escapeHtml(attrs.name || "")}}}</span>`;

      default:
        return renderChildren(node.children);
    }
  }

  return renderNode(docNode);
}