/**
 * Laup v2.1 —— 源码往返导出器 (export.js)
 *
 * 导出 API：
 *   - exportSource(sourceOrAst, options) : 将 AST（或源码）规范化导出为标准 Laup 文本（幂等）
 *   - exportCells(source, options)       : 整篇 Notebook 按 \cellbreak 逐格规范化导出
 */

import { compileLaup, parseConfigTxt } from "./index.js";
import { extractHeaderIncludes } from "./packageLoader.js";
import { splitCells } from "./cells.js";

/** 行内纯文本导出时需反斜杠转义的元字符（避免再次 parse 时被误识别） */
function escapeInlineText(text) {
  return String(text ?? "").replace(/([\\*`$_#\[\]{}|~])/g, "\\$1");
}

function serializeInlineNodes(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) return "";
  return nodes.map(serializeInlineNode).join("");
}

function serializeInlineNode(node) {
  if (!node) return "";
  const attrs = node.attrs || {};

  switch (node.type) {
    case "Text":
      return escapeInlineText(attrs.value || "");
    case "Strong":
      return `**${serializeInlineNodes(node.children)}**`;
    case "Em":
      return `*${serializeInlineNodes(node.children)}*`;
    case "Del":
      return `~~${serializeInlineNodes(node.children)}~~`;
    case "Underline":
      return `\\underline{${serializeInlineNodes(node.children)}}`;
    case "CodeInline":
      return `\`${attrs.value || ""}\``;
    case "Math":
      return `$${attrs.tex || ""}$`;
    case "Link": {
      const label = serializeInlineNodes(node.children);
      return `[${label}](${attrs.href || ""})`;
    }
    case "Image":
      return `![${escapeInlineText(attrs.alt || "")}](${attrs.src || ""})`;
    case "Color":
      if (attrs.bg) {
        return `\\colorbox{${attrs.bg}}{${serializeInlineNodes(node.children)}}`;
      }
      return `\\textcolor{${attrs.color || "inherit"}}{${serializeInlineNodes(node.children)}}`;
    case "Size":
      return `\\fontsize{${attrs.size || 14}}{${serializeInlineNodes(node.children)}}`;
    case "Break":
      return `\\\n`;
    case "FootnoteRef":
      return `\\footnote{${serializeInlineNodes(node.children)}}`;
    case "EqRef":
      return `\\eqref{${attrs.id || ""}}`;
    case "Cite":
      return `\\cite{${(attrs.ids || []).join(",")}}`;
    case "Var":
      return `{{${attrs.name || ""}}}`;
    case "Broken":
      return attrs.src || "";
    default:
      return serializeInlineNodes(node.children);
  }
}

function serializeBlockNode(node) {
  if (!node) return "";
  const attrs = node.attrs || {};

  switch (node.type) {
    case "Doc":
      return (node.children || [])
        .map(serializeBlockNode)
        .filter((s) => s !== "")
        .join("\n\n");

    case "Heading": {
      const hashes = "#".repeat(Math.min(6, Math.max(1, Number(attrs.level) || 1)));
      return `${hashes} ${serializeInlineNodes(node.children)}`;
    }

    case "Para":
      return serializeInlineNodes(node.children);

    case "Hr":
      return "---";

    case "Toc":
      return "\\toc";

    case "List": {
      const items = node.children || [];
      return items
        .map((item, idx) => {
          const prefix = attrs.ordered ? `${(attrs.start || 1) + idx}. ` : "- ";
          const inner = (item.children || []).map(serializeBlockNode).join("\n  ");
          return `${prefix}${inner}`;
        })
        .join("\n");
    }

    case "Quote": {
      const inner = (node.children || []).map(serializeBlockNode).join("\n");
      return inner
        .split("\n")
        .map((line) => (line ? `> ${line}` : ">"))
        .join("\n");
    }

    case "Center": {
      const inner = (node.children || []).map(serializeBlockNode).join("\n\n");
      return `\\begin{center}\n${inner}\n\\end{center}`;
    }

    case "Code": {
      const lang = attrs.lang || "";
      return `\`\`\`${lang}\n${attrs.value || ""}\n\`\`\``;
    }

    case "Math":
      return attrs.display ? `$$\n${attrs.tex || ""}\n$$` : `$${attrs.tex || ""}$`;

    case "Equation":
      return `\\begin{equation}{${attrs.id || ""}}\n${attrs.tex || ""}\n\\end{equation}`;

    case "Image":
      return `![${escapeInlineText(attrs.alt || attrs.caption || "")}](${attrs.src || ""})`;

    case "Table": {
      const head = attrs.head || [];
      const rows = attrs.rows || [];
      const aligns = String(attrs.align || "").split("");
      const fmtCell = (c) => (Array.isArray(c) ? serializeInlineNodes(c) : escapeInlineText(c));

      const headLine = `| ${head.map(fmtCell).join(" | ")} |`;
      const sepLine = `| ${head
        .map((_, i) => {
          const a = aligns[i];
          if (a === "center") return ":---:";
          if (a === "right") return "---:";
          if (a === "left") return ":---";
          return "---";
        })
        .join(" | ")} |`;
      const bodyLines = rows.map((r) => `| ${r.map(fmtCell).join(" | ")} |`);
      return [headLine, sepLine, ...bodyLines].join("\n");
    }

    case "Todo": {
      const lines = (attrs.items || []).map((it) => {
        const mark = it.done ? "x" : " ";
        const textLines = String(it.text || "").split("\n");
        const first = `- [${mark}] ${textLines[0]}`;
        const rest = textLines.slice(1).map((l) => `  ${l}`);
        return [first, ...rest].join("\n");
      });
      return `\\begin{todo}\n${lines.join("\n")}\n\\end{todo}`;
    }

    case "Card": {
      const title = Array.isArray(attrs.name) ? serializeInlineNodes(attrs.name) : attrs.name || "分类卡片";
      const color = attrs.color || "skyblue";
      const rowLines = (attrs.rows || []).map(
        (r) => `${r.label} ${serializeInlineNodes(r.value)}`
      );
      return [
        "\\begin{card}",
        `[name ${title}]`,
        `[color ${color}]`,
        ...rowLines,
        "\\end{card}",
      ].join("\n");
    }

    case "TreeEmbed": {
      const lines = ["\\begin{tree}", attrs.id || ""];
      if (attrs.title) lines.push(attrs.title);
      lines.push("\\end{tree}");
      return lines.join("\n");
    }

    case "Env": {
      const name = attrs.name || "stay";
      if (attrs.mode === "raw") {
        return `\\begin{${name}}\n${attrs.value || ""}\n\\end{${name}}`;
      }
      const inner = (node.children || []).map(serializeBlockNode).join("\n\n");
      return `\\begin{${name}}\n${inner}\n\\end{${name}}`;
    }

    case "Footnotes":
    case "References":
      // 语义期自动汇总节点，导出源码时不重复写回正文
      return "";

    case "Broken":
      return attrs.src || "";

    default:
      return serializeInlineNodes(node.children);
  }
}

/**
 * 导出单篇文档（或语法期 AST）为规范化 Laup 源码
 * 注意：传入源码时使用 syntaxAst 导出，保留原始 {{var}} 占位符（不把变量值写死）
 *
 * @param {string|import('./ast.js').AstNode} sourceOrAst
 * @param {object} [options]
 * @returns {string}
 */
export function exportSource(sourceOrAst, options = {}) {
  if (typeof sourceOrAst === "string") {
    const { includes } = extractHeaderIncludes(sourceOrAst);
    const headerLines = includes.map((inc) =>
      inc.kind === "builtin" ? `\\include<${inc.target}>` : `\\include"${inc.target}"`
    );
    const compiled = compileLaup({ source: sourceOrAst, ...options });
    const bodyText = serializeBlockNode(compiled.syntaxAst);
    return [...headerLines, bodyText].filter(Boolean).join("\n\n");
  }

  return serializeBlockNode(sourceOrAst);
}

/**
 * 整篇 Notebook 逐格规范化导出（保留顶部 \include、各格首行类型声明与 \cellbreak 分隔）
 *
 * @param {string} source
 * @param {object} [options]
 * @returns {string}
 */
export function exportCells(source, options = {}) {
  const projectConfig = parseConfigTxt(options.configTxt || "");
  const { includes, bodySource, bodyStartLine } = extractHeaderIncludes(source);
  const headerPrefix = includes
    .map((inc) => (inc.kind === "builtin" ? `\\include<${inc.target}>` : `\\include"${inc.target}"`))
    .join("\n");

  const cells = splitCells(bodySource, bodyStartLine, projectConfig);

  const exportedBlocks = cells.map((cell) => {
    if (cell.kind === "code") {
      return `[code]\n${cell.body}`;
    }
    if (cell.kind === "luap-code") {
      return `[${cell.lang}]\n${cell.body}`;
    }
    if (cell.kind === "exec-output") {
      const meta = cell.rawMeta ? ` ${cell.rawMeta}` : "";
      return `[code . output${meta}]\n${cell.body}`;
    }
    if (cell.kind === "sample") {
      return cell.panes.map((p) => `[${p.kind}]\n${p.value}`).join("\n\\cellbreak\n");
    }
    // 标准 luap 格走语法期 AST 规范化序列化
    const compiled = compileLaup({
      source: cell.body,
      ...options,
      // 头部声明已提取，合并原始 includes 保证格内扩展环境可用
      includeTxt: [
        options.includeTxt || "",
        ...includes.map((i) => (i.kind === "builtin" ? `\\include<${i.target}>` : `\\include"${i.target}"`)),
      ].join("\n"),
    });
    return serializeBlockNode(compiled.syntaxAst);
  });

  const bodyResult = exportedBlocks.join("\n\\cellbreak\n");
  return headerPrefix ? `${headerPrefix}\n\n${bodyResult}` : bodyResult;
}