# 语法与 API 归档清单

> 归档日期：2026-11-20
> 范围：`src/laup/core`、`src/laup/extensions`、`src/utils/*`、`src/notebook/renderer.js`
> 用途：作为「类型化语法内核」改造前的**基线快照**。改造时逐条对照，避免遗漏或重复实现。

---

## 1. 当前有几条渲染管线

| 管线 | 入口函数 | 解析器 | 中间产物 | 典型使用处 |
|---|---|---|---|---|
| Laup | `render(source, 'html')` | `laup/core`（手写扫描器） | AST → HTML | Notebook 单元格、`/laup` 编辑器、阅读页 |
| Markdown | `markdownToSafeHtml(source)` | micromark + GFM + math | HTML 字符串 | 文章编辑器 Markdown 单元格、Markdown 导入 |
| 富文本 | `editor.getHtml()` | wangEditor（Slate） | HTML 字符串 | 富文本编辑器正文 |

后两条最终都汇入 `sanitizeHtml` + `renderFormulaNodes`；Laup 走 `laup/core` 自己的白名单自检 + `DOMPurify`。

---

## 2. Laup 语法清单

### 2.1 块级命令（`BLOCK_COMMANDS`）

| 语法 | 产出节点 | 说明 |
|---|---|---|
| `\h1{...}` … `\h6{...}` | `Heading` | 1–6 级标题 |
| `\hr` | `Hr` | 分隔线 |
| `\tableofcontents` | `Toc` | 目录（依赖 Heading） |
| `\linebreak` | `LineBreak` | 强制换行 |
| `\raw{html}` | `Raw` | 唯一 HTML 逃生舱；发布路径拒收 |

### 2.2 环境（`\begin{...}`）

| 名称 | 内容模式 | 支持嵌套 | 产出节点 | 备注 |
|---|---|---|---|---|
| `quote` | blocks | ❌ | `Quote` | 内部可再写块 |
| `center` | blocks | ❌ | `Center` | 居中 |
| `itemize` | items | ❌ | `List` | `\item` 起项 |
| `enumerate` | items | ❌ | `List` | 有序 |
| `equation` | raw tex | ❌ | `Equation` | 可写 `{eq:id}` |
| `stay` | raw | ❌ | `Stay` | 完全原样 |
| `stay-line` | inline-lines | ❌ | `StayLine` | 只保留换行，**不解析块级语法** |

> 缺陷 D2：所有环境都「扫到第一个 `\end{同名}` 就收尾」，没有深度计数 → 同名嵌套必错。

### 2.3 数据块（`\name=[ ... ]`）

| 名称 | 字段 | 产出节点 | 归属 |
|---|---|---|---|
| `table`（别名 `excel`） | `column` / `row` / `caption` / `align` | `Table` | 核心 |
| `image` | `src` / `alt` / `caption` | `Image` | 核心 |
| `tree` | `id` / `title` / `caption` / `height` | `Tree` | 站点扩展 |
| `references` | 条目数组 | `References` | 站点扩展 |

### 2.4 行内命令（`CMD` 表）

| 命令 | 参数 | 产出节点 |
|---|---|---|
| `\textcolor{颜色}{内容}` | 2 | `Color` |
| `\fontcolor{颜色}{内容}` | 2 | `Color`（别名） |
| `\colorbox{背景}{内容}` | 2 | `Color`（背景色） |
| `\fontsize{8-72}{内容}` | 2 | `Size` |
| `\textbf{...}` | 1 | `Strong` |
| `\textit{...}` | 1 | `Emph` |
| `\underline{...}` | 1 | `Underline` |
| `\sout{...}` | 1 | `Del` |
| `\code{...}` | 1 | `Code` |
| `\math{...}` | 1 | `Math`（行内） |
| `\href{url}{文字}` | 2 | `Link` |
| `\url{url}` | 1 | `Link` |
| `\eqref{id}` | 1 | `EqRef` |
| `\footnote{...}` | 1 | `Footnote` |
| `\linebreak` | 0 | `LineBreak` |

### 2.5 行内简写语法

`**粗体**`、`*斜体*`、`~~删除~~`、`` `代码` ``、`$行内公式$`、`$$块级公式$$`、`[文字](链接)`、`![说明](图片)`。

### 2.6 围栏代码块

| 语言标记 | 渲染 |
|---|---|
| 普通语言（`python` 等） | 代码块 + 高亮 |
| `sample` | 输入 / 输出对照卡 |
| `lifetree` | 生命树预览 |
| `md` / `markdown` | Markdown 单元格（编辑器内） |

### 2.7 宿主层（Notebook 专有）

| 语法 | 说明 |
|---|---|
| `{{变量名}}` | 从 `var` 格插值 |
| `attachment:名称` | 单元格附件（粘贴图片） |
| `[cpp]` / `[input]` / `[output]` | 代码格首行声明 |
| `\cellbreak` | 单元格分隔（导出用） |

---

## 3. Markdown 管线语法

| 类别 | 支持项 |
|---|---|
| GFM | 标题、段落、粗体、斜体、删除线、行内代码、代码块、引用、有序/无序列表、任务列表、表格、链接、图片、分隔线、自动链接 |
| 数学 | `$...$`、`$$...$$`、`\(...\)`、`\[...\]`、裸 LaTeX（白名单命令） |
| 自定义环境 | `stay`（原样）、`stay-line`（逐行换行） |
| 自定义模板 | `\begin{template name="x"}` + `{{占位符}}` |
| 后处理 | 图片自动包 `figure/figcaption`；任务列表转 `todo` 节点；表格包滚动容器 |

---

## 4. AST 节点清单

### 块级（19）

`Doc`、`Heading`、`Para`、`Quote`、`Center`、`Hr`、`LineBreak`、`Toc`、`Raw`、`Broken`、`CodeBlock`、`Image`、`Math`、`Equation`、`List`、`Table`、`Footnote`、`Stay`、`StayLine`

### 行内（14）

`Text`、`Code`、`Strong`、`Emph`、`Del`、`Underline`、`Color`、`Size`、`Link`、`Image`、`Math`、`LineBreak`、`EqRef`、`Footnote`

### 扩展节点（4）

`Sample`、`Citation`、`References`、`Tree`

---

## 5. 函数清单（按模块）

### 5.1 `src/laup/core/index.js`

| 函数 | 作用 |
|---|---|
| `compile(src, opts)` | 源码 → `{ ast, warnings, stats }` |
| `render(src, target, opts)` | 源码 → `{ output, parts, warnings, stats }` |
| `defineExtension(pack)` | 装载宿主扩展 |
| `listExtensions()` / `uninstallExtensions(names)` | 扩展管理 |
| `extensionSnippets()` | 扩展提供的插入片段 |
| `dataBlockTypeNames()` | 已登记的数据块类型名 |

### 5.2 `src/laup/core/whitelist.js`

| 函数 | 作用 |
|---|---|
| `auditHtml(html)` | 产物白名单自检，返回违规项 |
| `assertHtmlSafe(html)` | 有违规即抛错 |
| `allowEntries({tags, attrs, styleProps, owner})` | 扩展登记白名单 |
| `isTagAllowed(tag)` / `isAttrAllowed(attr)` | 单项查询 |
| `CORE_TAGS` / `CORE_ATTRS` / `CORE_STYLE_PROPS` | 核心名单 |

### 5.3 `src/laup/extensions/life.js`

| 函数/常量 | 作用 |
|---|---|
| `lifeElements(options)` | 站点扩展包工厂 |
| `parseSample(text)` | 代码案例切输入/输出 |
| `sampleHtml(node, index)` | 渲染样例卡 |
| `SAMPLE_LANG` / `SAMPLE_ATTR` / `PACK_NAME` | 常量 |

### 5.4 `src/utils/markdown.js`

| 函数 | 作用 |
|---|---|
| `markdownSyntaxToHtml(md, depth?)` | Markdown → HTML（含 stay / 模板） |
| `markdownToSafeHtml(md)` | 上面的结果再清洗 + 公式节点升级 |

### 5.5 `src/utils/stayBlock.js`

| 函数 | 作用 |
|---|---|
| `normalizeStayBlocks(md)` | 展开 `stay` / `stay-line`，返回 `{source, blocks}` |
| `restoreStayBlocks(html, blocks)` | 占位段落换回 `div[data-life-stay]` |

### 5.6 `src/utils/docTemplate.js`

| 函数 | 作用 |
|---|---|
| `collectTemplates(src)` | 收取 `\begin{template}` 声明 |
| `collectTemplateUsages(src, templates)` | 调用换占位标记 |
| `splitSections(body)` | 按 `#` 切小节 |
| `fillTemplate(usage, def)` | `{{占位符}}` 替换 |
| `renderTemplateUsages(html, usages, renderMarkdown)` | 占位段落换回渲染结果 |

### 5.7 `src/utils/latexScan.js`

| 函数 | 作用 |
|---|---|
| `scanLatexInText(text)` | 文本 → `text/math` 片段 |
| `upgradeTextLatex(documentNode)` | 文本层裸 LaTeX 升级成公式节点 |
| `normalizeLatexDelimiters(md)` | `\(\)` `\[\]` → `$` 系 |
| `wrapTopLevelLineBreaks(tex)` | 块级公式顶层换行处理 |
| `MATH_COMMANDS` / `LATEX_MAX_LENGTH` | 白名单与上限 |

### 5.8 `src/utils/formula.js`

| 函数 | 作用 |
|---|---|
| `renderLatex(latex, displayMode, opts)` | KaTeX 渲染单条公式 |
| `renderFormulaNodes(html)` | 把 `[data-life-math]` 全部渲染 |
| `cleanLatex(value)` | 截断 + trim |
| `MAX_FORMULA_LENGTH` | 4000 |

### 5.9 `src/utils/sanitizeHtml.js`

| 函数 | 作用 |
|---|---|
| `sanitizeHtml(html)` | 白名单清洗（标签/属性/协议/style） |

### 5.10 `src/utils/richHtml.js`

| 函数 | 作用 |
|---|---|
| `decorateRichHtml(html, {codeCopy})` | 代码高亮、样例卡升级、复制按钮、表格包裹 |
| `setMarkdownCellRenderer(fn)` | 注册 Markdown 单元格渲染器 |
| `installCodeCopyHandler()` | 全局复制按钮事件 |

### 5.11 `src/utils/codeSample.js`

| 函数 | 作用 |
|---|---|
| `parseCodeSampleText(text)` | 切输入/输出 |
| `codeSampleHtml(text, index)` | 生成样例卡 HTML |
| `CODE_SAMPLE_LANGUAGE` / `CODE_SAMPLE_ATTR` | 常量 |

### 5.12 `src/utils/markdownCell*.js`

| 函数 | 作用 |
|---|---|
| `renderMarkdownCellSource(source)` | Markdown 单元格 → 正文 HTML |
| `createMarkdownCellNode(source)` | 生成 `pre>code[language=md]` 节点 |
| `isMarkdownCellLanguage(name)` | 语言识别 |
| `markdownCellSummary(source)` | 单元格摘要 |
| `createMarkdownCellView({editor, wrapper})` | 编辑器内代码/预览浮层 |

### 5.13 `src/notebook/renderer.js`

| 函数 | 作用 |
|---|---|
| `runCellSource(cell, scope, ...)` | 单格渲染（分派 laup / code / var） |
| `renderLaupHtml(source, scope)` | 一段 Laup 源码 → HTML |
| `renderNotebookDoc(source)` | 整篇 Notebook → HTML |
| `parseLaupDoc(text)` | 拆成单元格 |
| `preprocess(source, cell, scope)` | 插值、附件占位 |
| `restoreAttachments(html, atts)` | 占位还原成 data URL |
| `collectRefBlocks/stripRefBlocks/mergeRefBlocks/buildRefPool` | 参考文献池 |
| `planCodePanes/migrateCodeCells/codeFence/sampleFence` | 代码格与样例卡 |
| `exportLaupDoc(cells, scope)` | Notebook → Laup 源码 |
| `sanitizeHtml(html)` | Notebook 专用 DOMPurify 清洗 |

### 5.14 `src/utils/codeLang.js`

`normalizeLang`、`parseFirstLineLang`、`languageOptions`、`parseCodeDecl`、`isDeclarable`、`highlightLaupCode`、`CODE_FENCE_LANG`、`PANE_INPUT/PANE_OUTPUT`。

### 5.15 外部脚本

| 文件 | 作用 |
|---|---|
| `scripts/laup-pdf.mjs` | Laup → 独立 HTML → 无头 Chromium → 矢量 PDF |

---

## 6. 每种语法的「类型化」现状

| 语法单元 | 有明确类型？ | 有返回值（节点）？ | 支持嵌套？ | 两管线一致？ |
|---|---|---|---|---|
| 行内命令（`\textbf` 等） | ✅ 命令表 | ✅ AST 节点 | ✅ | ✅ 基本一致 |
| 行内简写（`**` `$`） | ⚠️ 正则 | ✅ | ✅ | ⚠️ 各写一遍 |
| 块级命令（`\h1`） | ⚠️ 白名单 Set | ✅ | — | ❌ Markdown 用 `#` |
| 环境（`\begin`） | ⚠️ if/switch | ✅ | ❌ 无深度计数 | ❌ stay 两份实现 |
| 数据块（`\table=[`） | ✅ schema | ✅ | — | ❌ Markdown 用管道表 |
| 图片 | ⚠️ 三条路径 | ✅ | — | ❌ |
| 表格 | ⚠️ 两套语法 | ✅ | — | ❌ |
| 模板 `\begin{template}` | ❌ 仅字符串占位 | ❌ 不是节点 | ❌ | ❌ 只在 Markdown |

---

## 7. 已知缺陷与不一致（改造清单）

| 编号 | 问题 |
|---|---|
| D1 | `stay` / `stay-line` 在 Markdown 与 Laup 各实现一遍，行为易分叉 |
| D2 | 环境不支持同名嵌套（无深度计数），嵌套会吞掉后半篇 |
| D3 | `stay-line` 内 `#` 不解析（Laup 只跑行内；Markdown 合成单段） |
| D4 | `\begin{template}` 只在 Markdown 管线，Notebook 不可用 |
| D5 | 表格有两套语法（管道表 / `\table=[ ]`），校验规则不同 |
| D6 | 图片有三条路径（md / `\image=` / 编辑器上传），清洗规则分散 |
| D7 | 两套白名单：`sanitizeHtml.js`（DOM 清洗）与 `whitelist.js`（产物自检） |
| D8 | 裸 LaTeX 识别只在 Markdown 管线；Laup 依赖 `$` 与行内命令 |
| D9 | 未知命令行为不一致：Laup 产出 `Broken` 节点并告警，Markdown 原样输出 |
| D10 | 环境名正则原先不允许连字符（已修，`stay-line` 才可用） |

---

## 8. 对应「类型化内核」的注册表映射（草案）

| 现状 | 注册表条目 |
|---|---|
| `BLOCK_COMMANDS` Set | `defineCommand({ scope:'block', signature })` |
| `readEnv` 的 if/switch | `defineEnvironment({ content:'blocks'|'raw'|'inline-lines', nesting:true })` |
| `SCHEMAS`（dataBlock） | `defineDataBlock({ fields, build })` |
| `CMD` 表 | `defineCommand({ scope:'inline', args })` |
| `Stay` / `StayLine` | `content:'raw'` / `content:'inline-lines'`（可改为 `blocks` 让 `#` 生效） |
| 两套白名单 | 合并为「节点 → 允许的 HTML 形状」一份声明，渲染器与自检共用 |
| Markdown 与 Laup | `parse(syntax)` 只决定语法，之后共用同一 AST 与渲染器 |

**验收目标**：上表每一行在注册表里只出现一次，三个目标（HTML / 公众号 / PDF）各自只写渲染函数。
