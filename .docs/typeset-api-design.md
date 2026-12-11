# 网页端排版引擎 API 设计（草案）

> 目标：**一份内容，多种版式输出** —— 书籍、微信公众号、网页、PDF 共用同一套内容模型。
> 现状参照：`src/utils/uiPdf.js` 的 `life-pdf-layout/1`（页面块模型）。

---

## 一、为什么 `uipdf` 走不通

`life-pdf-layout/1` 的块类型是：

```
paragraph / heading / image / gallery / formula / tree / card / divider / pageBreak
```

问题不在实现，而在**模型层次**：

1. **把版式写进了内容**：`pageBreak`、`columns`、`density`、`template` 是排版参数，却被存进文档；
2. **一页一页地写**：内容只能按「这一页放什么」来组织，无法回流（reflow）；
3. **换目标就得换内容**：同一篇文章出公众号要重写，出网页要重写；
4. **导出只能靠打印**：因为文档里没有语义，没法再排版成 PDF。

结论：**文档必须只描述语义，版式必须是 `(文档, 目标配置)` 的纯函数**。这是新设计的第 0 条原则。

---

## 二、分层架构

```
源码（Laup / Markdown / 旧 uipdf JSON）
      │ parse
      ▼
┌─────────────────────────────┐
│ RichDoc（唯一内容模型）      │  ← 只描述"有什么"，不描述"放哪里"
│  meta / blocks / assets     │
└─────────────────────────────┘
      │ normalize + transform
      ▼
┌─────────────────────────────┐
│ Layout（版式层）             │  ← flow（流式）｜paged（分页）
│  theme tokens + profile     │
└─────────────────────────────┘
      │ emit
      ▼
  HTML+CSS ｜ 公众号内联 HTML ｜ Page[] ｜ PDF ｜ 图片
```

三层的边界要硬：

- **RichDoc**：不含任何 CSS、页码、分栏、分页；
- **Layout**：只读 RichDoc，产出与目标相关的中间结果；
- **Emit**：只做序列化，不再改内容。

---

## 三、核心 API

### 3.1 创建引擎

```ts
import { createTypeset, presets } from 'laup-typeset'

const ts = createTypeset({
  target: 'wechat',            // 'web' | 'wechat' | 'book' | 'pdf' | 自定义
  theme: presets.wechat.default,
  fallbacks: {
    math: ['katex-inline', 'image', 'text'],   // 降级链，从左到右尝试
    table: ['native', 'scroll', 'image'],
    footnote: ['endnote', 'inline'],
  },
  assets: {
    resolve: (src) => media.resolve(src),      // attachment: / 相对路径 / 媒体库
    toAbsolute: (src) => cdn.absolute(src),    // 公众号必须绝对 https
  },
  plugins: [lifeTreePlugin()],
})
```

### 3.2 渲染

```ts
const out = await ts.render(source, {
  syntax: 'laup',            // 'laup' | 'markdown' | 'uipdf-json'
  meta: { title, author, date },
  toc: true,
  footnotes: true,
  signal,                    // 可取消
})
```

`out` 是统一结果对象，字段随目标而变：

```ts
interface RenderedDoc {
  target: string
  model: 'flow' | 'paged'
  html?: string            // web / wechat
  css?: string             // web 才有（wechat 为空，全部内联）
  pages?: Page[]           // paged 才有
  outline: HeadingItem[]
  assets: AssetRef[]       // 需要上传/预加载的资源
  warnings: Diagnostic[]   // 降级与不支持项的诊断
  stats: { blocks, pages?, chars }
}
```

### 3.3 分页结果 → PDF

```ts
const pdfBytes = await ts.toPdf(out, {
  pageSize: 'A5',          // 'A4' | 'A5' | 'B5' | [w,h]
  margins: [18, 16, 18, 16],
  header: (page) => `${page.index + 1}`,
  footer: (page) => meta.title,
})
```

`Page` 是平台无关的绘制指令，PDF 只是其中一种 emit：

```ts
interface Page {
  width: number; height: number
  ops: Array<
    | { type: 'text'; x; y; text; size; font; color; bold? }
    | { type: 'line'; x1; y1; x2; y2; width; color }
    | { type: 'rect'; x; y; w; h; fill; stroke? }
    | { type: 'image'; x; y; w; h; src }
    | { type: 'link'; x; y; w; h; href }
  >
}
```

同一个 `Page[]` 可以输出 **PDF / Canvas / SVG / 打印**，不用重排。

---

## 四、内容模型 RichDoc

```ts
interface RichDoc {
  meta: { title, subtitle?, author?, date?, lang? }
  blocks: Block[]
  assets: AssetRef[]
}

type Block =
  | Heading      { level, text, id }
  | Paragraph    { runs: InlineRun[] }
  | List         { ordered, items: Paragraph[][] }
  | Quote        { blocks: Block[] }
  | CodeBlock    { lang, code, caption? }
  | Table        { caption?, align, head: Cell[][], rows: Cell[][][] }
  | Figure       { src, alt, caption?, width? }
  | Math         { tex, display }
  | Callout      { kind: 'note'|'tip'|'warning', blocks }
  | Divider
  | FootnoteDef  { id, blocks }
  | Toc
  | Embed        { kind, payload }        // 扩展点：tree / sample / 视频

type InlineRun =
  | { kind: 'text', text }
  | { kind: 'strong'|'em'|'del'|'underline', children: InlineRun[] }
  | { kind: 'color', color, children }
  | { kind: 'size', size, children }
  | { kind: 'code', text }
  | { kind: 'link', href, children }
  | { kind: 'math', tex }
  | { kind: 'footnote-ref', id }
```

**关键约定**

- 没有 `pageBreak` 块：分页由 `breakBefore: 'page'` 这种**语义提示**表达，只在 paged 目标生效；
- 没有 `columns`：分栏属于 theme；
- 旧 `life-pdf-layout/1` 可以无损迁移：`pageBreak` → `breakBefore`，`card/gallery` → `Figure/Callout`。

---

## 五、目标配置（Target Profile）

```ts
interface TargetProfile {
  name: string
  model: 'flow' | 'paged'

  capabilities: {
    nodes: Block['type'][]            // 原生支持哪些块
    css: 'none' | 'inline' | 'scoped' // 公众号 = none（必须内联）
    math: 'katex' | 'svg' | 'image' | 'text'
    table: 'native' | 'scroll' | 'none'
    svg: boolean
    externalImages: 'any' | 'whitelist' | 'none'
    links: 'inline' | 'footnote'      // 公众号常把外链转文末
    maxImageWidth: number
  }

  theme: ThemeTokens
  hooks?: {
    transformTree?(doc: RichDoc): RichDoc
    decorate?(block, html, ctx): string
    afterRender?(out: RenderedDoc): RenderedDoc
  }
}
```

### 内置目标的能力矩阵

| 能力 | web | wechat | book | pdf |
|---|---|---|---|---|
| 布局模型 | flow | flow | paged | paged |
| CSS | 外部样式表 | **全部内联** | 打印样式 | 无 |
| 公式 | KaTeX | PNG / SVG data-URI | 矢量 | 矢量 |
| 表格 | 原生 + 横向滚动 | 压缩列宽 / 转图 | 跨页重表头 | 跨页重表头 |
| 外链 | 正常 | 转文末注释 | 正常 | 可点击 |
| 分页 | — | — | ✅ | ✅ |
| 目录页码 | — | — | ✅ | ✅ |

---

## 六、主题 Token

只允许 token，不允许直接写 CSS —— 公众号要把 token 翻译成 inline style，书要做「章首下沉」「页眉字体」，都靠同一份 token：

```ts
interface ThemeTokens {
  typography: {
    bodyFont, monoFont
    fontSize, lineHeight, paragraphSpacing
    headingScale: [2.2, 1.7, 1.35, 1.15, 1, 0.95]
    letterSpacing?
  }
  colors: { text, muted, accent, background, rule, codeBg, quoteBar }
  spacing: { block, section, page }
  page: { size, margin, columns }
  components: {
    quote: { barWidth, indent, background }
    code: { padding, radius, lineHeight }
    table: { cellPadding, borderColor, headBg }
    figure: { captionSize, align }
  }
}
```

`presets.wechat.default` / `presets.book.a5` / `presets.web.article` 就是三份 token 预设。

---

## 七、降级与诊断

每个目标声明能力，引擎按 `fallbacks` 依次尝试，并在 `warnings` 里如实记录：

```ts
{ code: 'FALLBACK_MATH_IMAGE', blockId: 'b12', target: 'wechat',
  message: '公众号不支持行内 KaTeX，已转为 2x PNG；可考虑简化公式' }
```

原则：**宁可降级并告知，也不要静默丢内容**。

---

## 八、插件（自定义语法）

现有的 `sample`、`lifetree`、`cite` 都走这一层，不用改核心：

```ts
export function lifeTreePlugin(): TypesetPlugin {
  return {
    name: 'life-tree',
    blocks: {
      Tree: (node, ctx) => {
        if (ctx.target === 'wechat' || ctx.target === 'book')
          return ctx.image(node.previewPng)     // 导出预渲染图
        return ctx.html(`<div class="life-tree">…</div>`)
      },
    },
    inline: {
      Cite: (node, ctx) => ctx.target === 'wechat'
        ? `[${node.number}]`
        : `<sup>${node.number}</sup>`,
    },
  }
}
```

---

## 九、包结构

```
packages/typeset/
  src/
    core/        parse.ts  normalize.ts  ast.ts  migrate-uipdf.ts
    layout/      flow.ts   paged.ts   linebreak.ts   measure.ts
    targets/     web.ts  wechat.ts  book.ts  pdf.ts
    emit/        html.ts  inline-style.ts  pdf.ts  canvas.ts
    plugin/      define.ts  registry.ts
    index.ts
  presets/       web.article.ts  wechat.default.ts  book.a5.ts
```

运行时约束：

- 核心**零 DOM 依赖**（可以在 Worker / Node 跑），量字体用 `fontkit` 或预生成的度量表；
- 浏览器端需要 DOM 时（如 KaTeX 转图）走可选的 `browser` 子入口；
- 所有产物是字符串 / 指令数组，**不存全局状态**，同一页可多次渲染。

---

## 十、迁移路径

1. **P0**：RichDoc + flow 布局 + `web` / `wechat` 两个目标（先把公众号跑通）；
2. **P1**：`paged` 布局 + `Page[]` + PDF emit（吃掉 `uipdf` 的存量）；
3. **P2**：插件化 `sample` / `lifetree` / `cite`，删掉 `life-pdf-layout/1`；
4. **P3**：`epub` / `email` 这类新目标只写 profile，不碰核心。

---

## 十一、验收标准

- 同一份 Laup 源码，`render({target:'web'})`、`render({target:'wechat'})`、`render({target:'book'})` 三份产物**内容一致**；
- 公众号产物中 `<style>` 为 0、所有元素带 inline style；
- 书本产物有目录、页码、脚注在页底、章节另起页；
- 任一降级都出现在 `warnings` 里，数量可断言（用于回归测试）。
