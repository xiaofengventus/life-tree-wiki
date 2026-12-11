/**
 * Laup v2.1 —— 编译器前端总入口
 *
 * 管线顺序：
 *   1. 解析全局 config.txt（读取 code.lang 等工程运行配置）
 *   2. Package Loader：加载默认三大内置包 (std/md, std/latex, std/laup) + include.txt + 文档头 \include
 *   3. Cell Splitter：按 \cellbreak 切分格，路由 luap / [code] / [cpp] / [input]+[output] / [code . output]
 *   4. Lexer & Parser：产出「语法期 AST」
 *   5. Semantic Pass：注入 var.txt 与 reference.txt，完成变量替换与全局编号，产出「语义期 AST」
 */

import { loadPackages } from "./packageLoader.js";
import { createDefaultBuiltinPackages } from "./plugins/builtins.js";
import { splitCells } from "./cells.js";
import { parseNotebookCells } from "./parser.js";
import { runSemanticPass } from "./semantic.js";
import { formatDiagnostic } from "./diagnostics.js";

/**
 * 解析工程级 config.txt（key = value，支持 # / % 注释）
 * 重点提取：
 *   - code.lang -> codeLang
 *   - code.run  -> codeRun
 *   - timeout   -> timeout
 * @param {string} content
 */
export function parseConfigTxt(content) {
  const config = {
    codeLang: "text",
    codeRun: "",
    timeout: "5000ms",
    raw: {},
  };
  if (!content) return config;

  for (const rawLine of String(content).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("%")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx <= 0) continue;

    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }

    config.raw[key] = val;
    if (key === "code.lang") config.codeLang = val;
    else if (key === "code.run") config.codeRun = val;
    else if (key === "timeout") config.timeout = val;
  }

  return config;
}

/**
 * 编译整篇 Laup v2.1 文档 / Notebook
 *
 * @param {object} input
 * @param {string} input.source - 主文档 .laup 源码
 * @param {string} [input.configTxt=""] - 工程级 config.txt 内容
 * @param {string} [input.includeTxt=""] - 工程级 include.txt 内容
 * @param {string} [input.varTxt=""] - 工程级 var.txt 内容
 * @param {string} [input.referenceTxt=""] - 工程级 reference.txt 内容
 * @param {Map<string, object>} [input.builtinPackages] - 自定义内置包映射（默认加载全部标准包）
 * @param {(localPath: string) => object|null} [input.resolveLocalPackage] - 本地 .sty 风格包解析回调
 * @param {string[]} [input.autoInclude] - 默认自动激活的基础包列表
 */
export function compileLaup({
  source,
  configTxt = "",
  includeTxt = "",
  varTxt = "",
  referenceTxt = "",
  builtinPackages = createDefaultBuiltinPackages(),
  resolveLocalPackage = null,
  autoInclude = ["std/md", "std/latex", "std/laup"],
}) {
  // 0. 解析全局工程运行配置
  const projectConfig = parseConfigTxt(configTxt);

  // 1. 包管理与头部 \include 加载
  const pkgResult = loadPackages({
    source,
    includeTxt,
    builtinPackages,
    resolveLocalPackage,
    autoInclude,
  });

  // 2. Notebook 分格切分
  const cells = splitCells(pkgResult.bodySource, pkgResult.bodyStartLine, projectConfig);

  // 3. 词法 + 语法解析 -> 语法期 AST
  const syntaxResult = parseNotebookCells(cells, pkgResult.registry);

  // 4. 语义 Pass -> 语义期 AST
  const semanticResult = runSemanticPass(syntaxResult.ast, {
    varTxt,
    referenceTxt,
  });

  // 合并全管线诊断信息
  const diagnostics = [
    ...pkgResult.diagnostics,
    ...syntaxResult.diagnostics,
    ...semanticResult.diagnostics,
  ];

  return {
    projectConfig,
    registry: pkgResult.registry,
    cells,
    // 每格在语义期 AST 里的切片区间（语义 pass 只替换节点、不改顺序，
    // 文末追加的脚注/参考文献落在所有格之后，所以区间仍然有效）
    cellRanges: syntaxResult.cellRanges || [],
    syntaxAst: syntaxResult.ast,
    ast: semanticResult.ast,
    diagnostics,
    formattedDiagnostics: diagnostics.map(formatDiagnostic),
  };
}

/**
 * 取出第 index 格的语义期 AST（一个只含该格节点的 Doc）
 * 供分格渲染 / 分格 PDF 使用；跨格的编号、变量此时已经在整篇语义 pass 里算好。
 *
 * @param {ReturnType<typeof compileLaup>} compiled
 * @param {number} index
 * @returns {{ type: "Doc", attrs: object, children: object[] }}
 */
export function cellAstOf(compiled, index) {
  const range = compiled?.cellRanges?.[index];
  const children = range ? (compiled.ast?.children || []).slice(range.start, range.end) : [];
  return { type: "Doc", attrs: {}, children };
}

export {
  splitCells,
  parseNotebookCells,
  runSemanticPass,
  loadPackages,
  createDefaultBuiltinPackages,
  formatDiagnostic,
};