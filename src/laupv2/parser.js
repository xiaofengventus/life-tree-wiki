import { N, withSpan } from "./ast.js";
import { ERROR_CODES, createDiagnostic } from "./diagnostics.js";
import { tokenizeInline } from "./lexer.js";

const COLOR_RE = /^(?:#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|[a-zA-Z]+)$/;

function isValidColor(val) {
  return COLOR_RE.test(String(val ?? "").trim());
}

// Markdown 列表项：`- ` / `* ` / `+ ` 与 `1. ` / `1) `
const UL_ITEM_RE = /^(\s*)([-*+])\s+(.*)$/;
const OL_ITEM_RE = /^(\s*)(\d+)[.)]\s+(.*)$/;

function matchListItem(line) {
  const ul = line.match(UL_ITEM_RE);
  if (ul) {
    return { indent: ul[1].length, ordered: false, start: null, content: ul[3] };
  }
  const ol = line.match(OL_ITEM_RE);
  if (ol) {
    return { indent: ol[1].length, ordered: true, start: Number(ol[2]), content: ol[3] };
  }
  return null;
}

/**
 * 解析一段 Markdown 列表（缩进 ≥ 2 空格的后续项自动成为上一项的子列表）
 * @returns {{ node: object, next: number }} next 指向列表之后的第一行
 */
function parseListBlock(lines, start, baseLine, registry, diagnostics) {
  const first = matchListItem(lines[start]);
  const baseIndent = first.indent;
  const ordered = first.ordered;
  const items = [];
  let i = start;

  while (i < lines.length) {
    const head = matchListItem(lines[i]);
    if (!head || head.indent !== baseIndent || head.ordered !== ordered) break;

    const itemStartLine = baseLine + i;
    const itemLines = [head.content];
    i += 1;

    while (i < lines.length) {
      const raw = lines[i];
      if (!raw.trim()) break;
      const nested = matchListItem(raw);
      if (nested) {
        if (nested.indent <= baseIndent) break;
        // 子列表整行保留缩进，交给 parseBlocks 递归
        itemLines.push(raw);
        i += 1;
        continue;
      }
      const indent = raw.match(/^\s*/)[0].length;
      if (indent > baseIndent) {
        // 缩进续行：剥掉基准缩进（至少两格），避免正文带着多余前导空格
        itemLines.push(raw.slice(Math.min(indent, baseIndent + 2)));
        i += 1;
        continue;
      }
      break;
    }

    items.push(N.item(parseBlocks(itemLines.join("\n"), itemStartLine, registry, diagnostics)));
  }

  return { node: N.list(ordered, ordered ? first.start : null, items), next: i };
}

/**
 * 将行内 Token 序列组装为行内 AST 节点数组
 */
export function parseInlineTokens(tokens, registry, diagnostics) {
  let idx = 0;

  function parseUntil(stopMarker = null) {
    const nodes = [];

    while (idx < tokens.length) {
      const tok = tokens[idx];

      if (tok.type === "DELIM" && tok.marker === stopMarker) {
        idx += 1;
        return { nodes, closed: true };
      }

      if (tok.type === "TEXT") {
        nodes.push(withSpan(N.text(tok.value), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "BREAK") {
        nodes.push(withSpan(N.br(), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "CODE_INLINE") {
        nodes.push(withSpan(N.codeInline(tok.value), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "MATH_INLINE") {
        nodes.push(withSpan(N.math(tok.tex, false), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "LINK") {
        const label = parseInlineText(tok.label ?? "", tok.span?.line ?? 1, registry, diagnostics);
        nodes.push(withSpan(N.link(tok.dest, label, tok.title || ""), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "IMAGE") {
        nodes.push(
          withSpan(
            N.image(tok.dest, { alt: tok.label || "", title: tok.title || "" }),
            tok.span
          )
        );
        idx += 1;
        continue;
      }

      if (tok.type === "VAR") {
        nodes.push(withSpan(N.varRef(tok.name), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "BROKEN") {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_ARG_UNCLOSED, tok.message, tok.span));
        nodes.push(withSpan(N.broken(tok.message, tok.src), tok.span));
        idx += 1;
        continue;
      }

      if (tok.type === "DELIM") {
        const marker = tok.marker;
        const startSpan = tok.span;
        idx += 1;
        const inner = parseUntil(marker);
        if (!inner.closed) {
          // 未闭合定界符退化为纯文本，不吞掉后续内容
          nodes.push(withSpan(N.text(marker), startSpan), ...inner.nodes);
        } else if (marker === "**") {
          nodes.push(withSpan(N.strong(inner.nodes), startSpan));
        } else if (marker === "*") {
          nodes.push(withSpan(N.em(inner.nodes), startSpan));
        } else if (marker === "~~") {
          nodes.push(withSpan(N.del(inner.nodes), startSpan));
        }
        continue;
      }

      if (tok.type === "COMMAND") {
        idx += 1;
        nodes.push(buildInlineCommandNode(tok, registry, diagnostics));
        continue;
      }

      idx += 1;
    }

    return { nodes, closed: false };
  }

  return parseUntil(null).nodes;
}

function parseInlineText(text, baseLine, registry, diagnostics) {
  const tokens = tokenizeInline(text, baseLine);
  return parseInlineTokens(tokens, registry, diagnostics);
}

function buildInlineCommandNode(tok, registry, diagnostics) {
  const { name, args, unclosed, span } = tok;
  const cmdDef = registry.commands.get(name);

  if (unclosed) {
    diagnostics.push(
      createDiagnostic("error", ERROR_CODES.E_ARG_UNCLOSED, `命令 \\${name} 参数花括号未闭合`, span)
    );
    return withSpan(N.broken(`命令 \\${name} 参数未闭合`, `\\${name}`), span);
  }

  if (!cmdDef) {
    const ownerPkg = registry.symbolOwner.get(`cmd:${name}`);
    if (ownerPkg) {
      diagnostics.push(
        createDiagnostic("error", ERROR_CODES.E_PKG_REQUIRED, `命令 \\${name} 需要先导入包 <${ownerPkg}>`, span)
      );
      return withSpan(N.broken(`需要导入包 <${ownerPkg}>`, `\\${name}`), span);
    }
    diagnostics.push(
      createDiagnostic("warning", ERROR_CODES.E_COMMAND_UNKNOWN, `未知命令 \\${name}`, span)
    );
    return withSpan(N.broken(`未知命令 \\${name}`, `\\${name}`), span);
  }

  // v2 的 XSS 策略：\raw{...} 保留源码并报错，绝不把原始 HTML 塞进渲染结果
  if (cmdDef.disabled) {
    diagnostics.push(
      createDiagnostic(
        "error",
        ERROR_CODES.E_RAW_DISABLED,
        `\\${name}{...} 已禁用：v2 出于 XSS 安全策略不渲染原始 HTML`,
        span
      )
    );
    return withSpan(N.broken(`\\${name}{...} 已禁用（原始 HTML 不允许渲染）`, `\\${name}`), span);
  }

  const expectedArgs = cmdDef.args || [];
  if (args.length < expectedArgs.length) {
    diagnostics.push(
      createDiagnostic("error", ERROR_CODES.E_ARG_MISSING, `命令 \\${name} 缺少参数`, span)
    );
    return withSpan(N.broken(`命令 \\${name} 缺少参数`, `\\${name}`), span);
  }

  const inline = (raw) => parseInlineText(raw, span?.line ?? 1, registry, diagnostics);

  switch (name) {
    case "textbf":
      return withSpan(N.strong(inline(args[0])), span);
    case "textit":
      return withSpan(N.em(inline(args[0])), span);
    case "underline":
      return withSpan(N.underline(inline(args[0])), span);
    case "sout":
      return withSpan(N.del(inline(args[0])), span);
    case "code":
      return withSpan(N.codeInline(args[0]), span);
    case "math":
      return withSpan(N.math(args[0], false), span);
    case "linebreak":
      return withSpan(N.br(), span);
    case "href":
      return withSpan(N.link(args[0].trim(), inline(args[1])), span);
    case "url":
      return withSpan(N.link(args[0].trim(), [N.text(args[0].trim())]), span);
    case "footnote":
      return withSpan(N.footnoteRef(inline(args[0])), span);
    case "eqref":
      return withSpan(N.eqRef(args[0].trim()), span);
    case "cite": {
      const ids = args[0]
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      return withSpan(N.cite(ids), span);
    }
    case "textcolor":
    case "fontcolor": {
      const c = args[0].trim();
      if (!isValidColor(c)) {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_COLOR, `非法颜色值: ${c}`, span));
        return withSpan(N.broken(`非法颜色: ${c}`, `\\${name}{${c}}`), span);
      }
      return withSpan(N.color(c, null, inline(args[1])), span);
    }
    case "colorbox": {
      const bg = args[0].trim();
      if (!isValidColor(bg)) {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_COLOR, `非法背景色: ${bg}`, span));
        return withSpan(N.broken(`非法背景色: ${bg}`, `\\colorbox{${bg}}`), span);
      }
      return withSpan(N.color(null, bg, inline(args[1])), span);
    }
    case "fontsize": {
      const num = Number(args[0].trim());
      if (!Number.isInteger(num) || num < 8 || num > 72) {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_SIZE, `字号必须在 8–72 之间: ${args[0]}`, span));
        return withSpan(N.broken(`字号越界: ${args[0]}`, `\\fontsize{${args[0]}}`), span);
      }
      return withSpan(N.size(num, inline(args[1])), span);
    }
    default:
      return withSpan(N.broken(`未实现的行内命令 \\${name}`, `\\${name}`), span);
  }
}

/**
 * 解析复合环境（todo / card / tree / items）
 */
function parseCustomEnv(envName, bodyLines, startLine, endLine, registry, diagnostics) {
  const span = [startLine, endLine];

  if (envName === "todo") {
    const items = [];
    for (const raw of bodyLines) {
      const m = raw.match(/^\s*[-*+]\s*\[([ xX])\]\s*(.*)$/);
      if (m) {
        items.push({ done: m[1].toLowerCase() === "x", text: m[2] });
      } else if (items.length > 0 && /^\s{2,}\S/.test(raw)) {
        items[items.length - 1].text += "\n" + raw.trim();
      }
    }
    return withSpan(N.todo(items), span);
  }

  if (envName === "card") {
    let nameNodes = [N.text("分类卡片")];
    let color = "skyblue";
    const rows = [];

    for (const raw of bodyLines) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const nameMatch = trimmed.match(/^\[name\s+(.+)\]$/i);
      if (nameMatch) {
        nameNodes = parseInlineText(nameMatch[1].trim(), startLine, registry, diagnostics);
        continue;
      }
      const colorMatch = trimmed.match(/^\[color\s+([^\]]+)\]$/i);
      if (colorMatch) {
        color = colorMatch[1].trim();
        continue;
      }
      // 整行方括号语法说明忽略
      if (/^\[.+\]$/.test(trimmed)) continue;

      const spaceIdx = trimmed.search(/\s+/);
      if (spaceIdx > 0) {
        const label = trimmed.slice(0, spaceIdx);
        const valRaw = trimmed.slice(spaceIdx).trim();
        rows.push({ label, value: parseInlineText(valRaw, startLine, registry, diagnostics) });
      }
    }
    return withSpan(N.card(nameNodes, color, rows), span);
  }

  if (envName === "tree") {
    const nonEmpty = bodyLines.map((l) => l.trim()).filter(Boolean);
    const id = (nonEmpty[0] || "").replace(/^https?:\/\/[^/]+\/life-tree\//, "").replace(/^\/life-tree\//, "");
    const title = nonEmpty[1] || "";
    return withSpan(N.treeEmbed(id, { title }), span);
  }

  return withSpan(N.env(envName, "raw", bodyLines.join("\n")), span);
}

/**
 * 解析单个标准 `luap` 文档格内部块级结构
 */
export function parseBlocks(text, baseLine, registry, diagnostics) {
  const lines = String(text ?? "").split(/\r?\n/);
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    const curLineNo = baseLine + i;

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. 水平分隔线 --- 或 \hr
    if (trimmed === "---" || trimmed === "\\hr") {
      blocks.push(withSpan(N.hr(), [curLineNo, curLineNo]));
      i += 1;
      continue;
    }

    // 2. 目录 \toc / \tableofcontents
    if (trimmed === "\\toc" || trimmed === "\\tableofcontents") {
      blocks.push(withSpan(N.toc(), [curLineNo, curLineNo]));
      i += 1;
      continue;
    }

    // 3. Markdown 标题 # ... ######
    const mdHeading = line.match(/^(#{1,6})\s+(.+)$/);
    if (mdHeading) {
      const level = mdHeading[1].length;
      const children = parseInlineText(mdHeading[2].trim(), curLineNo, registry, diagnostics);
      blocks.push(withSpan(N.heading(level, children), [curLineNo, curLineNo]));
      i += 1;
      continue;
    }

    // 4. LaTeX 标题 \h1{...} .. \h6{...}
    const texHeading = trimmed.match(/^\\h([1-6])\{(.+)\}$/);
    if (texHeading) {
      const level = Number(texHeading[1]);
      const children = parseInlineText(texHeading[2], curLineNo, registry, diagnostics);
      blocks.push(withSpan(N.heading(level, children), [curLineNo, curLineNo]));
      i += 1;
      continue;
    }

    // 5. 围栏代码块 ```lang
    const fenceMatch = line.match(/^```([a-zA-Z0-9_+-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || "";
      const codeLines = [];
      let j = i + 1;
      while (j < lines.length && lines[j].trim() !== "```") {
        codeLines.push(lines[j]);
        j += 1;
      }
      blocks.push(withSpan(N.code(lang, codeLines.join("\n")), [curLineNo, baseLine + Math.min(j, lines.length - 1)]));
      i = j + 1;
      continue;
    }

    // 6. 块级数学公式 $$ ... $$
    if (trimmed.startsWith("$$")) {
      if (trimmed.length > 4 && trimmed.endsWith("$$")) {
        blocks.push(withSpan(N.math(trimmed.slice(2, -2).trim(), true), [curLineNo, curLineNo]));
        i += 1;
        continue;
      }
      const mathLines = [trimmed.slice(2)];
      let j = i + 1;
      let closed = false;
      while (j < lines.length) {
        if (lines[j].trim().endsWith("$$")) {
          mathLines.push(lines[j].trim().slice(0, -2));
          closed = true;
          break;
        }
        mathLines.push(lines[j]);
        j += 1;
      }
      if (!closed) {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_MATH_UNCLOSED, "块级公式缺少结束 $$", { line: curLineNo, column: 1 }));
        blocks.push(withSpan(N.broken("块级公式缺少结束 $$", mathLines.join("\n")), [curLineNo, baseLine + lines.length - 1]));
        break;
      }
      blocks.push(withSpan(N.math(mathLines.join("\n").trim(), true), [curLineNo, baseLine + j]));
      i = j + 1;
      continue;
    }

    // 7. 环境块 \begin{name} ... \end{name}（支持同名深度嵌套）
    const beginMatch = trimmed.match(/^\\begin\{([a-zA-Z0-9_-]+)\}(?:\{([^}]*)\})?\s*$/);
    if (beginMatch) {
      const envName = beginMatch[1];
      const extraArg = beginMatch[2] || "";
      const envDef = registry.environments.get(envName);

      let depth = 1;
      let j = i + 1;
      const innerLines = [];
      const openRe = new RegExp(`^\\\\begin\\{${envName}\\}`);
      const closeRe = new RegExp(`^\\\\end\\{${envName}\\}\\s*$`);

      while (j < lines.length) {
        const t = lines[j].trim();
        if (openRe.test(t)) depth += 1;
        if (closeRe.test(t)) {
          depth -= 1;
          if (depth === 0) break;
        }
        innerLines.push(lines[j]);
        j += 1;
      }

      if (depth !== 0) {
        diagnostics.push(
          createDiagnostic("error", ERROR_CODES.E_ENV_UNCLOSED, `环境 \\begin{${envName}} 缺少闭合 \\end{${envName}}`, { line: curLineNo, column: 1 })
        );
        blocks.push(withSpan(N.broken(`环境未闭合: ${envName}`, trimmed), [curLineNo, baseLine + lines.length - 1]));
        break;
      }

      const endLineNo = baseLine + j;
      if (!envDef) {
        const ownerPkg = registry.symbolOwner.get(`env:${envName}`);
        const code = ownerPkg ? ERROR_CODES.E_PKG_REQUIRED : ERROR_CODES.E_ENV_UNKNOWN;
        const msg = ownerPkg ? `环境 \\begin{${envName}} 需要先导入包 <${ownerPkg}>` : `未知环境: ${envName}`;
        diagnostics.push(createDiagnostic("error", code, msg, { line: curLineNo, column: 1 }));
        blocks.push(withSpan(N.broken(msg, trimmed), [curLineNo, endLineNo]));
        i = j + 1;
        continue;
      }

      if (envName === "equation") {
        blocks.push(withSpan(N.equation(extraArg, innerLines.join("\n").trim()), [curLineNo, endLineNo]));
      } else if (envDef.mode === "raw") {
        blocks.push(withSpan(N.env(envName, "raw", innerLines.join("\n")), [curLineNo, endLineNo]));
      } else if (envDef.mode === "custom") {
        blocks.push(parseCustomEnv(envName, innerLines, curLineNo, endLineNo, registry, diagnostics));
      } else if (envDef.mode === "items") {
        const itemChunks = innerLines.join("\n").split(/^\s*\\item\s+/m).filter((s) => s.trim() !== "");
        const items = itemChunks.map((chunk) =>
          N.item(parseBlocks(chunk, curLineNo + 1, registry, diagnostics))
        );
        blocks.push(withSpan(N.list(Boolean(envDef.ordered), envDef.ordered ? 1 : null, items), [curLineNo, endLineNo]));
      } else {
        // 逐行保留环境（stay-line）：每行末尾补 `\`，词法器据此产出 Break，
        // 物理换行不被段落合并吃掉。
        let innerText = innerLines.join("\n");
        if (envDef.keepLineBreaks) {
          const body = [...innerLines];
          while (body.length && !body[0].trim()) body.shift();
          while (body.length && !body[body.length - 1].trim()) body.pop();
          innerText = body
            .map((l, idx) => (idx < body.length - 1 && !l.endsWith("\\") ? `${l}\\` : l))
            .join("\n");
        }
        const children = parseBlocks(innerText, curLineNo + 1, registry, diagnostics);
        if (envName === "quote") blocks.push(withSpan(N.quote(children), [curLineNo, endLineNo]));
        else if (envName === "center") blocks.push(withSpan(N.center(children), [curLineNo, endLineNo]));
        else {
          const envNode = N.env(envName, "blocks", null);
          if (envDef.tone) envNode.attrs.tone = envDef.tone;
          envNode.children = children;
          blocks.push(withSpan(envNode, [curLineNo, endLineNo]));
        }
      }

      i = j + 1;
      continue;
    }


    // 7.5 GFM 管道表 | col1 | col2 | + 分隔行 | --- | :---: | ---: |
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const splitPipeRow = (rawRow) => {
        let s = rawRow.trim();
        if (s.startsWith("|")) s = s.slice(1);
        if (s.endsWith("|")) s = s.slice(0, -1);
        return s.split("|").map((cell) => cell.trim());
      };

      const rawHead = splitPipeRow(line);
      const rawSep = splitPipeRow(lines[i + 1]);
      const align = rawSep.map((cell) => {
        const left = cell.startsWith(":");
        const right = cell.endsWith(":");
        if (left && right) return "center";
        if (right) return "right";
        if (left) return "left";
        return "";
      });

      const head = rawHead.map((cell) =>
        parseInlineText(cell, curLineNo, registry, diagnostics)
      );

      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim() !== "" && lines[j].includes("|")) {
        const rawCells = splitPipeRow(lines[j]);
        const rowNodes = head.map((_, colIdx) =>
          parseInlineText(rawCells[colIdx] ?? "", baseLine + j, registry, diagnostics)
        );
        rows.push(rowNodes);
        j += 1;
      }

      blocks.push(
        withSpan(
          N.table({ head, rows, align }),
          [curLineNo, baseLine + j - 1]
        )
      );
      i = j;
      continue;
    }

    // 8. 引用块 > ...
    if (/^\s*>\s?/.test(line)) {
      const quoteLines = [];
      let j = i;
      while (j < lines.length && /^\s*>\s?/.test(lines[j])) {
        quoteLines.push(lines[j].replace(/^\s*>\s?/, ""));
        j += 1;
      }
      blocks.push(withSpan(N.quote(parseBlocks(quoteLines.join("\n"), curLineNo, registry, diagnostics)), [curLineNo, baseLine + j - 1]));
      i = j;
      continue;
    }

    // 9. Markdown 列表（- / * / + 与 1.）——必须在段落之前，否则会被正文吞掉
    if (matchListItem(line)) {
      const { node, next } = parseListBlock(lines, i, baseLine, registry, diagnostics);
      blocks.push(withSpan(node, [curLineNo, baseLine + Math.max(i, next - 1)]));
      i = next;
      continue;
    }

    // 10. 普通段落（连续非空行合并，中文间换行不补多余空格）
    const paraLines = [];
    let j = i;
    while (j < lines.length && lines[j].trim() !== "" && !matchListItem(lines[j])) {
      paraLines.push(lines[j]);
      j += 1;
    }

    let joined = paraLines[0];
    for (let k = 1; k < paraLines.length; k += 1) {
      const prev = paraLines[k - 1];
      // 行尾两个及以上空格（MD 硬换行）→ 换成 `\` + 换行，交给词法器产出 Break
      if (/[ \t]{2,}$/.test(prev)) {
        joined = `${joined.replace(/[ \t]+$/, "")}\\\n${paraLines[k]}`;
        continue;
      }
      const prevEnd = prev.slice(-1);
      const curStart = paraLines[k].trim()[0] || "";
      const isCJK = /[\u4e00-\u9fa5]/.test(prevEnd) && /[\u4e00-\u9fa5]/.test(curStart);
      joined += isCJK ? paraLines[k].trim() : `\n${paraLines[k]}`;
    }

    // 独占一段的图片升级为块级图（带 caption），行内图保持行内
    const soloImage =
      paraLines.length === 1
        ? joined.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+["']([^"']*)["'])?\)$/)
        : null;
    if (soloImage) {
      blocks.push(
        withSpan(
          N.image(soloImage[2], { alt: soloImage[1], title: soloImage[3] || "", caption: soloImage[1] }),
          [curLineNo, curLineNo]
        )
      );
      i = j;
      continue;
    }

    blocks.push(withSpan(N.para(parseInlineText(joined, curLineNo, registry, diagnostics)), [curLineNo, baseLine + j - 1]));
    i = j;
  }

  return blocks;
}

/**
 * 将 splitCells 产出的单元格列表编译为「语法期 AST」
 */
export function parseNotebookCells(cells, registry) {
  const diagnostics = [];
  const docChildren = [];
  // 每格在 docChildren 里的切片区间：分格渲染要用它把整篇 AST 还原回单格
  const cellRanges = [];

  for (const cell of cells) {
    const span = [cell.startLine, cell.endLine];
    const rangeStart = docChildren.length;

    if (cell.kind === "code") {
      // 可执行代码格 [code]（语言由全局 config.txt 决定）
      const codeNode = N.code(cell.lang, cell.body);
      codeNode.attrs.runnable = true;
      docChildren.push(withSpan(codeNode, span));
    } else if (cell.kind === "luap-code") {
      // 不可运行的特殊展示代码格（如 [cpp]）
      const codeNode = N.code(cell.lang, cell.body);
      codeNode.attrs.runnable = false;
      docChildren.push(withSpan(codeNode, span));
    } else if (cell.kind === "sample") {
      docChildren.push(withSpan(N.sample(cell.panes), span));
    } else if (cell.kind === "exec-output") {
      const children = parseBlocks(cell.body, cell.bodyStartLine ?? cell.startLine, registry, diagnostics);
      const outNode = {
        type: "ExecOutput",
        attrs: { rawMeta: cell.rawMeta || "", generated: true },
        children,
        span,
      };
      docChildren.push(outNode);
    } else {
      // 标准 luap 文档格
      const blocks = parseBlocks(cell.body, cell.bodyStartLine ?? cell.startLine, registry, diagnostics);
      docChildren.push(...blocks);
    }

    cellRanges.push({
      index: cellRanges.length,
      kind: cell.kind,
      lang: cell.lang || "",
      paneKind: cell.paneKind || "",
      runnable: Boolean(cell.runnable),
      start: rangeStart,
      end: docChildren.length,
      startLine: cell.startLine,
      endLine: cell.endLine,
    });
  }

  return {
    ast: N.doc(docChildren),
    diagnostics,
    cellRanges,
  };
}