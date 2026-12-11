# Markdown 与 LaTeX 解析能力说明

本文档说明「从 Markdown 导入正文」面板目前能解析哪些语法，以及安全边界。
解析入口：[`src/utils/markdown.js`](../src/utils/markdown.js) 的 `markdownToSafeHtml`。

## 解析流程

```
原始 Markdown
   │
   ▼
normalizeLatexDelimiters()   ← 把裸 LaTeX / \( \) \[ \] 归一化为 $...$ / $$...$$
   │
   ▼
micromark + gfm + math       ← 语法解析为 HTML
   │
   ▼
sanitizeHtml()               ← 白名单标签 + 属性消毒，危险 HTML 全部移除
   │
   ▼
decorateRichHtml()           ← 代码高亮（Prism）+ 表格横向滚动
   │
   ▼
renderFormulaNodes()         ← 用 KaTeX 渲染 data-life-math 节点
```

## 支持的 Markdown 语法（GFM）

| 类别        | 语法                     | 说明                          |
| ----------- | ------------------------ | ----------------------------- |
| 标题        | `#` ~ `######`           | 一到六级标题                  |
| 段落 / 换行 | 空行分段；行尾两空格换行 |                               |
| 粗体        | `**文字**` 或 `__文字__` |                               |
| 斜体        | `*文字*` 或 `_文字_`     |                               |
| 删除线      | `~~文字~~`               | GFM                           |
| 行内代码    | `` `代码` ``             |                               |
| 代码块      | 三个反引号围栏          | 支持语言见下文                |
| 引用        | `> 引用文本`             |                               |
| 无序列表    | `-` / `*` / `+`          |                               |
| 有序列表    | `1.`                     |                               |
| 任务列表    | `- [x]` / `- [ ]`        | GFM                           |
| 表格        | `\| 列 \| 列 \|` 分隔行  | GFM，自动横向滚动             |
| 链接        | `[文本](url)`            | 仅允许 http/https/mailto/站内 |
| 图片        | `![alt](url)`            | 自动包裹 figure+figcaption    |
| 分隔线      | `---`                    |                               |
| 自动链接    | 直接写 URL               | GFM                           |

## 数学公式（LaTeX / KaTeX）

支持以下四种写法，最终都由 KaTeX 渲染：

### 1. 行内公式

```markdown
行内公式 $x^2 + y^2 = r^2$ 也可以用 \(x^2 + y^2 = r^2\)。
```

### 2. 独立（块级）公式

```markdown
$$
\int_0^\infty e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}
$$

\[
\sum\_{n=1}^{\infty} \frac{1}{n^2} = \frac{\pi^2}{6}
\]
```

### 3. 中文语境下的裸 LaTeX（自动识别）

为了方便直接粘贴教材/论文内容，**不带 `$` 的裸 LaTeX** 也会被自动识别并包裹成行内公式，例如：

```markdown
位置矢量：\vec{r}(t) = x(t)\vec{i} + y(t)\vec{j} + z(t)\vec{k}
位移：\Delta\vec{r} = \vec{r}(t + \Delta t) - \vec{r}(t)
路程 s = \int \vert{}\mathrm{d}\vec{r}\vert{}
```

自动识别的安全规则：

- 片段必须含 `\命令`（反斜杠 + 字母），且含数学运算符（`= + - * / ^ _ { } ( ) [ ] |`）或常见数学命令（希腊字母、`\vec`、`\frac`、`\int` 等）。
- 以中文 / 全角标点 / 空白 / `` ` `` / `<` `>` / `$` 作为片段边界。
- **跳过**：代码块、行内代码、HTML 标签、已用 `$` 包裹的内容。
- **跳过**：`\newcommand`、`\def`、`\begin`、`\end` 等控制命令开头的片段（避免把宏定义误当公式）。
- 英文长句中混入的 `\command` 可能不会被自动包裹，请手动加 `$`。

## 原样保留块 `\begin{stay}`

Markdown 单个换行会被合并成一行，只有空行才分段。下面两个环境都用来「保留换行」，
区别是**内容要不要继续解析**。

### `stay`：完全原样

```markdown
\begin{stay}
第一行
第二行
  缩进也保留
\end{stay}
```

渲染成一个 `white-space: pre-wrap` 的块：

- 环境内**不参与**任何解析（`#`、`-`、`**`、`$x^2$`、`\textcolor` 都当普通字符）；
- 换行、缩进、连续空格、空行全部保留；
- 内容里的 `<` `>` `&` 会被转义，不会变成 HTML 标签；
- 代码块围栏里的 `\begin{stay}` 只是示例文本，不会触发；
- 没有写 `\end{stay}` 时，环境一直吃到文末（宁可多留，不丢内容）。

### `stay-line`：只保留换行，其余照常解析

```markdown
\begin{stay-line}
第一句 **加粗** 结束
第二句公式 $E=mc^2$
第三句上色 \textcolor{red}{关键词}
\end{stay-line}
```

- 每个换行都保留成独立一行（渲染为 `<br>`）；
- 粗体、斜体、行内代码、行内公式、`\textcolor` 等照常解析；
- 行首缩进会换成不换行空格，避免 4 空格缩进被当成代码块；
- 代码块围栏里的写法同样只是示例；未闭合时吃到文末。

> 选哪个：要「一个字都不改」用 `stay`；要「每句换行但公式照常渲染」用 `stay-line`。
>
> Notebook 的单元格走的是 Laup 渲染器，已在 Laup 核心同步支持这两个环境
> （产物为 `div.laup-stay` / `div.laup-stay-line`），写法与这里完全一致。

## 文档内自定义模板

模板**完全由你自己写**：版式、颜色、分隔线都用普通 Markdown / LaTeX，
需要填空的地方写 `{{名字}}`。系统不预置任何样式，只负责把内容填进去。

```markdown
\begin{template name="oj"}
## 题目描述 *Description*
---
{{题目描述}}

## 输入格式 *Input*
---
{{输入格式}}

## 输出格式 *Output*
---
{{输出格式}}
\end{template}

\begin{oj}
# 题目描述
给出一个图的邻接矩阵，再给出指定顶点 $v_0$……

# 输入格式
第一行输入 $t$，表示有 $t$ 个测试实例

# 输出格式
每行输出 $v_0$ 到某个顶点的最短距离和最短路径
\end{oj}
```

规则：

- `{{名字}}` 取「调用里 `# 名字` 这一节的正文」，可以是多段 Markdown；
- `{{content}}` 取整段正文（含小节标题），适合只做一层外框的模板；
- 找不到对应小节时填空字符串，不报错；
- 模板里一个占位符都没有时，内容直接接在模板后面；
- 标题允许写 `# 中文 | English`，两种写法都能匹配到 `{{中文}}`；
- 只有**已声明**的名字才会被当成模板，`\begin{aligned}`、`\begin{cases}` 等 LaTeX 环境不受影响；
- 定义只在本份源码内有效（Notebook 里即同一个 Markdown 单元格）；
- 模板与内容里的 Markdown、公式、`stay` / `stay-line` 都照常工作；
- 代码围栏里的写法只是示例；未闭合的调用按字面量保留。

想给模板加颜色、字号、分隔线，就在模板正文里直接写：

```markdown
\begin{template name="warn"}
**\textcolor{#c0392b}{注意}**

{{内容}}
\end{template}
```

## 代码高亮语言（Prism）

代码块围栏后可指定语言，目前已加载：

`bash` `c` `cpp` `csharp` `go` `java` `javascript` `json` `kotlin` `lua`
`markdown` `markup`（html/xml） `php` `python` `r` `ruby` `rust` `sql`
`swift` `typescript` `visual-basic` `yaml` `groovy` `jsx`

别名会被归一化：`js→javascript`、`ts→typescript`、`py→python`、`sh/shell→bash`、
`cs→csharp`、`c++→cpp`、`md→markdown`、`yml→yaml`、`html/xml→markup`、`txt/text→plain`。

未在列表中的语言会按纯文本显示（不高亮）。

## 安全限制

- **不执行原始 HTML**：`allowDangerousHtml: false`，所有 `<script>`、`<iframe>`、事件属性等被移除。
- **协议白名单**：链接只允许 `http:`、`https:`、`mailto:`、站内相对路径；图片只允许 `https:` 和站内。
- **标签白名单**：见 `sanitizeHtml.js` 的 `ALLOWED_TAGS`，其余标签会被解包（保留内容）或丢弃。
- **公式长度上限**：单个公式 ≤ 4000 字符，超出报错；整篇 Markdown ≤ 50 万字符。
- **KaTeX 安全选项**：`trust: false`，禁止 `\href`、`\includegraphics` 等需要信任的命令；
  `throwOnError: false`，公式出错时显示红色错误文本而非抛出异常。

## 编辑器面板

编辑器工具栏提供 **富文本 / Markdown** 模式切换：

- **富文本模式**：使用 wangEditor 可视化编辑（原有方式）。
- **Markdown 模式**：直接在文本框编写 Markdown + LaTeX，带「代码 / 预览」标签页。
  - 点击工具栏的 **Markdown** 按钮切换；切换时会把当前富文本 HTML 自动转回 Markdown 源码。
  - **代码** 标签：编写 Markdown / LaTeX 源码。
  - **预览** 标签：实时渲染（输入即更新），所见即所得。
  - 编写过程中 Markdown 自动同步为 HTML 存入正文（防抖 300ms），提交/存草稿时内容始终最新。
  - 切回 **富文本** 模式时，Markdown 会转回 HTML 并载入富文本编辑器。

此外，「从 Markdown 导入正文」面板仍可作为快速插入工具使用：

- **代码**：在文本框编写 Markdown / LaTeX。
- **预览**：实时渲染（输入后约 200ms 防抖），所见即所得。

点击「插入到光标处」会把渲染后的安全 HTML 插入到富文本编辑器当前光标位置。

## 待办：OJ 题面原语（暂缓）

对照 OJ 题目页截图，现有能力已覆盖：样例双栏卡（```` ```sample ````）、复制按钮、行内公式、表格、代码高亮。
以下四个「渲染原语」讨论后暂缓实现：

| 优先级 | 原语 | 语法 | 产物 |
| --- | --- | --- | --- |
| 必需 | 双语小节标题 | `## 题目描述 \| Description` | `<h2 data-life-section><span>中文</span><em>English</em></h2>` + 下划线 |
| 必需 | 样例下载按钮 | 现有 `sample` 卡片每栏加「下载」 | 输入存 `sample-0.in`、输出存 `sample-0.out` |
| 可选 | 提示块 | `> [!NOTE]` / `[!WARNING]` | 带左侧色条的提示条 |
| 可选 | 题面元信息 | `\begin{meta}` | 时间/内存/难度徽标行 |

设计约定：新增原语只补「结构与样式钩子」，题面版式仍由用户用 `\begin{template}` 自己拼。
