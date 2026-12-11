/**
 * 工程级资源文件：var.txt / reference.txt / include.txt / theme.css
 *
 * 这四份文件不属于任何一格，按工程整体生效：
 *   · var.txt        key = value，正文 {{key}} 的唯一取值来源
 *   · reference.txt  一行一条，自动编号 1..N，正文用 \cite{1} / \cite{1-3}
 *   · include.txt    一行一条 \include<包名> 或 \include"路径"，给全文挂扩展包
 *   · theme.css      覆盖正文排版样式（选择器写 .laup-* 或 .laup-doc 下的元素）
 */

export const RESOURCE_FILES = [
  {
    key: 'varTxt',
    path: 'var.txt',
    label: '全局变量',
    hint: '一行一条 key = value；正文里写 {{key}} 取用，# 或 % 开头是注释',
    placeholder: ['# 工程级全局变量（key = value）', 'version = 1.0', 'author = 徐凌'].join('\n'),
  },
  {
    key: 'referenceTxt',
    path: 'reference.txt',
    label: '参考文献库',
    hint: '一行一条，自动编号 1..N；正文用 \\cite{1} 或 \\cite{1-3} 引用',
    placeholder: ['第一条文献：作者. 标题. 期刊, 2024.', '第二条文献：作者. 书名. 出版社, 2023.'].join('\n'),
  },
  {
    key: 'includeTxt',
    path: 'include.txt',
    label: '依赖包',
    hint: '一行一条 \\include<包名> 或 \\include"本地路径"；std/md、std/latex、std/laup 已默认加载',
    placeholder: ['\\include<std/plotly-vue>'].join('\n'),
  },
  {
    key: 'themeCss',
    path: 'theme.css',
    label: '样式覆写',
    hint: '只写排版样式（.laup-* 选择器）；@import / 外链字体 / position 定位 / 外链 url() 会被忽略',
    placeholder: ['.laup-doc { --laup-border: #d8dee4; }', '.laup-h1 { letter-spacing: .04em; }'].join('\n'),
  },
]

/** 四份文件都从空开始：工程没有写过就是空字符串 */
export function emptyResources() {
  return { varTxt: '', referenceTxt: '', includeTxt: '', themeCss: '' }
}

/** 补齐缺字段（老工程记录里没有 resources） */
export function normalizeResources(value) {
  const base = emptyResources()
  if (!value || typeof value !== 'object') return base
  for (const key of Object.keys(base)) {
    if (typeof value[key] === 'string') base[key] = value[key]
  }
  return base
}

/**
 * 非空、非注释的行数 —— 资源管理器里的角标
 */
export function countEntries(text) {
  return String(text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('%') && !line.startsWith('//')).length
}

/**
 * 主题安全策略（theme.css 是「工程文件」，但 .lanb 会在人之间传）：
 *   · 只允许普通规则与 @media / @supports / @container / @layer；
 *     @import / @font-face / @keyframes 这类会拉外部资源或改写全局的块整块丢弃；
 *   · 丢弃能执行代码的旧式属性（expression / javascript: / behavior / -moz-binding）；
 *   · 丢弃 position: fixed / sticky / absolute 与 z-index —— 主题只能排版，不能糊一层盖住界面；
 *   · url() 只放行 data:image 与文档内锚点，避免主题变成跟踪像素；
 *   · 输出时转义 `</`，即使拼进导出 HTML 的 <style> 也不会提前闭合标签。
 */

const DANGEROUS_DECL = /expression\s*\(|(?:javascript|vbscript)\s*:|-moz-binding\s*:|behavior\s*:/i;
const BLOCKED_AT = /^@(font-face|keyframes|-webkit-keyframes|page|counter-style|property)\b/i;
const ALLOWED_AT = /^@(media|supports|container|layer)\b/i;

/**
 * 把 theme.css 清洗并作用域化到某个容器上。
 *
 * 命名保持直观：`容器 选择器` 为常规写法，`:root` 换成容器本身；
 * 以类 / 属性 / 伪类开头的选择器再加一条 `容器选择器`（如 `.nb-theme.laup-doc`），
 * 这样写在根元素上的变量覆写也能生效。
 *
 * @param {string} css
 * @param {string} scopeSelector - 例如 `.nb-theme`
 */
export function compileThemeCss(css, scopeSelector) {
  const cleaned = String(css || "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@(?:import|charset|namespace)[^;{}]*;/gi, "");
  return compileRules(cleaned, scopeSelector).replace(/<\//g, "<\\/");
}

function compileRules(input, scopeSelector) {
  const scope = String(scopeSelector || "").trim();
  if (!input.trim() || !scope) return "";

  let out = "";
  let i = 0;

  while (i < input.length) {
    const open = input.indexOf("{", i);
    if (open === -1) break;

    const selector = input.slice(i, open).trim();
    let depth = 1;
    let j = open + 1;
    while (j < input.length && depth > 0) {
      if (input[j] === "{") depth += 1;
      else if (input[j] === "}") depth -= 1;
      j += 1;
    }
    const body = input.slice(open + 1, j - 1);

    if (BLOCKED_AT.test(selector)) {
      // 整块丢弃（外链字体 / 动画 / 分页规则）
    } else if (ALLOWED_AT.test(selector)) {
      const inner = compileRules(body, scope);
      if (inner.trim()) out += `${selector} {\n${inner}}\n`;
    } else if (selector.startsWith("@")) {
      // 其余 at-rule 一律不放行，避免绕过上面的规则
    } else {
      const declarations = sanitizeDeclarations(body);
      if (!declarations) {
        i = j;
        continue;
      }
      const scoped = selector
        .split(",")
        .map((raw) => scopeSelectorOf(raw.trim(), scope))
        .filter(Boolean)
        .join(", ");
      if (scoped) out += `${scoped} {${declarations}}\n`;
    }

    i = j;
  }

  return out;
}

/** 按分号切声明，但跳过括号与引号内的分号（data URL 里就有 `;base64`） */
function splitDeclarations(body) {
  const parts = [];
  let buf = "";
  let depth = 0;
  let quote = "";

  for (const ch of String(body)) {
    if (quote) {
      buf += ch;
      if (ch === quote) quote = "";
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      buf += ch;
      continue;
    }
    if (ch === "(") depth += 1;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    if (ch === ";" && depth === 0) {
      parts.push(buf);
      buf = "";
      continue;
    }
    buf += ch;
  }
  parts.push(buf);
  return parts.map((part) => part.trim()).filter(Boolean);
}

function sanitizeDeclarations(body) {
  return splitDeclarations(body)
    .filter((decl) => {
      if (DANGEROUS_DECL.test(decl)) return false;
      // 主题不参与布局定位：防止用 fixed/absolute + z-index 盖出假界面
      if (/^position\s*:/i.test(decl) && /(?:fixed|sticky|absolute)/i.test(decl)) return false;
      if (/^z-index\s*:/i.test(decl)) return false;
      // url() 只允许内嵌图片与文档内锚点，外链一律不加载
      const url = decl.match(/url\s*\(\s*(['"]?)([^'")]*)\1\s*\)/i);
      if (url && !/^(?:data:image\/|#)/i.test(url[2])) return false;
      return true;
    })
    .join("; ");
}

function scopeSelectorOf(selector, scope) {
  if (!selector) return "";
  if (selector === ":root" || selector === "html" || selector === "body") return scope;

  // 已经在作用域里了，不重复加前缀
  if (selector === scope || selector.startsWith(`${scope} `) || selector.startsWith(`${scope}.`)) {
    return selector;
  }

  if (selector.startsWith(":root ")) {
    return `${scope} ${selector.slice(6)}`;
  }

  const descendant = `${scope} ${selector}`;
  // 根元素自身的覆写（.laup-doc 之类）：补一条不带空格的组合选择器
  if (/^[.[:]/.test(selector)) return `${descendant}, ${scope}${selector}`;
  return descendant;
}

/**
 * 主题里被忽略的写法（编辑器里提示作者）。只做提示，不改原文。
 * @returns {string[]}
 */
export function themeCssWarnings(css) {
  const text = String(css || "");
  const list = [];
  if (/@import\b/i.test(text)) list.push("@import");
  if (/@font-face\b/i.test(text)) list.push("@font-face");
  if (/@keyframes\b/i.test(text)) list.push("@keyframes");
  if (/expression\s*\(/i.test(text)) list.push("expression()");
  if (/(?:javascript|vbscript)\s*:/i.test(text)) list.push("javascript: URL");
  if (/(?:-moz-binding|behavior)\s*:/i.test(text)) list.push("behavior");
  if (/position\s*:\s*(?:fixed|sticky|absolute)/i.test(text)) list.push("position: fixed/absolute");
  if (/z-index\s*:/i.test(text)) list.push("z-index");
  if (/url\s*\(\s*['"]?(?!#|data:image\/)/i.test(text)) list.push("外链 url()");
  return list;
}
