// 负责在分格和词法解析之前：

// 默认自动挂载三大内置基础包：std/md、std/latex、std/laup（支持通过配置项 autoInclude 自定义或禁用）。

// 解析工程级 include.txt 内容与主文档顶部的 \include<...> / \include"..." 声明（剥离头部声明行，返回干净的正文源码给后续 cells.js）。

// 合并各包的 commands 与 environments 到当前文档实例的 registry，若发生重名冲突记录 E_PKG_CONFLICT，找不到包记录 E_PKG_NOT_FOUND。

import { ERROR_CODES, createDiagnostic } from "./diagnostics.js";

/**
 * 匹配头部导包语句：
 *   \include<std/plotly-vue>
 *   \include"themes/academic.sty"
 */
const INCLUDE_LINE_RE = /^\\include\s*(?:<([^>\r\n]+)>|"([^"\r\n]+)")\s*(?:%.*)?$/;
const COMMENT_OR_BLANK_RE = /^\s*(?:%.*)?$/;

/**
 * 创建空的注册表容器
 */
export function createRegistry() {
  return {
    commands: new Map(),      // name -> { scope, args, handler, pkg }
    environments: new Map(),  // name -> { mode, tone, parse, component, pkg }
    loadedPackages: new Set(),
    symbolOwner: new Map(),   // 追踪已知包内符号，用于未导包时报 E_PKG_REQUIRED
  };
}

/**
 * 从源码顶部提取 \include 声明（必须位于第一个正文块或 \cellbreak 之前）
 * @param {string} source
 * @returns {{ includes: Array<{ kind: 'builtin'|'local', target: string, line: number }>, bodySource: string, bodyStartLine: number }}
 */
export function extractHeaderIncludes(source) {
  const lines = String(source ?? "").split(/\r?\n/);
  const includes = [];
  let cursor = 0;

  while (cursor < lines.length) {
    const rawLine = lines[cursor];
    const trimmed = rawLine.trim();

    if (COMMENT_OR_BLANK_RE.test(trimmed)) {
      cursor += 1;
      continue;
    }

    const match = trimmed.match(INCLUDE_LINE_RE);
    if (match) {
      const isBuiltin = Boolean(match[1]);
      includes.push({
        kind: isBuiltin ? "builtin" : "local",
        target: (match[1] || match[2]).trim(),
        line: cursor + 1,
      });
      cursor += 1;
      continue;
    }

    // 遇到第一行非空、非注释、非 \include 内容，结束头部扫描
    break;
  }

  return {
    includes,
    bodySource: lines.slice(cursor).join("\n"),
    bodyStartLine: cursor + 1,
  };
}

/**
 * 解析工程级 include.txt（每行一条 \include<...> 或 \include"..."，支持 # / % 注释）
 * @param {string} includeTxtContent
 */
export function parseIncludeTxt(includeTxtContent) {
  if (!includeTxtContent) return [];
  const lines = String(includeTxtContent).split(/\r?\n/);
  const list = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith("#") || trimmed.startsWith("%")) continue;
    const match = trimmed.match(INCLUDE_LINE_RE);
    if (match) {
      list.push({
        kind: match[1] ? "builtin" : "local",
        target: (match[1] || match[2]).trim(),
        line: i + 1,
        fromProjectConfig: true,
      });
    }
  }
  return list;
}

/**
 * 核心包加载器（Stage 1: Header & Package Loader）
 *
 * @param {object} options
 * @param {string} options.source - 主文档源码
 * @param {string} [options.includeTxt] - 工程级 include.txt 内容
 * @param {Map<string, object>} options.builtinPackages - 内置包映射表 (如 'std/md', 'std/latex', 'std/laup', 'std/plotly-vue')
 * @param {(localPath: string) => object|null} [options.resolveLocalPackage] - 本地 .sty 风格包读取回调
 * @param {string[]} [options.autoInclude=['std/md', 'std/latex', 'std/laup']] - 默认自动加载的基础包
 */
export function loadPackages({
  source,
  includeTxt = "",
  builtinPackages = new Map(),
  resolveLocalPackage = null,
  autoInclude = ["std/md", "std/latex", "std/laup"],
}) {
  const registry = createRegistry();
  const diagnostics = [];

  // 预先索引所有已知内置包的命令/环境归属，方便未导包时精准报 E_PKG_REQUIRED
  for (const [pkgName, manifest] of builtinPackages.entries()) {
    for (const cmdName of Object.keys(manifest.commands || {})) {
      registry.symbolOwner.set(`cmd:${cmdName}`, pkgName);
    }
    for (const envName of Object.keys(manifest.environments || {})) {
      registry.symbolOwner.set(`env:${envName}`, pkgName);
    }
  }

  const projectIncludes = parseIncludeTxt(includeTxt);
  const { includes: headerIncludes, bodySource, bodyStartLine } = extractHeaderIncludes(source);

  // 合并加载队列：默认基础包 -> 工程级 include.txt -> 文档头部 \include
  const loadQueue = [
    ...autoInclude.map((name) => ({ kind: "builtin", target: name, line: 0, implicit: true })),
    ...projectIncludes,
    ...headerIncludes,
  ];

  for (const item of loadQueue) {
    if (registry.loadedPackages.has(item.target)) continue;

    let manifest = null;
    if (item.kind === "builtin") {
      manifest = builtinPackages.get(item.target) ?? null;
    } else if (typeof resolveLocalPackage === "function") {
      manifest = resolveLocalPackage(item.target) ?? null;
    }

    if (!manifest) {
      if (!item.implicit) {
        diagnostics.push(
          createDiagnostic(
            "error",
            ERROR_CODES.E_PKG_NOT_FOUND,
            `找不到指定的包或风格文件: ${item.target}`,
            item.line > 0 ? { line: item.line, column: 1 } : null
          )
        );
      }
      continue;
    }

    registry.loadedPackages.add(item.target);

    // 注册命令
    for (const [cmdName, cmdDef] of Object.entries(manifest.commands || {})) {
      if (registry.commands.has(cmdName)) {
        const existing = registry.commands.get(cmdName);
        if (existing.pkg !== item.target) {
          diagnostics.push(
            createDiagnostic(
              "error",
              ERROR_CODES.E_PKG_CONFLICT,
              `包 "${item.target}" 与 "${existing.pkg}" 注册了同名命令 \\${cmdName}`,
              item.line > 0 ? { line: item.line, column: 1 } : null
            )
          );
          continue;
        }
      }
      registry.commands.set(cmdName, { ...cmdDef, pkg: item.target });
    }

    // 注册环境
    for (const [envName, envDef] of Object.entries(manifest.environments || {})) {
      if (registry.environments.has(envName)) {
        const existing = registry.environments.get(envName);
        if (existing.pkg !== item.target) {
          diagnostics.push(
            createDiagnostic(
              "error",
              ERROR_CODES.E_PKG_CONFLICT,
              `包 "${item.target}" 与 "${existing.pkg}" 注册了同名环境 \\begin{${envName}}`,
              item.line > 0 ? { line: item.line, column: 1 } : null
            )
          );
          continue;
        }
      }
      registry.environments.set(envName, { ...envDef, pkg: item.target });
    }
  }

  return {
    registry,
    bodySource,
    bodyStartLine,
    diagnostics,
  };
}