# Laup v2 语法总结（按设计文档核对后的实际口径）

> 依据：`docs/laup-v2-language-reference.md`（A 节 = 新稿规范）、实现 `src/laup2/`。
> 本文只写 v2。v2.2（`docs/laup-v2.2-syntax-matrix.md`）是另一份尚未落地的草案，不采用。

## 1. 只有两种格

| 格 | 内容 | 规则 |
|---|---|---|
| Laup 格 | Markdown + Laup 命令/环境 + 数学 | 解析并排版 |
| 代码格 | 原生代码（Python、含 `%%cpp` 的源码…） | 按字面展示，不解析、不执行 |

## 2. 格内的首行声明（只属于 Laup 格）

| 首行 | 含义 |
|---|---|
| `[cpp]` `[python]` `[javascript]` … | **这一格里展示一段代码**（带语言高亮），不执行 |
| `[input]` / `[output]` | 输入 / 输出**对照栏**，纯文本、**不写语言**；相邻的 input+output 合成一张卡 |

- **不存在** `[input:cpp]`：栏位与语言是两件事，这种写法报错。
- **不存在** `[var]`、`var x = 1`、`[references]`：

| 旧写法 | v2 写法 |
|---|---|
| `[var]` / `var x = 1` | 正文写 `{{x}}`，值来自项目变量（`variables.toml`） |
| `[references]` 格 | 正文 `\cite{key}`，条目来自项目文献库（`references.bib`） |
| `\references=[…]` | 同上，已移除 |
| `\varcell=[…]` | 已停用 |
| `\image=[…]` | `![说明](地址)` |
| `[input:cpp]` | `[input]` + 单独一个 `[cpp]` 格 |
| ` ```sample ` 围栏 | 相邻 `[input]` / `[output]` 格 |

> 内核现在的行为：`[var]` / `[references]` 整格当正文显示，并给一条 `W_LEGACY_DECL` 提示指向新写法。

## 3. 正文语法（CommonMark + GFM 表格/删除线）

| 类别 | 写法 |
|---|---|
| 标题 | `# 标题`（也支持 Setext `标题` + `====`） |
| 段落 | 空行分段；中文之间换行不补空格 |
| 强调 | `**粗体**` `*斜体*` `~~删除~~`，也接受 `\textbf{}` `\textit{}` `\sout{}` |
| 列表 / 引用 / 分隔线 | `- ` `1. ` / `> ` / `---` |
| 代码 | 行内 `` `code` ``；多行围栏 ``` ```cpp ``` |
| 链接图片 | `[文字](url)` `![说明](地址)`、`<https://…>` |
| 表格 | GFM 管道表，单元格内横线写 `\|` |
| 数学 | `\(x^2\)` 行内、`\[…\]` 块级（v2.2 才废掉 `$`，v2 仍兼容 `$…$`） |
| 编号公式 | `\begin{equation}` + `\label{eq:id}`，引用 `\eqref{eq:id}` |
| 脚注 | `\footnote{说明}`，文末统一编号 |
| 文献 | `\cite{key}` / `\cite{key1,key2}`（键来自 `references.bib`） |
| 目录 | `\tableofcontents` / `\toc` |
| 变量 | `{{name}}`，不二次解析 |

### 行内命令

`\textbf` `\textit` `\underline` `\sout` `\code` `\math` `\textcolor{颜色}{文字}`
`\colorbox` `\fontsize{字号}{文字}` `\href{url}{文字}` `\url{}` `\footnote` `\eqref` `\cite` `\linebreak`

### 块级环境

`quote` `center` `itemize` `enumerate` `note` `warning` `equation` `stay`（原样）`stay-line`（逐行）
`todo`（`- [ ] / - [x]`）`card`（等级 名称 [备注]）`tree`（`uid` 一行或 `/life-tree/<uid>` 链接）

## 4. 格与格的关系

- 整篇 Notebook 用 `\cellbreak` 分格（页面编辑器里就是一格一个编辑卡）。
- 变量、脚注、公式、文献编号**全篇连续**，脚注与文献只在文末输出一次。
- 文献编号按**正文首次引用顺序**分配（BibTeX 口径）；库里有 100 条，没被引用的不进文末表。

## 5. 明确不支持

原始 HTML（按文本显示）、`\raw`、`\usepackage` / `\input` / `\include`、自定义宏、GFM 任务列表（用 `todo`）、GFM 脚注（用 `\footnote`）。

## 6. 排版约定（渲染面板与 PDF 同一套）

- A4 版心 210×297mm，页边 18mm/16mm；宋体 11.5pt、行距 1.75；正文两端对齐 + 首行缩进 2 字符。
- 段落缩进、标题层级、代码块、表格、图注在**屏幕预览和打印 PDF 上一致**（同一份分页结果）。
- 样式定制（主题令牌）暂不开放。
