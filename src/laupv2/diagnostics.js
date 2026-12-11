/**
 * Laup v2.1 —— 标准化诊断与错误码清单
 */

export const ERROR_CODES = Object.freeze({
  // 语法与结构错误
  E_ENV_UNCLOSED: "E_ENV_UNCLOSED",
  E_ENV_UNKNOWN: "E_ENV_UNKNOWN",
  E_COMMAND_UNKNOWN: "E_COMMAND_UNKNOWN",
  E_ARG_MISSING: "E_ARG_MISSING",
  E_ARG_UNCLOSED: "E_ARG_UNCLOSED",
  E_MATH_UNCLOSED: "E_MATH_UNCLOSED",

  // 参数值校验错误
  E_COLOR: "E_COLOR",
  E_SIZE: "E_SIZE",
  E_RAW_DISABLED: "E_RAW_DISABLED",

  // 语义与工程资源引用错误
  E_VAR_MISSING: "E_VAR_MISSING",
  E_CITE_RANGE: "E_CITE_RANGE",
  E_EQREF_MISSING: "E_EQREF_MISSING",

  // 包与 STL 风格文件管理错误 (v2.1 新增)
  E_PKG_NOT_FOUND: "E_PKG_NOT_FOUND",
  E_PKG_REQUIRED: "E_PKG_REQUIRED",
  E_PKG_CONFLICT: "E_PKG_CONFLICT",
});

/**
 * 创建统一格式的诊断对象
 * @param {'error'|'warning'|'info'} level
 * @param {string} code
 * @param {string} message
 * @param {object|null} [span]
 */
export function createDiagnostic(level, code, message, span = null) {
  return { level, code, message, span };
}

/**
 * 格式化输出单条诊断信息
 * 示例：[warning] E_COMMAND_UNKNOWN 第 2 行第 5 列 未知命令 \nope
 */
export function formatDiagnostic(diag) {
  const loc = diag.span
    ? typeof diag.span.line === "number"
      ? `第 ${diag.span.line} 行第 ${diag.span.column ?? 1} 列 `
      : Array.isArray(diag.span)
        ? `第 ${diag.span[0]} 行 `
        : ""
    : "";
  return `[${diag.level}] ${diag.code} ${loc}${diag.message}`;
}