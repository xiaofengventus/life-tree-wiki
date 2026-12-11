/**
 * Laup v2 → LaTeX 排版插件。
 *
 * 独立插件：不改 laup2 内核、不改现有 PDF 导出（pdfExport.js）、不改任何构建配置。
 *
 * 管线：源码 → parse（内核解析器）→ applySemantics（内核语义层：编号 / 脚注 / 公式号 / 引用）
 *       → 类型化 AST 逐节点翻译成 LaTeX 源码。
 *
 * 产物是一个 .tex（ctexart + xelatex，中文走 xeCJK + fontspec），由 xelatex 排版，
 * 字形、换行、分页全部交给 TeX，不再依赖浏览器测量和 pdf-lib 嵌字体，
 * 因此不会出现现有导出那种乱码。
 *
 * 用法：
 *   import { typesetLatex } from '@/laup2/plugins/latex'
 *   const { tex, assets, diagnostics } = typesetLatex(src, { title: '我的文档' })
 *   // 1. 把 tex 写成 main.tex
 *   // 2. assets 每一项写到 path：有 base64 的直接解码写入，有 url 的先 fetch 再写入
 *   // 3. xelatex -interaction=nonstopmode -halt-on-error main.tex   （目录 / 交叉引用需要跑两遍）
 */

import { parse } from '../parser.js'
import { applySemantics } from '../semantic.js'
import { createDiagnostics } from '../diagnostics.js'
import { plainText } from '../ast.js'

// ── 字体 ──────────────────────────────────────────────────────────────
// 默认用项目 public/fonts 里自带的思源字体（系统需已安装同名字体，或通过 options.fonts 改名）。
export const DEFAULT_FONTS = {
  main: 'Source Han Serif SC',
  sans: 'Source Han Sans SC',
  mono: 'JetBrains Mono',
}

// ── 工具：转义 / 颜色 / 字号 ─────────────────────────────────────────
const TEX_ESCAPE = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  $: '\\$',
  '&': '\\&',
  '#': '\\#',
  '^': '\\textasciicircum{}',
  _: '\\_',
  '%': '\\%',
  '~': '\\textasciitilde{}',
}

/** 普通文本转义。单次替换，避免 `\` 被二次转义。 */
export function escapeTex(value) {
  return String(value ?? '')
    .replace(/[\\{}$&#^_%~]/g, (ch) => TEX_ESCAPE[ch])
    .replace(/\r?\n/g, ' ')
}

const CSS_COLORS = {
  black: '000000', white: 'FFFFFF', red: 'D32F2F', green: '2E7D32', blue: '1565C0',
  orange: 'EF6C00', purple: '6A1B9A', gray: '757575', grey: '757575', yellow: 'F9A825',
  brown: '6D4C41', pink: 'D81B60', skyblue: '87CEEB', navy: '1B2A4A', teal: '00796B',
}

/** Laup 颜色（命名色 / #rgb / #rrggbb）→ 6 位大写 hex，不认识返回 null。 */
function hexOf(raw) {
  const value = String(raw ?? '').trim().toLowerCase()
  if (!value) return null
  if (CSS_COLORS[value]) return CSS_COLORS[value]
  let hex = value.startsWith('#') ? value.slice(1) : value
  if (/^[0-9a-f]{3}$/.test(hex)) hex = hex.split('').map((c) => c + c).join('')
  return /^[0-9a-f]{6}$/.test(hex) ? hex.toUpperCase() : null
}

/** 屏幕像素（96dpi）→ pt（1pt = 1/72in）。 */
const ptOf = (px) => (Number(px) * 72 / 96).toFixed(2)

const SECTION_CMDS = ['section', 'subsection', 'subsubsection', 'paragraph', 'subparagraph']
const MATH_ENVS = new Set([
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
])

/** 公式标签：只留 ASCII，保证 \label / \eqref 两端一致。 */
const eqLabel = (id) => `eq:${String(id ?? '').replace(/[^A-Za-z0-9-]+/g, '-') || 'x'}`

// ── 图片 ──────────────────────────────────────────────────────────────
const IMG_DATA = /^data:image\/(png|jpe?g);base64,([A-Za-z0-9+/=]+)$/i
const IMG_URL = /^https?:\/\/[^\s]+?\.(png|jpe?g|pdf)(?:[?#].*)?$/i

function addAsset(c, source, ext) {
  c.figureNo += 1
  const path = `figures/fig-${c.figureNo}.${ext}`
  c.assets.push({ path, ...source })
  return path
}

/**
 * 图片源 → 相对路径（写入 assets）。
 * 认三种：内嵌 png/jpg（data URL）、宿主提供的 attachment:（经 options.attachments 解析）、
 * 外链 png/jpg/pdf。xelatex 不吃 gif / webp / svg，遇到直接跳过并给诊断。
 */
function imagePath(raw, c) {
  let src = String(raw ?? '').trim()
  const att = /^attachment:([\w.\-\u4e00-\u9fa5]+)$/.exec(src)
  if (att) {
    const resolved = c.options.attachments?.[att[1]]
    if (!resolved) {
      c.warn(`附件 ${att[1]} 没有提供，图片已跳过`)
      return null
    }
    src = String(resolved)
  }
  const data = IMG_DATA.exec(src)
  if (data) return addAsset(c, { base64: data[2] }, /png/i.test(data[1]) ? 'png' : 'jpg')
  const url = IMG_URL.exec(src)
  if (url) return addAsset(c, { url: src }, url[1].toLowerCase().replace('jpeg', 'jpg'))
  c.warn(`图片 ${src.slice(0, 40)} 不是 png / jpg / pdf，LaTeX 无法嵌入，已跳过`)
  return null
}

// ── 上下文 ────────────────────────────────────────────────────────────
function createContext(options) {
  return {
    options,
    warnings: [],
    assets: [],
    figureNo: 0,
    cites: new Map(), // 引用编号 → 文献条目，最后生成参考文献表
    warn(message) {
      this.warnings.push({ level: 'warning', message })
    },
  }
}

// ── 行内节点 ──────────────────────────────────────────────────────────
function inline(nodes, c) {
  return (Array.isArray(nodes) ? nodes : []).map((node) => inlineNode(node, c)).join('')
}

function linkTex(node, c) {
  const text = inline(node.children, c)
  const href = String(node.attrs.href || '').trim()
  // 站内锚点 / 相对路径在 PDF 里没有对应物，只保留文字
  if (!/^(https?:|mailto:)/i.test(href)) return text
  const safe = href.replace(/[%#&{}]/g, (ch) => {
    const map = { '%': '\\%', '#': '\\#', '&': '\\&', '{': '%7B', '}': '%7D' }
    return map[ch]
  })
  return `\\href{${safe}}{${text}}`
}

function colorTex(node, c) {
  let out = inline(node.children, c)
  const fg = node.attrs.color ? hexOf(node.attrs.color) : null
  const bg = node.attrs.bg ? hexOf(node.attrs.bg) : null
  if (node.attrs.color && !fg) c.warn(`颜色 ${node.attrs.color} 无法识别，已忽略`)
  if (bg) out = `\\colorbox[HTML]{${bg}}{${out}}`
  if (fg) out = `\\textcolor[HTML]{${fg}}{${out}}`
  return out
}

function citeTex(node, c) {
  const items = node.attrs.items || []
  for (const item of items) c.cites.set(item.number, item)
  if (!items.length) return '\\textsuperscript{[?]}'
  const marks = `\\textsuperscript{[${items.map((item) => item.number).join(', ')}]}`
  return node.attrs.hasMissing ? `${marks}\\textsuperscript{[?]}` : marks
}

function inlineNode(node, c) {
  if (!node) return ''
  const kids = () => inline(node.children, c)
  switch (node.type) {
    case 'Text': return escapeTex(node.attrs.value)
    case 'Break': return '\\\\\n'
    case 'Strong': return `\\textbf{${kids()}}`
    case 'Em': return `\\textit{${kids()}}`
    case 'Del': return `\\sout{${kids()}}`
    case 'Underline': return `\\underline{${kids()}}`
    case 'CodeInline': return `\\texttt{${escapeTex(node.attrs.value)}}`
    case 'Math': {
      const tex = String(node.attrs.tex ?? '').trim()
      if (!tex) return ''
      return node.attrs.display ? `\\[\n${tex}\n\\]` : `$${tex}$`
    }
    case 'Link': return linkTex(node, c)
    case 'Image': {
      const path = imagePath(node.attrs.src, c)
      return path ? `\\includegraphics[height=1.2em]{${path}}` : escapeTex(node.attrs.alt || '')
    }
    case 'Color': return colorTex(node, c)
    case 'Size': {
      const pt = ptOf(node.attrs.size)
      return `{\\fontsize{${pt}}{${(pt * 1.4).toFixed(2)}}\\selectfont ${kids()}}`
    }
    case 'FootnoteRef': return `\\footnote{${kids()}}`
    case 'EqRef': return `\\eqref{${eqLabel(node.attrs.id)}}`
    case 'Cite': return citeTex(node, c)
    case 'Var': return escapeTex(`{{${node.attrs.name}}}`)
    default:
      if (Array.isArray(node.children)) return kids()
      if (typeof node.attrs?.value === 'string') return escapeTex(node.attrs.value)
      c.warn(`未识别的行内节点 ${node.type}，已忽略`)
      return ''
  }
}

// ── 块级节点 ──────────────────────────────────────────────────────────
function blocks(nodes, c) {
  return (Array.isArray(nodes) ? nodes : [])
    .map((node) => blockNode(node, c))
    .filter((text) => text !== '')
    .join('\n\n')
}

function listTex(node, c, depth = 0) {
  const env = node.attrs.ordered ? 'enumerate' : 'itemize'
  const start = Number(node.attrs.start) || 1
  const items = (node.children || []).map((item) => {
    const kids = item.children || []
    const first = kids[0]
    const hasHead = first && first.type === 'Para'
    const head = hasHead ? inline(first.children, c) : ''
    const tail = kids
      .slice(hasHead ? 1 : 0)
      .map((child) => (child.type === 'List' ? listTex(child, c, depth + 1) : blockNode(child, c)))
      .filter(Boolean)
      .join('\n')
    return `\\item ${head}${tail ? `\n${tail}` : ''}`
  })
  if (!items.length) return ''
  // 有序列表从 start 开始：只支持顶层（嵌套计数器不同）
  const reset = node.attrs.ordered && depth === 0 && start > 1 ? `\\setcounter{enumi}{${start - 1}}\n` : ''
  return `${reset}\\begin{${env}}\n${items.join('\n')}\n\\end{${env}}`
}

function codeBlock(lang, value, c) {
  let body = String(value ?? '').replace(/\s+$/, '')
  if (body.includes('\\end{Verbatim}')) {
    c.warn('代码中含 \\end{Verbatim}，导出时已改写')
    body = body.replace(/\\end\{Verbatim\}/g, '\\end{ Verbatim}')
  }
  const label = lang ? `\\par\\noindent{\\small\\ttfamily ${escapeTex(lang)}}\\par\n` : ''
  return `${label}\\begin{Verbatim}[breaklines=true,fontsize=\\small,frame=single]\n${body}\n\\end{Verbatim}`
}

function figureBlock(node, c, { placement = 'htbp', width = '0.9\\linewidth' } = {}) {
  const caption = String(node.attrs.caption || node.attrs.alt || '').trim()
  const path = imagePath(node.attrs.src, c)
  if (!path) return caption ? `\\noindent ${escapeTex(caption)}` : ''
  const cap = caption ? `\n\\caption{${escapeTex(caption)}}` : ''
  return `\\begin{figure}[${placement}]\n\\centering\n\\includegraphics[width=${width}]{${path}}${cap}\n\\end{figure}`
}

function tableTex(node, c) {
  const head = node.attrs.head || []
  const rows = node.attrs.rows || []
  const align = node.attrs.align || []
  const cols = Math.max(1, head.length, ...rows.map((row) => row.length))
  const letters = Array.from({ length: cols }, (_, i) => ({ center: 'c', right: 'r' }[align[i]] || 'l'))
  const line = (cells) => {
    const out = []
    for (let i = 0; i < cols; i += 1) out.push(inline(cells[i] || [], c))
    return `${out.join(' & ')} \\\\`
  }
  const out = [`\\begin{longtable}{|${letters.join('|')}|}`]
  if (node.attrs.caption) out.push(`\\caption{${escapeTex(node.attrs.caption)}} \\\\`)
  out.push('\\hline')
  if (head.length) {
    out.push(line(head), '\\hline', '\\endhead')
  }
  for (const row of rows) out.push(line(row), '\\hline')
  out.push('\\end{longtable}')
  return out.join('\n')
}

function todoTex(node, c) {
  const items = (node.attrs.items || []).map((item) => {
    const text = Array.isArray(item.text) ? inline(item.text, c) : escapeTex(item.text)
    return `\\item[\\texttt{${item.done ? '[x]' : '[ ]'}}] ${text}`
  })
  return items.length ? `\\begin{itemize}\n${items.join('\n')}\n\\end{itemize}` : ''
}

function cardTex(node, c) {
  const name = Array.isArray(node.attrs.name) ? inline(node.attrs.name, c).trim() : escapeTex(node.attrs.name)
  const color = hexOf(node.attrs.color) || '87CEEB'
  const rows = (node.attrs.rows || []).map((row) => {
    const value = Array.isArray(row.value) ? inline(row.value, c) : escapeTex(row.value)
    return row.label
      ? `\\textbf{${escapeTex(row.label)}} & ${value} \\\\ \\hline`
      : `\\multicolumn{2}{|l|}{${value}} \\\\ \\hline`
  })
  return [
    '\\begin{center}',
    '\\begin{tabular}{|l|p{0.72\\linewidth}|}',
    '\\hline',
    `\\multicolumn{2}{|l|}{\\cellcolor[HTML]{${color}}\\textbf{${name || '分类卡片'}}} \\\\ \\hline`,
    ...rows,
    '\\end{tabular}',
    '\\end{center}',
  ].join('\n')
}

function sampleTex(node) {
  return (node.attrs.panes || [])
    .map((pane) => {
      const label = pane.kind === 'output' ? '输出' : '输入'
      return `\\par\\noindent\\textbf{${label}}\n\\begin{Verbatim}[breaklines=true,frame=single]\n${String(pane.value ?? '')}\n\\end{Verbatim}`
    })
    .join('\n')
}

function envTex(node, c) {
  const { name, mode, value } = node.attrs
  if (mode === 'raw') {
    if (MATH_ENVS.has(name)) return `\\begin{${name}}\n${value ?? ''}\n\\end{${name}}`
    return codeBlock('', value ?? '', c) // stay：原样输出
  }
  if (mode === 'items') {
    const items = (Array.isArray(value) ? value : []).map((item) => `\\item ${inline(item.children, c)}`)
    if (!items.length) return ''
    const env = name === 'enumerate' ? 'enumerate' : 'itemize'
    return `\\begin{${env}}\n${items.join('\n')}\n\\end{${env}}`
  }
  const inner = blocks(Array.isArray(value) ? value : [], c)
  if (name === 'quote' || name === 'center') return `\\begin{${name}}\n${inner}\n\\end{${name}}`
  if (name === 'note' || name === 'warning') {
    const label = name === 'note' ? '注' : '警告'
    const color = name === 'warning' ? 'B00020' : '1565C0'
    return `\\begin{quote}\n{\\bfseries\\color[HTML]{${color}} ${label}：}\n${inner}\n\\end{quote}`
  }
  if (name !== 'stay-line') c.warn(`环境 ${name} 没有 LaTeX 对应，按普通正文输出`)
  return inner
}

function blockNode(node, c) {
  if (!node) return ''
  switch (node.type) {
    case 'Doc':
      return blocks(node.children, c)
    case 'Heading': {
      const level = Math.min(6, Math.max(1, Number(node.attrs.level) || 1))
      const title = inline(node.children, c)
      if (level === 6) return `\\par\\noindent\\textbf{${title}}`
      const cmd = SECTION_CMDS[level - 1]
      // 不编号的 section*，手动写进目录（hyperref 需要 phantomsection 才能跳转）
      return `\\${cmd}*{${title}}\n\\phantomsection\\addcontentsline{toc}{${cmd}}{${escapeTex(plainText(node))}}`
    }
    case 'Para':
      return inline(node.children, c)
    case 'Quote':
      return `\\begin{quote}\n${blocks(node.children, c)}\n\\end{quote}`
    case 'Center':
      return `\\begin{center}\n${blocks(node.children, c)}\n\\end{center}`
    case 'Hr':
      return '\\noindent\\rule{\\linewidth}{0.4pt}'
    case 'Code':
      return codeBlock(node.attrs.lang || '', node.attrs.value, c)
    case 'Sample':
      return sampleTex(node)
    case 'Math': {
      const tex = String(node.attrs.tex ?? '').trim()
      if (!tex) return ''
      return node.attrs.display ? `\\[\n${tex}\n\\]` : `$${tex}$`
    }
    case 'Equation': {
      const tex = String(node.attrs.tex ?? '').trim()
      const label = node.attrs.id ? `\\label{${eqLabel(node.attrs.id)}}` : ''
      // 多行公式（含 \\ 或 &）要套 aligned，否则 equation 环境会报错
      const body = /\\\\|&/.test(tex) ? `\\begin{aligned}\n${tex}\n\\end{aligned}` : tex
      return `\\begin{equation}${label}\n${body}\n\\end{equation}`
    }
    case 'Image':
      return figureBlock(node, c)
    case 'Cover':
      return figureBlock(node, c, { placement: 'p', width: '\\linewidth' })
    case 'Table':
      return tableTex(node, c)
    case 'Todo':
      return todoTex(node, c)
    case 'Card':
      return cardTex(node, c)
    case 'TreeEmbed': {
      const title = node.attrs.title ? ` · ${escapeTex(node.attrs.title)}` : ''
      return `\\par\\noindent\\textit{研究树 ${escapeTex(node.attrs.id)}${title}}`
    }
    case 'References': {
      const entries = Array.isArray(node.attrs.entries) ? node.attrs.entries : []
      return entries
        .map((entry, i) => `\\noindent [${i + 1}] ${escapeTex(typeof entry === 'string' ? entry : entry?.text ?? '')}\\par`)
        .join('\n')
    }
    case 'Toc':
      return '\\tableofcontents'
    case 'List':
      return listTex(node, c)
    case 'Env':
      return envTex(node, c)
    case 'Broken': {
      c.warn(`语法错误：${node.attrs.message || '未识别的语法'}`)
      const msg = String(node.attrs.message || '').replace(/\s+/g, ' ')
      return `% ${msg}\n\\par\\noindent\\textcolor[HTML]{B00020}{\\texttt{${escapeTex(node.attrs.src || '')}}}`
    }
    case 'Footnotes':
      return ''
    default:
      if (Array.isArray(node.children)) return blocks(node.children, c)
      c.warn(`未识别的块节点 ${node.type}，已忽略`)
      return ''
  }
}

// ── 参考文献 ──────────────────────────────────────────────────────────
function entryText(item) {
  const entry = item.entry || {}
  if (typeof entry.text === 'string') return entry.text
  const fields = entry.fields && typeof entry.fields === 'object' ? entry.fields : entry
  const parts = [
    fields.author || fields.authors,
    fields.title,
    fields.journal || fields.booktitle || fields.publisher,
    fields.year,
  ].filter(Boolean).map(String)
  return parts.length ? parts.join('. ') : String(item.key ?? '')
}

function bibliographyTex(c) {
  if (!c.cites.size) return ''
  const items = [...c.cites.values()].sort((a, b) => a.number - b.number)
  const lines = items.map((item) => `\\noindent [${item.number}] ${escapeTex(entryText(item))}\\par`)
  return `\\section*{参考文献}\n\\addcontentsline{toc}{section}{参考文献}\n${lines.join('\n')}`
}

// ── 导言区 ────────────────────────────────────────────────────────────
/** 导言区：ctexart + xeCJK（fontset=none，中文字体由 fontspec 指定，与项目字体对齐）。 */
export function buildPreamble({ title = '', author = '', fonts = {} } = {}) {
  const f = { ...DEFAULT_FONTS, ...fonts }
  return [
    '\\documentclass[11pt,a4paper,fontset=none]{ctexart}',
    '\\usepackage[top=18mm,bottom=18mm,left=16mm,right=16mm]{geometry}',
    '\\usepackage{fontspec}',
    `\\setmainfont{${f.main}}`,
    `\\setsansfont{${f.sans}}`,
    `\\setmonofont{${f.mono}}`,
    `\\setCJKmainfont{${f.main}}`,
    `\\setCJKsansfont{${f.sans}}`,
    `\\setCJKmonofont{${f.mono}}`,
    '\\usepackage{xcolor}',
    '\\usepackage{amsmath}',
    '\\usepackage{array}',
    '\\usepackage{longtable}',
    '\\usepackage{colortbl}',
    '\\usepackage{fancyvrb}',
    '\\usepackage[normalem]{ulem}',
    '\\usepackage{graphicx}',
    '\\usepackage{hyperref}', // 必须最后加载
    '\\setlength{\\parindent}{2em}',
    `\\title{${escapeTex(title)}}`,
    `\\author{${escapeTex(author)}}`,
    '\\date{\\today}',
  ].join('\n')
}

function firstHeadingText(doc) {
  const heading = (doc.children || []).find((node) => node.type === 'Heading' && node.attrs.level === 1)
  return heading ? plainText(heading) : null
}

/**
 * Laup 源码 → LaTeX。
 *
 * @param {string} source
 * @param {{
 *   title?: string,                 // 文档标题；缺省取第一个一级标题
 *   author?: string,
 *   titlePage?: boolean,            // 是否输出 \maketitle，默认 true
 *   variables?: Record<string, unknown>,
 *   mode?: 'edit'|'strict',
 *   mathDelimiters?: 'dollar'|'jupyter',
 *   attachments?: Record<string, string>,  // attachment:名字 → data URL
 *   fonts?: { main?: string, sans?: string, mono?: string },
 * }} options
 * @returns {{ tex: string, assets: Array<{path: string, base64?: string, url?: string}>, diagnostics: object[] }}
 */
export function typesetLatex(source, options = {}) {
  const c = createContext(options)
  const { doc, diagnostics } = parse(String(source ?? ''), {
    mode: options.mode,
    mathDelimiters: options.mathDelimiters,
  })
  // 与 typeset() 同一套语义 pass：编号、目录、脚注、公式号、变量
  applySemantics(doc, {
    variables: options.variables || {},
    report: createDiagnostics(diagnostics),
    diagnostics,
  })

  const title = options.title ?? firstHeadingText(doc) ?? 'Laup 文档'
  const body = blocks(doc.children, c)
  const preamble = buildPreamble({ title, author: options.author, fonts: options.fonts })
  const maketitle = options.titlePage === false ? '' : '\\maketitle\n'
  const tex = [
    preamble,
    '\\begin{document}',
    maketitle + body,
    bibliographyTex(c),
    '\\end{document}',
    '',
  ].join('\n')

  return {
    tex,
    assets: c.assets,
    diagnostics: [...diagnostics, ...c.warnings],
  }
}
