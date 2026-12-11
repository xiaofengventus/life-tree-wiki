# 正文内容元素规范

> **这份文档是「正文里能出现什么」的唯一事实依据。**
> 目标有两个：让**编辑器与阅读端看到同一个东西**，以及让正文 HTML **可校验、可治理**。
>
> 范围：进入 `posts.content` 的正文 HTML。**不含页面级组件**（见 §2.4）。
> 现行状态：**这份规范描述的是已实现的行为**，不是待建的目标。凡与代码不符处，以代码为准并回改本文。

---

## 1. 三条总原则

### 1.1 唯一真相 = 正文 HTML 字符串

Markdown 不是存储格式，它只有三个入口，最终都产出 HTML：

| 入口 | 代码位置 | 产出 |
| --- | --- | --- |
| 导入面板 | `utils/markdown.js` `markdownToSafeHtml` | 安全 HTML，插入光标处 |
| 编辑器 MD 模式 | 同上（源码/预览双标签页） | 同步为 HTML 存入正文 |
| Markdown 单元格 | `utils/markdownCellRender.js` | 阅读期由 `decorateRichHtml` 替换 |

`$…$` 定界符**不落库**——库里只有 `<span data-life-math>` 节点。

### 1.2 优先寄生，不新增元素类型

新能力的第一选择是**复用 `pre > code`**：用语言标记当类型标签。好处是编辑、撤销、
粘贴、导入导出全部白捡，且**清洗白名单零改动**。

只有当交互复杂到代码块装不下时，才升格为自定义 slate 元素。两条路线在项目里都已有样本。

### 1.3 单一渲染出口

任何正文 HTML 在展示前**必须**过 `utils/richHtml.js` 的 `decorateRichHtml(raw, { codeCopy })`。
绕开它（如 `NodeContentReader.vue`）会导致同一份内容在不同页面表现不一致。

---

## 2. 元素分类

### 2.1 基础元素（wangEditor 内置，靠标签本身表达）

| 元素 | 序列化形状 | 编辑态 | 阅读态 |
| --- | --- | --- | --- |
| 段落 / 标题 | `p` `h1`–`h4` | Slate 节点 | 同标签 + `.post-content` 样式 |
| 强调 | `strong` `em` `u` `s` | 同上 | 同上 |
| 列表 | `ul` `ol` `li` | 同上 | 同上 |
| 引用 | `blockquote` | **只装行内子节点** | 同标签 |
| 链接 | `a[href][target][rel]` | 菜单插入 | `#post-citation-*` / `#post-card-*` 不加 target |
| 图片 | `img[src][alt][loading][referrerpolicy]` | 上传 / 裁剪 | 懒加载 |
| 表格 | `table > thead/tbody > tr > th/td` | 增删行列 | 外包 `.markdown-table-scroll` |
| 代码块 | `pre > code.language-xxx` | 语言下拉 | Prism 高亮 + 复制按钮 |
| 行内样式 | `span/p/...` 上的 `style` | 颜色 / 背景色 / 字号 | 受 `STYLE_TAGS` 限制 |
| 待办 | `div[data-w-e-type="todo"]` + `input[type=checkbox]` | 待办节点 | 复选框禁用态 |

> 编辑器**不渲染裸 LaTeX**，这是设计如此——公式统一走 §2.2 的公式节点。

### 2.2 自研元素

**路线 1：寄生在代码块上（零白名单成本，推荐）**

| 元素 | 语言标记 | 块内约定 | 阅读态 |
| --- | --- | --- | --- |
| 代码块案例 | `sample` | 单独一行 `---` 或 `===` 分隔输入/输出 | `.life-code-sample` 卡片，两栏是 `<pre><code>` |
| Markdown 单元格 | `md` / `markdown` | 无（整块即 Markdown 源码） | `.life-md-cell-body.post-content` |

要点：
- 源码**永远留在文档里**，作者随时改得回，不像旧的"导入"转成 HTML 后源码即丢。
- 编辑器内的"代码/预览"双态是**纯显示层**（`utils/markdownCellView.js`），不进数据，刷新即回编辑态。
- 单侧为空时不渲染该栏；只敲一个 `---` 时保留输入占位栏。

**路线 2：自定义 slate 元素（需在清洗里特判）**

| 元素 | 类型标识 | 序列化形状 | 加载数据 |
| --- | --- | --- | --- |
| 行内公式 | `span[data-life-math="inline"]` | + `data-latex` | 自包含 |
| 块级公式 | `div` / `p[data-life-math="block"]` | + `data-latex` | 自包含 |
| 发文卡片 | `figure[data-life-post-card]` | + `data-life-card`（URL 编码 JSON） | **靠 ID 二次加载** |
| 图片图注 | `figure[data-w-e-type="life-image-caption"]` | `img` + `figcaption` | 自包含 |

> ⚠️ 公式：块级不能待在 `<p>` 里（HTML 解析器会截断段落），`latexScan.js` 有专门的
> `hoistBlocksOutOfParagraphs`。**新增块级元素时必须检查这一条。**

**路线 3：纯标签约定（无自定义属性）**

- 正文引用锚点：`a[href="#post-citation-N"]`
- 卡片锚点：`a[href="#post-card-ID"]`

这两类由 `safeUrl` 特判放行（正常 URL 校验会拒掉裸锚点），且**不加** `target="_blank"`。

### 2.3 纯渲染期产物（**不入库**）

`.code-copy-button`、`.markdown-table-scroll` —— 只在 `decorateRichHtml` 阶段生成。
服务端 `DROP_WITH_CONTENT` 天然覆盖（`button` 在列），因此无需额外处理。

### 2.4 非正文元素（**不属于本规范**）

- **生命树 / 进化树**：页面级组件，靠 `treeId` 加载（`ResearchTreeEmbed.vue` → `trees` 服务），
  走组件挂载而非正文清洗。**正文里写不出生命树，也不该往这个方向设计。**
- `life-tree` 布局链路独立：`lifeTreeLayout.js` → `LifeTreeDom.vue` → `LifeTree.vue`。

---

## 3. 渲染管线（顺序不可调换）

`decorateRichHtml` 内部顺序**有严格依赖**，调整前必须先读 `richHtml.js` 的注释：

```
1. upgradeMarkdownCells     md 单元格 → 渲染结果
                            （必须先跑：它产出的代码块/表格要被后面几步接着处理）
2. highlightCodeElements    Prism 高亮
3. upgradeCodeSamples       sample → 输入/输出卡片
                            （必须在 4 之前：卡片两栏本身就是 <pre><code>）
4. attachCodeCopyButtons    挂复制按钮（打印/导出时传 codeCopy:false）
5. wrapTables               表格横向滚动包裹
```

两条硬约束：

- **`richHtml.js` 不许新增 import**。29 处相对导入缺扩展名，加 import 会拖崩
  `markdownGfm.test.mjs`。要注入（如 md 单元格渲染器）走 `setMarkdownCellRenderer` 由 `main.js` 注册。
- **渲染失败必须降级，不能整页崩**。md 单元格解析失败时保留原始代码块（宁可见源码）。

---

## 4. 双端清洗对照与已知分叉

清洗有**两套实现，必须同步改**：`server/sanitize.js`（Cloudflare HTMLRewriter）
与 `src/utils/sanitizeHtml.js`（浏览器 DOMParser）。

**当前已确认 5 处漂移**（这些正是「HTML 脏、难治理」的实证）：

| # | 项目 | 客户端 | 服务端 | 后果 |
| --- | --- | --- | --- | --- |
| 1 | `input` | 在 `ALLOWED_TAGS`，仅放行 checkbox（强制 `disabled` + `tabindex=-1`） | 在 `DROP_WITH_CONTENT` | **待办复选框被整个删除** |
| 2 | `div[data-w-e-type="todo"]` | 保留 div 与属性 | `div` 无条件 `removeAndKeepContent` | **todo 语义丢失** |
| 3 | `del` | 在 `ALLOWED_TAGS` | 不在白名单 | 解包保留内容，**删除线语义丢失** |
| 4 | `mailto:` | `safeUrl` 放行 | `safeUrl` 不认 | **href 被剥掉** |
| 5 | `th/td` 的 `align` | 转成 `text-align` style | 无此分支 | **对齐丢失** |

> #1 + #2 合起来意味着：**待办清单经服务端清洗后退化为普通文本**。这是当前最典型的一处降级。

**两边一致的边界**（不要改坏）：

- 标签白名单一致：`p br h1–h4 strong b em i u s ul ol li blockquote code pre a img span sup hr
  figure figcaption div table thead tbody tr th td`
  （注意：**没有 h5 / h6**）
- `img` 只允许 `https:` 与站内相对路径（不允许 `http:`）
- `code` 的语言标记两端都保留，否则重编辑时语言丢失、阅读页也无法高亮
- 公式长度上限 4000；正文整体上限：客户端 50 万字符 / 服务端 256 KB

---

## 5. 缺口清单（面向「编辑与阅读同视角」）

现状：**渲染出口已统一，编辑端没有统一。**

编辑器走的是 `setHtml → wangEditor 按标签名分发 → Slate`，这条路上会静默吃节点，
所以才有了 `utils/wangEditorInlineHoist.js` 这层解析期补丁。典型现象是
**「预览对、编辑器不对」**：

| 现象 | 根因 | 现有兜底 |
| --- | --- | --- |
| `<strong>` 里的公式变裸文本 | 文本型标签走文本分支，只取 `textContent` | 把元素节点提出来当兄弟 |
| `blockquote` / 松散列表整块拍平 | 这两类容器只装行内子节点，`<p>` 被过滤 | 拆掉直接子级 `<p>`，段落间补 `<br>` |
| 裸 LaTeX 预览能渲染、插入不能 | 两条链产物分叉（预览多了 `upgradeTextLatex`） | 已统一到 `markdownToSafeHtml` |
| 块级公式在 `<p>` 里错位 | HTML 解析器截断段落 | `hoistBlocksOutOfParagraphs` |

**已跑通的同视角样本：Markdown 单元格。** 做法是把浮层挂在 `.editor-wrapper`，
预览直接复用 `decorateRichHtml`，**完全不碰 slate 渲染出的 DOM**。这条路径已被验证可行，
但粒度还局限在"单元格"。

> ⚠️ 2026-09-15 被否的「编辑器分块」两版，否掉的是**视觉形态**（灰底色块 + 悬停工具条 + ＋↑/＋↓），
> **不是「同视角」这个目标本身**。后续不要因这次回退而放弃目标。

---

## 6. 新增元素时的检查清单

按顺序过一遍，缺一项就会在某个环节静默降级：

1. **能不能寄生在代码块上？** 能就别新增元素类型（§1.2）。
2. 序列化形状是什么？写进 `elemToHtml` / 解析进 `parseElemHtml`，**探针里的 HTML 形状必须与
   `elemToHtml` 一致**，否则结论是错的（曾误判"块级公式全丢"）。
3. 加进 **两套**清洗白名单了吗？属性校验写了吗？（§4）
4. 加载数据是自包含还是**靠 ID 二次加载**？后者要考虑跨域/已删除的情况（post-card 就是这种）。
5. 阅读态走 `decorateRichHtml` 了吗？放在正确的顺序位（§3）。
6. 块级元素要检查 `<p>` 截断问题。
7. 导入导出四条链路（`htmlImport/markdownImport/docxImport/htmlExport/...`）是否需要适配？
8. `node --test "tests/*.test.mjs"`（当前 **133** 个）是否需要补用例？
9. 改动写进 `docs/CHANGELOG.md`，格式「现象 / 根因 / 改了哪里」。

---

## 附：术语

| 术语 | 指什么 |
| --- | --- |
| 寄生载体 | 用 `pre > code` + 语言标记承载语义元素 |
| md 单元格 | 语言标记 `md`/`markdown` 的代码块，编辑器内有代码/预览双态 |
| 代码块案例 | 语言标记 `sample` 的代码块，用 `---` 分隔输入/输出 |
| 双端清洗 | `server/sanitize.js` 与 `src/utils/sanitizeHtml.js` |
| 解析期补丁 | `wangEditorInlineHoist.js`，在 `preParseHtml` 阶段修节点树 |
