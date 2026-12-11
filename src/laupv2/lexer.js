/**
 * Laup v2.1 —— 行内词法器 (Stage 3: Inline Lexer)
 *
 * 支持特性：
 *   1. 13 个标点元字符 `\` 转义白名单 + 行尾 `\` 硬换行
 *   2. 行内原样字符串 `\r"..."` 与 `\r'...'`（产出普通 TEXT Token）
 *   3. 数学区 `$...$` 完全隔离（内部不做转义或变量/命令切分）
 *   4. 行内代码 `` `...` `` 隔离
 *   5. LaTeX 风格命令 `\cmd{arg1}{arg2}` 与变量插值 `{{var}}`
 */

const ESCAPABLE_CHARS = new Set([
  "\\", "*", "`", "$", "_", "#", "-", "[", "]", "{", "}", "|", "~",
]);

/**
 * 读取花括号参数 `{...}`，支持内部配对花括号嵌套
 * @param {string} src
 * @param {number} startIdx - 指向 `{` 的下标
 * @returns {{ value: string, nextIdx: number, closed: boolean }}
 */
function readBraceArg(src, startIdx) {
  let depth = 0;
  let i = startIdx;
  let content = "";

  while (i < src.length) {
    const ch = src[i];
    if (ch === "{") {
      if (depth > 0) content += ch;
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return { value: content, nextIdx: i + 1, closed: true };
      }
      content += ch;
    } else {
      content += ch;
    }
    i += 1;
  }

  return { value: content, nextIdx: i, closed: false };
}

/**
 * 从 from 开始找未被反斜杠转义的 target 字符
 */
function findUnescaped(src, target, from) {
  for (let i = from; i < src.length; i++) {
    if (src[i] === "\\") {
      i += 1;
      continue;
    }
    if (src[i] === target) return i;
  }
  return -1;
}

/**
 * 从 from 开始找与之配对的 `)`（地址里允许出现成对括号，如 javascript:alert(1)）
 */
function findClosingParen(src, from) {
  let depth = 1;
  for (let i = from; i < src.length; i++) {
    if (src[i] === "\\") {
      i += 1;
      continue;
    }
    if (src[i] === "(") depth += 1;
    else if (src[i] === ")") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * 读取 Markdown 目标 `[文字](地址)` / `![说明](地址)`（openIdx 指向 `[`）
 * 支持 `(地址 "标题")`，标签内可再写 Laup 行内语法
 * @returns {{ label: string, dest: string, title: string, nextIdx: number }|null}
 */
function readMarkdownTarget(src, openIdx) {
  const closeIdx = findUnescaped(src, "]", openIdx + 1);
  if (closeIdx === -1 || src[closeIdx + 1] !== "(") return null;

  const endIdx = findClosingParen(src, closeIdx + 2);
  if (endIdx === -1) return null;

  const raw = src.slice(closeIdx + 2, endIdx).trim();
  if (!raw) return null;

  let dest = raw;
  let title = "";
  const withTitle = raw.match(/^(\S+?)\s+(?:"([^"]*)"|'([^']*)')$/);
  if (withTitle) {
    dest = withTitle[1];
    title = withTitle[2] ?? withTitle[3] ?? "";
  }

  return {
    label: src.slice(openIdx + 1, closeIdx),
    dest,
    title,
    nextIdx: endIdx + 1,
  };
}

/**
 * 对单段行内文本进行词法切分
 * @param {string} input
 * @param {number} [baseLine=1]
 */
export function tokenizeInline(input, baseLine = 1) {
  const tokens = [];
  let i = 0;
  let line = baseLine;
  let col = 1;
  let textBuf = "";
  let textStart = { line, column: col };

  const flushText = () => {
    if (textBuf.length > 0) {
      tokens.push({
        type: "TEXT",
        value: textBuf,
        span: { line: textStart.line, column: textStart.column, endLine: line, endColumn: col },
      });
      textBuf = "";
    }
  };

  const advance = (count = 1) => {
    for (let k = 0; k < count; k++) {
      if (input[i] === "\n") {
        line += 1;
        col = 1;
      } else {
        col += 1;
      }
      i += 1;
    }
  };

  while (i < input.length) {
    const ch = input[i];
    const next = input[i + 1];

    // 1. 行内原样字符串：\r"..." 或 \r'...'
    if (ch === "\\" && next === "r" && (input[i + 2] === '"' || input[i + 2] === "'")) {
      flushText();
      const quote = input[i + 2];
      const startSpan = { line, column: col };
      advance(3); // 跳过 \r"

      let rawVal = "";
      let closed = false;
      while (i < input.length) {
        if (input[i] === quote) {
          advance(1);
          closed = true;
          break;
        }
        rawVal += input[i];
        advance(1);
      }

      if (closed) {
        tokens.push({
          type: "TEXT",
          value: rawVal,
          raw: true,
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
      } else {
        tokens.push({
          type: "BROKEN",
          message: `原样字符串 \\r${quote}... 缺少闭合引号`,
          src: `\\r${quote}${rawVal}`,
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
      }
      textStart = { line, column: col };
      continue;
    }

    // 2. 反斜杠转义白名单 或 行尾硬换行
    if (ch === "\\") {
      // 行尾反斜杠 -> Break
      if (next === "\n" || (next === "\r" && input[i + 2] === "\n")) {
        flushText();
        const startSpan = { line, column: col };
        advance(next === "\r" ? 3 : 2);
        tokens.push({
          type: "BREAK",
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
        textStart = { line, column: col };
        continue;
      }

      // 白名单元字符转义
      if (next && ESCAPABLE_CHARS.has(next)) {
        if (textBuf.length === 0) textStart = { line, column: col };
        textBuf += next;
        advance(2);
        continue;
      }

      // 3. LaTeX 风格命令：\cmdName{...}{...}
      const cmdMatch = input.slice(i + 1).match(/^[a-zA-Z][a-zA-Z0-9-]*/);
      if (cmdMatch) {
        flushText();
        const startSpan = { line, column: col };
        const cmdName = cmdMatch[0];
        advance(1 + cmdName.length);

        const args = [];
        let unclosed = false;
        while (input[i] === "{") {
          const parsedArg = readBraceArg(input, i);
          args.push(parsedArg.value);
          // 同步推进行列号
          const consumed = parsedArg.nextIdx - i;
          advance(consumed);
          if (!parsedArg.closed) {
            unclosed = true;
            break;
          }
        }

        tokens.push({
          type: "COMMAND",
          name: cmdName,
          args,
          unclosed,
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
        textStart = { line, column: col };
        continue;
      }
    }

    // 4. 行内数学隔离区：$...$（不匹配 $$）
    if (ch === "$" && next !== "$") {
      const closeIdx = input.indexOf("$", i + 1);
      if (closeIdx !== -1) {
        flushText();
        const startSpan = { line, column: col };
        const tex = input.slice(i + 1, closeIdx);
        advance(closeIdx - i + 1);
        tokens.push({
          type: "MATH_INLINE",
          tex,
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
        textStart = { line, column: col };
        continue;
      }
    }

    // 5. 行内代码隔离区：`...`
    if (ch === "`") {
      const closeIdx = input.indexOf("`", i + 1);
      if (closeIdx !== -1) {
        flushText();
        const startSpan = { line, column: col };
        const codeVal = input.slice(i + 1, closeIdx);
        advance(closeIdx - i + 1);
        tokens.push({
          type: "CODE_INLINE",
          value: codeVal,
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
        textStart = { line, column: col };
        continue;
      }
    }

    // 6. Markdown 链接 `[文字](地址)` 与图片 `![说明](地址)`
    if (ch === "[" || (ch === "!" && next === "[")) {
      const isImage = ch === "!";
      const markdown = readMarkdownTarget(input, isImage ? i + 1 : i);
      if (markdown) {
        flushText();
        const startSpan = { line, column: col };
        advance(markdown.nextIdx - i);
        tokens.push({
          type: isImage ? "IMAGE" : "LINK",
          label: markdown.label,
          dest: markdown.dest,
          title: markdown.title,
          span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
        });
        textStart = { line, column: col };
        continue;
      }
    }

    // 7. 变量插值：{{varName}}
    if (ch === "{" && next === "{") {
      const closeIdx = input.indexOf("}}", i + 2);
      if (closeIdx !== -1) {
        const rawVarName = input.slice(i + 2, closeIdx).trim();
        if (/^[a-zA-Z_][a-zA-Z0-9_.-]*$/.test(rawVarName)) {
          flushText();
          const startSpan = { line, column: col };
          advance(closeIdx - i + 2);
          tokens.push({
            type: "VAR",
            name: rawVarName,
            span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
          });
          textStart = { line, column: col };
          continue;
        }
      }
    }

    // 8. Markdown 强调/删除线定界符（**、*、~~）
    if ((ch === "*" && next === "*") || (ch === "~" && next === "~")) {
      flushText();
      const startSpan = { line, column: col };
      const marker = ch + next;
      advance(2);
      tokens.push({
        type: "DELIM",
        marker,
        span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
      });
      textStart = { line, column: col };
      continue;
    }

    if (ch === "*") {
      flushText();
      const startSpan = { line, column: col };
      advance(1);
      tokens.push({
        type: "DELIM",
        marker: "*",
        span: { line: startSpan.line, column: startSpan.column, endLine: line, endColumn: col },
      });
      textStart = { line, column: col };
      continue;
    }

    // 普通字符累积
    if (textBuf.length === 0) textStart = { line, column: col };
    textBuf += ch;
    advance(1);
  }

  flushText();
  return tokens;
}