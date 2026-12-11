# Laup v2 语法规范

> 状态：设计草案。第 A 节定义新稿的目标规范，不等同于当前实现；第 B 节保留现有内核参考，用于阅读和迁移旧稿。本文不定义 Jupyter 集成、Papilot 对接或 PDF 排版器。

## A. 新稿规范

本文中「必须」表示格式或处理要求，「建议」表示推荐写法。「兼容」表示读入旧稿时可以接受，不是新稿的推荐写法。

### A.1 文档与单元格

`.laup` 是正文源文件，以 UTF-8 保存；一个项目可另带同目录的 `variables.toml` 与 `references.bib`。网站 Notebook 只有两种格：

| 格类型 | 源文内容 | 处理规则 |
|---|---|---|
| `laup` | Markdown、已注册的 Laup 命令和环境、数学 | 解析并排版，不执行。示例代码使用 Markdown 围栏。 |
| `code` | 原生代码，例如 Python，或含 `%%cpp` 的源码 | 按字面保存和展示，不交给 Laup 解析，不执行。语言用于展示，不改变源码。 |

- `.laup` 序列化必须显式保存格类型、边界与顺序，不得从首行、语言或正文内容反推宿主格类型。空格、空单元格、末尾换行、原生代码里的 `\cellbreak` 和 `%%cpp` 必须能往返。**具体文件封装语法待定**；旧的 `\cellbreak` 是兼容读入格式，不满足这份往返契约。
- `[input]` 和 `[output]` 仅在 Laup 格首行独占一行时识别。其余内容是纯文本；相邻的 `[input]` 后接 `[output]` 合成一个对照示例，单独出现则各显示一栏。不支持 `[input:cpp]`，也不把这些格视为代码执行结果。
- 新稿用围栏代码替代 `[cpp]` 等旧式展示代码声明。兼容读入时，这些声明仍属 Laup 格，不得自动变成原生 Code 格。
- 项目变量是文档输入，不来自 Code 格或运行结果。同一 `.laup` 文档内可以统一解析目录、公式标签和参考文献；不建立跨文档状态，也不新增宿主跨格运行机制。

### A.2 Markdown 基线与解析优先级

以 [CommonMark 0.31.2](https://spec.commonmark.org/0.31.2/) 为目标基线，覆盖段落、标题、引用、列表与缩进、围栏和缩进代码块、行内代码、强调、链接、图片、自动链接、实体和换行。表格与删除线是 **GFM 扩展**，不是 CommonMark 本体；不因此启用其他 GFM 扩展。原始 HTML 按文本显示，HTML 注释可忽略，`\raw` 按字面显示，不提供 HTML 直通入口。这是明确的兼容偏离，而非完整 CommonMark 合规声明。

1. **先识别格，再解析正文。** Code 格、示例正文、Markdown 代码块和代码跨度优先保护；其中的 `$`、`{{name}}`、`\begin{card}` 不触发扩展。兼容字符串读入另按其原有分格规则处理。
2. **块级扩展只在块边界生效。** Laup 环境起止标记各独占一行（起始行可带该环境声明的参数），按同名配对。普通段落中的同名文字不隐式开启块。`card`、`todo`、`tree` 由 Laup 解析，不进入数学引擎。
3. **正文按 CommonMark 的结构解析，再在可解析的行内位置识别扩展。** 行内代码与转义优先；链接目标、图片地址、代码和数学正文不作变量替换。普通文字在既定规则下保留 Markdown 原意。
4. **表格先定列，再解析单元格行内内容。** 表格正文用 `\|` 表示字面管道；新稿中的代码跨度若需在 GFM 表格内包含管道，也写成 `\|`。现有 Laup 还接受反引号内未转义的 `|`，属于兼容行为；导出 Markdown 时不得依赖它。

### A.3 LaTeX 式标记与数学

| 类别 | 新稿写法 | 规则 |
|---|---|---|
| 行内与块级数学 | `\(x^2\)`、`\[\frac{a}{b}\]` | 块级写法放在独立块；兼容 `$…$`、`$$…$$`，字面美元符号可写 `\$`。 |
| 编号公式 | `\begin{equation}` 内用 `\label{eq:energy}` | 标签在同一文档内唯一；正文使用 `\eqref{eq:energy}`，支持前向引用。兼容旧式 `\begin{equation}{eq:energy}`。 |
| 文献与脚注 | `\cite{knuth1984}`、`\cite{key1,key2}`、`\footnote{说明}` | 文献按键查找，显示编号由渲染目标生成；脚注参数解析行内内容。 |
| LaTeX 同义写法 | `\textbf{…}`、`\textit{…}`、`\underline{…}`、`\href{地址}{标题}`、`\textcolor{颜色}{文本}` | 仅支持 Laup 已注册的参数形状；已有 Markdown 等价写法时，推荐 Markdown。 |
| Laup 专用块 | `\begin{card}`、`\begin{todo}`、`\begin{tree}` | 仅借用环境拼写，不是标准 LaTeX 环境；导出时必须转换。 |

数学区不解析 Markdown、变量或 Laup 文本命令。能否排版某个数学命令，由目标渲染器的支持清单决定；不承诺完整宏包兼容。正文不能用 `\usepackage`、`\input`、`\include` 或自定义宏加载代码、文件或宏包。导出器不得将未识别的正文标记直接作为可执行 TeX 写入产物。遇到未知命令、未知环境或未闭合结构，应保留可见源文并提供定位诊断；未解析的引用不得误指向其他条目。

### A.4 项目变量与文献

**变量。** `variables.toml` 使用 [TOML 1.0](https://toml.io/en/v1.0.0)；首版可引用值限定为顶层字符串、有限整数或浮点数、布尔值。变量名匹配 `[A-Za-z_][A-Za-z0-9_]*`，区分大小写。`{{title}}` 在 Laup 普通文本中替换为值的文本表示，不再次解析为 Markdown、LaTeX 或 HTML；缺值时保留占位符并报诊断。配置重复键、无效 TOML 或不支持的值应报告问题，不静默覆盖。不执行表达式。

```toml
title = "能量与质量"
year = 2026
```

**文献。** `references.bib` 使用 BibTeX 条目结构；同一库中的引用键必须唯一，正文按键精确匹配。多条引用用逗号分隔；未知或重复键应报告诊断。没有变量或引用时可以省略对应文件；分享引用这些输入的源稿时，应将相关文件一并提供。

```bibtex
@book{knuth1984,
  author = {Donald E. Knuth},
  title = {The TeXbook},
  year = {1984},
  publisher = {Addison-Wesley}
}
```

旧稿仍按旧规则读入 `[var]`、`[references]` 和数字引用；迁移时保留赋值的原文及文献条目次序。自由文本条目不能可靠拆分为 BibTeX 字段时，保留原文并提示人工补齐，不猜测作者、年份或引用键。外部文件与旧内嵌来源不隐式混用；迁移应明确选择来源。

### A.5 导出契约

| 目标 | 要求 |
|---|---|
| Markdown（`.md`） | 标题、正文、列表、链接等输出为标准 Markdown；表格与删除线使用 GFM；代码使用保留语言标记的围栏；公式保留数学定界符，数学显示取决于阅读器。变量展开为文本，文献引用与脚注可降级为编号及文末列表；卡片、待办、输入输出等降级为可读块。 |
| LaTeX（`.tex`） | 生成可编译的文档和所需的文献资源（使用外部文献库时可随附 `.bib`）。由模板选择宏包，公式、标签和引用转换为 LaTeX 对应结构；代码只排版。非数学文本按上下文转义，未支持的内容须降级或诊断。 |

`.md` 与 `.tex` 是单向转换产物，不要求反向恢复 Notebook 格、配置文件或 Laup 扩展。保真往返只由 `.laup` 源格式承诺。PDF 排版器后续消费同一份文档结构，不改变本规范。

### A.6 验收示例

- Laup 格中 `` `{{title}}` `` 保持字面，普通文字中的 `{{title}}` 展开；值含 `**` 也不产生粗体。
- 围栏里的 `\begin{card}` 和 Code 格里的 `\cellbreak` 不触发正文语法或切格。
- 普通 Markdown 引用式链接不得被误认成 `[语言]` 格声明；GFM 表格的转义管道不新增列。
- 同一公式被前文 `\eqref` 引用时能正确解析；未知标签、未知文献键和重复定义会报告诊断。
- `.laup` 保存后重开保留空格、格类型和源码；同一稿件可导出可读 Markdown 与可编译 LaTeX，不运行任何 Code 格。

## B. 现有内核与旧稿参考

本节的语法、类型和 API 描述用于理解目前的解析器，不覆盖第 A 节的新稿规范。外部变量与文献、键式引用、新式公式标签、显式格序列化、Markdown / LaTeX 导出均是目标能力，不应视为已经交付。

### 三条实现规则

1. **写法可以不同，类型必须相同**：`**粗体**` 与 `\textbf{粗体}` 都产出 `Strong` 节点。
2. **数学区不解析命令**：`$...$` 与 `$$...$$` 的内容整体是一个 `Math` 节点，里面的 `\textcolor`、`{{var}}`、`**` 一律原样交给数学渲染器。
3. **所有节点同形**：`{ type, attrs, children, span }`，`span` 是源码行号区间，用于诊断定位。

### 0.1 CommonMark 兼容

正文按 **CommonMark（外加 GFM 表格 / 删除线）** 解析。下面是**当前支持的完整清单**（不是「本轮新增」清单；ATX 标题、列表、引用、围栏等一直是支持的）：

- ATX / Setext 标题（`# 标题`、`标题\n====`、`标题\n----`）
- 段落、引用、有序 / 无序列表、围栏代码块、分隔线、转义字符
- 行内代码、强调、删除线
- 行内链接 / 图片，含 `title`：`[文字](地址 "标题")`、`![图](地址 '标题')`
- 引用式链接：`[文字][id]`、`[文字][]`、`[文字]`（定义 `[id]: 地址 "标题"` 不输出）
- 自动链接：`<https://example.com>`、`<a@b.com>`
- 硬换行：行尾两个空格，或行尾一个 `\`
- HTML 实体：数字实体（`&#65;`、`&#x4e2d;`）+ 常用命名实体（`&amp;`、`&copy;`…）；代码段内不解码
- HTML 注释（`<!-- … -->`）不产出内容

**有意不支持**（安全与语法唯一性取舍，不是遗漏）：

- **原始 HTML**：一律转义成文本（`<div>` 只显示字面量）。入库 HTML 必须 100% 由 Laup 产出。
- **`\raw`**：不解析（直通 HTML 的通道，发布时不允许）。
- **GFM 任务列表 / GFM 脚注**：Laup 用 `todo` 环境与 `\footnote{}`，不再引入第二套写法。

---

## 1. 块级语法

| 语法 | 产出类型 | 属性 | 说明 |
|---|---|---|---|
| `# 标题` … `###### 标题` | `Heading` | `level` | Markdown 写法 |
| `\h1{标题}` … `\h6{标题}` | `Heading` | `level` | LaTeX 写法 |
| 连续文本行（空行分段） | `Para` | — | 中文之间换行不补空格 |
| `- 项` / `* 项` / `+ 项` | `List` | `ordered:false` | 缩进 ≥ 2 空格成子列表 |
| `1. 项` | `List` | `ordered:true`, `start` | |
| `> 引用` | `Quote` | — | 内部可再写块级语法 |
| `\begin{quote}` | `Quote` | — | 等价写法 |
| `\begin{center}` | `Center` | — | 居中容器 |
| `\begin{itemize}` + `\item` | `List` | `ordered:false` | 多段列表项 |
| `\begin{enumerate}` + `\item` | `List` | `ordered:true` | |
| 围栏代码块（三个反引号） | `Code` | `lang`, `value` | 围栏内不解析任何语法 |
| `---` | `Hr` | — | 分隔线 |
| `\hr` | `Hr` | — | 等价写法 |
| `$$ … $$` | `Math` | `tex`, `display:true` | 数学区，不解析命令 |
| `\begin{equation}{eq:id}` | `Equation` | `id`, `tex`, `number` | 编号由语义层分配 |
| `\begin{stay}` | `Env` | `name`, `mode:'raw'` | **完全原样**，支持同名嵌套 |
| `\begin{stay-line}` | `Env` | `name`, `mode:'blocks'` | 逐行保留，行内/块级语法照常解析 |
| `\begin{note}` / `\begin{warning}` | `Env` | `name`, `mode:'blocks'` | 提示块 |
| `[references]` 格 | `References` | `entries` | 一行一条，自动编号 |
| `\| a \| b \|` + 分隔行 | `Table` | `head`, `rows`, `align` | GFM 管道表 |
| `![说明](地址)` 独占段落 | `Image` | `src`, `alt`, `caption` | |
| `\tableofcontents` / `\toc` | `Toc` | — | 由标题生成 |
| `\raw{html}` | `Text` | — | 不解析：直通 HTML 已禁用，按普通文字输出 |

---

## 2. 行内语法

| Markdown 写法 | 命令写法 | 产出类型 | 属性 |
|---|---|---|---|
| `**粗体**` | `\textbf{粗体}` | `Strong` | — |
| `*斜体*` | `\textit{斜体}` | `Em` | — |
| `~~删除~~` | `\sout{删除}` | `Del` | — |
| — | `\underline{下划线}` | `Underline` | — |
| `` `代码` `` | `\code{代码}` | `CodeInline` | `value` |
| `$x^2$` | `\math{x^2}` | `Math` | `tex`, `display` |
| `[文字](url)` | `\href{url}{文字}` | `Link` | `href` |
| — | `\url{https://…}` | `Link` | `href` |
| `![说明](地址)` | — | `Image` | `src`, `alt` |
| — | `\textcolor{red}{文字}` | `Color` | `color` |
| — | `\fontcolor{red}{文字}` | `Color` | `color`（别名） |
| — | `\colorbox{yellow}{文字}` | `Color` | `bg` |
| — | `\fontsize{18}{文字}` | `Size` | `size`（8–72） |
| — | `\footnote{说明}` | `FootnoteRef` | `number` |
| — | `\eqref{eq:a}` | `EqRef` | `id`, `number` |
| — | `\cite{1,3}` / `\cite{1-3}` | `Cite` | `ids`, `numbers` |
| `\` + 换行 | `\linebreak` | `Break` | — |
| `{{变量名}}` | — | `Var` | `name` → 语义层替换成 `Text` |

---

## 3. 命令注册表（`registry.js`）

| 命令 | 作用域 | 参数签名 | 产出 |
|---|---|---|---|
| `\h1`…`\h6` | block | `{inline}` | `Heading` |
| `\hr` | block | — | `Hr` |
| `\toc` / `\tableofcontents` | block | — | `Toc` |
| `\textcolor` | inline | `{color}{inline}` | `Color` |
| `\fontcolor` | inline | `{color}{inline}` | `Color` |
| `\colorbox` | inline | `{color}{inline}` | `Color(bg)` |
| `\fontsize` | inline | `{number}{inline}` | `Size` |
| `\textbf` | inline | `{inline}` | `Strong` |
| `\textit` | inline | `{inline}` | `Em` |
| `\underline` | inline | `{inline}` | `Underline` |
| `\sout` | inline | `{inline}` | `Del` |
| `\code` | inline | `{text}` | `CodeInline` |
| `\math` | inline | `{text}` | `Math` |
| `\href` | inline | `{text}{inline}` | `Link` |
| `\url` | inline | `{text}` | `Link` |
| `\footnote` | inline | `{inline}` | `FootnoteRef` |
| `\eqref` | inline | `{text}` | `EqRef` |
| `\cite` | inline | `{text}` | `Cite` |
| `\linebreak` | inline | — | `Break` |

参数类型：`inline`（递归解析行内）、`text`（原样字符串）、`color`（`#hex` 或颜色名）、`number`（8–72 整数）。

---

## 4. 环境注册表

| 环境 | 内容模式 | 支持嵌套 | 产出 |
|---|---|---|---|
| `quote` | blocks | ✅ | `Quote` |
| `center` | blocks | ✅ | `Center` |
| `itemize` | items | ✅ | `List` |
| `enumerate` | items | ✅ | `List(ordered)` |
| `stay` | raw | ✅ | `Env(raw)` |
| `stay-line` | blocks + keepLineBreaks | ✅ | `Env(blocks)` |
| `equation` | raw | ✅ | `Equation` |
| ~~`references`~~ | — | — | 已移除：统一用 `[references]` 格 |
| `note` | blocks | ✅ | `Env(tone:note)` |
| `warning` | blocks | ✅ | `Env(tone:warning)` |
| `todo` | 自有形状 | — | `Todo`：一行一项，`- [ ] 事项` / `- [x] 已完成` |
| `card` | 自有形状 | — | `Card`：`name` 可选，行 = 「等级 名称 [备注]」 |
| `tree` | 自有形状 | — | `TreeEmbed`：uid / `/life-tree/<uid>` / 本站完整链接 |

### 4.1 复合块写法

```text
\begin{todo}
- [ ] 写文档
- [x] 修 bug
  这一行接在上一事项后面
\end{todo}

\begin{card}
name 动物界
界 动物界
门 脊索动物门
\end{card}

\begin{tree}
main-tree
主树（可选标题）
\end{tree}
```

- `card` 的 `name` 不写时默认「分类卡片」；以括号包起来的整行视为写法说明，不当内容。
- `tree` 只存入口，不拉取树数据；渲染为 `/life-tree/<uid>` 链接。
- 三个块的源码导出可往返（`export → parse → export` 等价），见 `tests/laup2-blocks.test.mjs`。

内容模式决定解析深度：`raw` 不解析、`lines` 每行一条、`blocks` 走完整块级文法、`items` 按 `\item` 切分。

---

## 5. 语义节点

| 节点 | 产生阶段 | 说明 |
|---|---|---|
| `Toc` | 解析期 | 渲染期用语义层的标题列表填充 |
| `References` | 解析期 | 条目按顺序编号 1..N |
| `Cite` | 解析期 → 语义期回填 | 序号越界产出 `E_CITE_RANGE` |
| `EqRef` | 解析期 → 语义期回填 | 找不到公式产出 `E_EQREF_MISSING` |
| `FootnoteRef` | 解析期 → 语义期编号 | 文末汇总 |
| `Var` | 解析期 → 语义期替换 | 缺失产出 `E_VAR_MISSING` |

---

## 6. 数学区规则（重点）

```text
$ … $        行内数学：整体 Math 节点，内部不做任何解析
$$ … $$      块级数学：同上，display = true
```

- 内部**不认** Laup 命令：`$\textcolor{red}{x}$` 是 `Math`，不是 `Color`；
- 内部**不认** `{{var}}` 与 Markdown 强调；
- 原因：数学源码必须原样交给数学引擎（KaTeX / PDF 公式渲染器）。

**结论**：想用原生颜色/字号命令，就**不要**包 `$`：

```text
\textcolor{red}{线粒体}     → Color 节点（原生）
$\textcolor{red}{x}$        → Math 节点（交给 KaTeX）
```

---

## 7. `\cite` / `references` / `table` 的简化建议

### 7.1 参考文献：数据块 → `[references]` 格

v1 的写法（字段名 + 引号 + 逗号）：

```text
\references=[
    "作者. 标题. 期刊, 2020."
    "作者2. 标题2. 2021."
]
```

v2 只有一种写法 —— **`[references]` 格**，一行一条：

```text
[references]
作者. 标题. 期刊, 2020.
作者2. 标题2. 2021.
```

收益：不用记字段名、不用转义引号、行内可含中文与空格；编号按顺序自动生成。
`\references=[ ]` 数据块与 `\begin{references}` 环境都已移除，避免同一件事有多种写法。

### 7.2 引用：保留 `\cite`，增加区间

```text
\cite{1}      单条
\cite{1,3}    多条
\cite{1-3}    区间（v2 新增）
```

不建议改成 `[1]`：与 Markdown 链接语法冲突，且无法区分正文方括号。

### 7.3 表格：管道表为主，数据块只留给程序生成

| 场景 | 建议写法 |
|---|---|
| 手写表格 | 管道表（`\| a \| b \|` + 分隔行） |
| 需要标题 | 提议 `\begin{table}{表 1 说明}` 包住管道表（待实现） |
| 程序生成 / 单元格含大量换行 | 保留 `\table=[ … ]`（v2 暂未实现数据块） |

理由：表格是二维数据，管道表最直观；数据块的字段式写法只适合机器生成。

### 7.4 图片：字段式 → 简写

```text
\image=[ src="a.png" alt="说明" caption="图注" ]     ← v1
![说明](a.png)                                      ← v2
```

图注可以先用 alt 兜底；需要独立图注时再补 `\begin{figure}…`（待实现）。

---

## 7.5 单元格层（Notebook）

整篇 Notebook 由 `\cellbreak`（独占一行）分隔成格，首行决定格类型：

| 首行 | 格类型 | 说明 |
|---|---|---|
| `[input]` | 输入栏 | 纯文本，**不声明语言** |
| `[output]` | 输出栏 | 纯文本，**不声明语言** |
| `[cpp]` | 代码格 | 语言就是方括号里的名字 |
| `[var]` | 变量格 | 格内写 `name = value`，可多条；不产生输出 |
| `var x = 1` | 变量格 | 单行简写 |
| `[references]` | 文献格 | 一行一条，按顺序编号 |
| 其他 | Laup 格 | 走完整语法 |

规则：

- 相邻的 `[input]` + `[output]` 自动合并成一张案例卡；单独的 input / output 各成一栏；
- **不存在** `[input:cpp]`、`sample` 围栏这类写法 —— 栏位与语言是两件独立的事；
- **跨格连续**：变量、脚注编号、公式编号、文献编号、标题锚点全部在整篇范围内连续；
- 脚注与参考文献**只在文末输出一次**，不会每格重复。

### 变量类型

| 类型 | 写法 | 求值结果 |
|---|---|---|
| 字符串 | `"文本"` / `'文本'` | 字符串 |
| 数字 | `1` / `-2.5` | Number |
| 布尔 | `true` / `false` | Boolean |
| 空值 | `null` | null |
| JSON | `[1,2]` / `{"x":1}` | 数组 / 对象 |
| 裸文本 | `示例` | 原样字符串 |

`[var]` 格里允许裸赋值（`title = "示例"`）；单行简写格必须写 `var`（`var title = "示例"`）。

```text
var title = "示例"
\cellbreak
# {{title}}
\cellbreak
[var]
author = 张三
year = 2026
\cellbreak
[input]
1 2
\cellbreak
[output]
3
```

## 7.6 导出与补全 API

| API | 作用 |
|---|---|
| `exportSource(sourceOrDoc)` | 整篇文档 → 规范化源码（幂等：再导出一次结果不变） |
| `exportCells(source)` | 整篇 Notebook → 源码（保留格声明与 `\cellbreak`） |
| `allCompletions()` | 补全项：格声明 + 命令 + 环境 |
| `commandCompletions()` | 仅命令（带参数签名，如 `\textcolor{color}{content}`） |
| `environmentCompletions()` | 仅环境（自动补 `\begin` / `\end`） |
| `cellCompletions()` | 仅格声明（`[input]`、`[output]`、`[var]`、`[references]`、`[cpp]`…） |

**错误定位**：行内命令与强调容器节点带 `span = { line, column, endLine, endColumn }`，
诊断文本形如：

```text
[warning] E_COMMAND_UNKNOWN 第 2 行第 5 列 未知命令 \nope
```

## 8. 与 v1 的对照

| 能力 | v1 | v2 |
|---|---|---|
| `stay` / `stay-line` | 两套实现，各写一遍 | 一个环境注册项 |
| 嵌套环境 | ❌ 无深度计数 | ✅ 深度配对 |
| `stay-line` 里的 `#` | ❌ 不解析 | ✅ 解析 |
| `\textcolor` 中文 | 走 KaTeX，有中文警告 | 原生 `Color`，无警告 |
| 参考文献 | `\references=[ ]` 数据块 | `[references]` 格 |
| `\cite` 区间 | ❌ | ✅ `1-3` |
| 未知命令 | 行为不一致 | 统一 `Broken` + 诊断 |
| 目标 | HTML only | `targets` 可扩展（HTML 已实现） |

---

## 9. 错误码

| 错误码 | 触发条件 |
|---|---|
| `E_ENV_UNCLOSED` | 环境缺少 `\end{同名}` |
| `E_ENV_UNKNOWN` | 未注册的环境名 |
| `E_COMMAND_UNKNOWN` | 未注册的命令名 |
| `E_ARG_MISSING` | 命令缺少 `{…}` 参数 |
| `E_ARG_UNCLOSED` | 参数花括号未闭合 |
| `E_COLOR` | 颜色值非法 |
| `E_SIZE` | 字号不在 8–72 |
| `E_VAR_MISSING` | `{{变量}}` 没有值 |
| `E_MATH_UNCLOSED` | 公式块缺少结束 `$$` |
| `E_CITE_RANGE` | `\cite` 序号超出文献条数 |
| `E_EQREF_MISSING` | `\eqref` 找不到对应公式编号 |

---

## 10. 已实现 / 未实现

**现有能力**：当前内核提供块级与行内解析、环境与命令注册、目录、脚注、公式编号、文献与变量语义、HTML 渲染和诊断。`parseCells` 可接收由宿主显式标记为 `laup` 或 `code` 的单元格数组；这不代表网站的 `.laup` 文件往返已采用第 A 节的目标格式。

**未实现**：

| 项 | 说明 |
|---|---|
| `sample` 围栏 | 已放弃：对照卡只由相邻 `[input]` / `[output]` 格合并渲染 |
| `lifetree` 围栏 | 生命树预览 |
| var 格 / code 格 | Notebook 单元格层，不在内核 |
| 通用数据块 | `\table=[ … ]` 等字段式语法 |
| PDF 目标 | 需要分页渲染器与字体度量 |
