import { N, transform, walk, plainText, slugify } from "./ast.js";
import { ERROR_CODES, createDiagnostic } from "./diagnostics.js";

/**
 * 解析工程级 var.txt（key = value，支持 # / % 注释）
 */
export function parseVarTxt(content) {
  const vars = new Map();
  if (!content) return vars;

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
    vars.set(key, val);
  }
  return vars;
}

/**
 * 解析工程级 reference.txt（一行一条，忽略空行与 # 注释）
 */
export function parseReferenceTxt(content) {
  if (!content) return [];
  return String(content)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"));
}

/**
 * 展开 \cite{1,3,5-7} 为有序不重复序号数组
 */
function expandCiteIds(ids, maxCount, span, diagnostics) {
  const result = [];
  const seen = new Set();

  for (const token of ids) {
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end > maxCount || start > end) {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_CITE_RANGE, `引用区间越界: ${token}`, span));
        continue;
      }
      for (let n = start; n <= end; n++) {
        if (!seen.has(n)) {
          seen.add(n);
          result.push(n);
        }
      }
    } else if (/^\d+$/.test(token)) {
      const n = Number(token);
      if (n < 1 || n > maxCount) {
        diagnostics.push(createDiagnostic("error", ERROR_CODES.E_CITE_RANGE, `引用编号越界: ${n}（共 ${maxCount} 条文献）`, span));
        continue;
      }
      if (!seen.has(n)) {
        seen.add(n);
        result.push(n);
      }
    } else {
      diagnostics.push(createDiagnostic("error", ERROR_CODES.E_CITE_RANGE, `非法引用格式: ${token}`, span));
    }
  }
  return result;
}

/**
 * Stage 4: 语义分析 Pass（语法期 AST -> 语义期 AST）
 *
 * 完成：
 *   1. 替换 {{var}} 为 Text（数据源：var.txt，缺失报 E_VAR_MISSING）
 *   2. 跨格全局编号：Heading 锚点、Equation 公式、FootnoteRef 脚注
 *   3. 回填 \eqref 与 \cite（数据源：reference.txt）
 *   4. 文末自动追加 Footnotes 与 References 汇总节点
 */
export function runSemanticPass(syntaxAst, { varTxt = "", referenceTxt = "" } = {}) {
  const diagnostics = [];
  const varMap = parseVarTxt(varTxt);
  const refEntries = parseReferenceTxt(referenceTxt);

  // 第 1 遍：展开全局变量 {{var}}
  const varExpandedAst = transform(syntaxAst, (node) => {
    if (node.type === "Var") {
      const name = node.attrs.name;
      if (!varMap.has(name)) {
        diagnostics.push(
          createDiagnostic("error", ERROR_CODES.E_VAR_MISSING, `未定义的全局变量: {{${name}}}`, node.span)
        );
        return { ...N.broken(`未定义变量 {{${name}}}`, `{{${name}}}`), span: node.span };
      }
      return { ...N.text(String(varMap.get(name))), span: node.span };
    }
    return null;
  });

  // 第 2 遍：全局编号与引用解析
  const usedSlugs = new Set();
  const equationMap = new Map();
  const eqRefNodes = [];
  const collectedFootnotes = [];
  let eqCounter = 0;
  let fnCounter = 0;

  walk(varExpandedAst, (node) => {
    if (node.type === "Heading") {
      node.attrs.id = slugify(plainText(node), usedSlugs);
    } else if (node.type === "Equation") {
      eqCounter += 1;
      node.attrs.number = eqCounter;
      if (node.attrs.id) {
        equationMap.set(node.attrs.id, eqCounter);
      }
    } else if (node.type === "EqRef") {
      eqRefNodes.push(node);
    } else if (node.type === "FootnoteRef") {
      fnCounter += 1;
      node.attrs.number = fnCounter;
      collectedFootnotes.push({ number: fnCounter, children: node.children || [] });
    } else if (node.type === "Cite") {
      node.attrs.numbers = expandCiteIds(node.attrs.ids || [], refEntries.length, node.span, diagnostics);
    }
  });

  for (const refNode of eqRefNodes) {
    const num = equationMap.get(refNode.attrs.id);
    if (num == null) {
      diagnostics.push(
        createDiagnostic("error", ERROR_CODES.E_EQREF_MISSING, `找不到对应的公式编号: ${refNode.attrs.id}`, refNode.span)
      );
    } else {
      refNode.attrs.number = num;
    }
  }

  // 文末自动汇总脚注与参考文献
  const finalChildren = [...(varExpandedAst.children || [])];
  if (collectedFootnotes.length > 0) {
    finalChildren.push(N.footnotes(collectedFootnotes));
  }
  if (refEntries.length > 0) {
    finalChildren.push(N.references(refEntries));
  }

  return {
    ast: N.doc(finalChildren),
    diagnostics,
  };
}