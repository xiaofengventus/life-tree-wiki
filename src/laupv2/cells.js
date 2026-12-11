// 一、全局项目配置文件（例如 project.txt 或 config.txt）统一声明 code 格的语言与执行环境：

// 整篇 Notebook 共享同一个运行内核配置（就像 Jupyter 右上角选定 Python 3 或 C++20 内核），每个代码格本身不需要重复声明语言。

// 全局配置文件示例（config.txt）：

// # 声明本工程所有 [code] 格使用的运行语言与命令
// code.lang = python
// code.run = python3 {file}
// timeout = 5000ms

// 二、每一个格子在前端只区分两种类型：luap（文档格）或 code（可执行代码格）：

// 前端编辑器（Vue）直接给每个格提供类型切换器（[luap] / [code]），就像 Jupyter 顶部工具栏把单元格切换为 Markdown 或 Code。

// 纯文本 .laup 序列化落盘规则（极简二元切分）：

// 默认（无首行方括号）或 [luap]：普通 Laup 文档格（里面依然可以写 [cpp] 这种不可运行的纯展示格、围栏代码块 ```cpp、[input]/[output] 等）。

// [code]：可执行代码格！格内直接写纯原生代码，不需要写 [code:python]——它用什么语言跑、怎么运行，全部听工程全局 config.txt 的配置。

// [code . output]：运行 [code] 格后由本地运行器自动幂等回填的输出格。





/**
 * Laup v2.1 —— Notebook 分格器 (Stage 2: Cell Splitter)
 *
 * 规则：
 *   1. 按独占一行的 `\cellbreak` 切分为独立 Cell
 *   2. 格类型判定（看首行）：
 *      - `[code]`                : 可执行代码格（语言由全局 config.txt 的 code.lang 决定）
 *      - `[code . output ...]`   : 本地运行器幂等回填的输出格
 *      - `[luap]` 或 无方括号首行  : 标准 Laup 文档格
 *      - `[input]` / `[output]`  : luap 特殊样例栏位（纯文本，相邻自动合并为 Sample）
 *      - `[<lang>]`（如 `[cpp]`）: luap 特殊代码展示格（不可运行，等价于省掉 ``` 围栏的 Code 节点）
 */

const CELL_BREAK_RE = /^\s*\\cellbreak\s*$/;
const EXEC_OUTPUT_HEADER_RE = /^\[code\s*\.\s*output(?:\s+([^\]]+))?\]\s*$/i;
const TAG_HEADER_RE = /^\[([a-zA-Z0-9_+-]+)\]\s*$/;
// `[output] 第一行内容` —— 声明和正文挤在同一行（粘贴 pandas 输出时很常见），
// 也按「输出样例」处理，否则整段会被当普通段落排版，连续空格被折叠、列就散了。
const INLINE_PANE_RE = /^\[(input|output)\]\s+(\S.*)$/i;

/**
 * 判断单个原始格的类型
 * @param {string[]} lines
 * @param {number} startLine - 1-based 起始行号
 * @param {object} [projectConfig]
 */
function classifyCell(lines, startLine, projectConfig = {}) {
  let idx = 0;
  while (idx < lines.length && lines[idx].trim() === "") {
    idx += 1;
  }

  if (idx >= lines.length) {
    return {
      kind: "luap",
      body: "",
      startLine,
      bodyStartLine: startLine,
      endLine: startLine + Math.max(0, lines.length - 1),
    };
  }

  const header = lines[idx].trim();
  const body = lines.slice(idx + 1).join("\n");
  const bodyStartLine = startLine + idx + 1;
  const endLine = startLine + lines.length - 1;

  // 1. 执行输出回填格：[code . output status=ok time=32ms]
  const execOutMatch = header.match(EXEC_OUTPUT_HEADER_RE);
  if (execOutMatch) {
    return {
      kind: "exec-output",
      rawMeta: execOutMatch[1] || "",
      body,
      startLine,
      bodyStartLine,
      endLine,
    };
  }

  // 2. [input] / [output] 与正文挤在同一行：后半行算回正文，仍按样例栏处理
  const inlinePane = header.match(INLINE_PANE_RE);
  if (inlinePane) {
    const rest = inlinePane[2];
    return {
      kind: "sample-pane",
      paneKind: inlinePane[1].toLowerCase(),
      body: body ? `${rest}\n${body}` : rest,
      startLine,
      bodyStartLine,
      endLine,
    };
  }

  // 3. 方括号首行格
  const tagMatch = header.match(TAG_HEADER_RE);
  if (tagMatch) {
    const tag = tagMatch[1].toLowerCase();

    // 全局配置语言的可执行代码格
    if (tag === "code") {
      return {
        kind: "code",
        lang: projectConfig.codeLang || "text",
        runnable: true,
        body,
        startLine,
        bodyStartLine,
        endLine,
      };
    }

    // 显式文档格
    if (tag === "luap") {
      return {
        kind: "luap",
        body,
        startLine,
        bodyStartLine,
        endLine,
      };
    }

    // 不可运行的 OJ 样例栏位
    if (tag === "input" || tag === "output") {
      return {
        kind: "sample-pane",
        paneKind: tag,
        body,
        startLine,
        bodyStartLine,
        endLine,
      };
    }

    // 不可运行的特殊展示代码格（如 [cpp]）
    return {
      kind: "luap-code",
      lang: tagMatch[1],
      runnable: false,
      body,
      startLine,
      bodyStartLine,
      endLine,
    };
  }

  // 3. 默认：标准 Laup 文档格
  return {
    kind: "luap",
    body: lines.join("\n"),
    startLine,
    bodyStartLine: startLine,
    endLine,
  };
}

/**
 * 按 `\cellbreak` 切分全篇为 Cell 列表，并合并相邻的 `[input]` + `[output]`
 * @param {string} bodySource
 * @param {number} [baseLine=1]
 * @param {object} [projectConfig={}]
 */
export function splitCells(bodySource, baseLine = 1, projectConfig = {}) {
  const allLines = String(bodySource ?? "").split(/\r?\n/);
  const rawChunks = [];
  let currentLines = [];
  let chunkStartLine = baseLine;

  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i];
    if (CELL_BREAK_RE.test(line)) {
      rawChunks.push({ lines: currentLines, startLine: chunkStartLine });
      currentLines = [];
      chunkStartLine = baseLine + i + 1;
    } else {
      currentLines.push(line);
    }
  }
  rawChunks.push({ lines: currentLines, startLine: chunkStartLine });

  const classified = rawChunks.map((chunk) =>
    classifyCell(chunk.lines, chunk.startLine, projectConfig)
  );

  // 合并相邻的 [input] + [output] 为一个 sample 格
  const merged = [];
  for (let i = 0; i < classified.length; i++) {
    const cur = classified[i];
    const next = classified[i + 1];

    if (
      cur.kind === "sample-pane" &&
      cur.paneKind === "input" &&
      next &&
      next.kind === "sample-pane" &&
      next.paneKind === "output"
    ) {
      merged.push({
        kind: "sample",
        panes: [
          { kind: "input", value: cur.body },
          { kind: "output", value: next.body },
        ],
        startLine: cur.startLine,
        endLine: next.endLine,
      });
      i += 1;
    } else if (cur.kind === "sample-pane") {
      merged.push({
        kind: "sample",
        panes: [{ kind: cur.paneKind, value: cur.body }],
        startLine: cur.startLine,
        endLine: cur.endLine,
      });
    } else {
      merged.push(cur);
    }
  }

  return merged;
}

/**
 * 幂等回填本地代码执行结果到指定代码格下方
 * 若紧随其后已有 `[code . output]` 格则整格覆盖；否则插入新格
 *
 * @param {string} source - 完整文档源码
 * @param {number} codeCellIndex - 目标代码格索引
 * @param {{ status?: string, time?: string, outputBody: string }} result
 */
export function upsertExecOutputCell(source, codeCellIndex, result) {
  const allLines = String(source ?? "").split(/\r?\n/);
  const blocks = [];
  let buf = [];

  for (const line of allLines) {
    if (CELL_BREAK_RE.test(line)) {
      blocks.push(buf);
      buf = [];
    } else {
      buf.push(line);
    }
  }
  blocks.push(buf);

  const status = result.status ?? "ok";
  const timePart = result.time ? ` time=${result.time}` : "";
  const header = `[code . output status=${status}${timePart}]`;
  const newBlockLines = [header, ...String(result.outputBody ?? "").split(/\r?\n/)];

  const nextIdx = codeCellIndex + 1;
  const nextFirstLine = blocks[nextIdx]?.find((l) => l.trim() !== "")?.trim() ?? "";

  if (EXEC_OUTPUT_HEADER_RE.test(nextFirstLine)) {
    blocks[nextIdx] = newBlockLines;
  } else {
    blocks.splice(nextIdx, 0, newBlockLines);
  }

  return blocks.map((b) => b.join("\n")).join("\n\\cellbreak\n");
}