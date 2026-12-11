# PhyloLang — 论文级系统发育图软件 · 规格说明书 v0.1

> 状态：**设计草案，未写实现代码**。本文定义要素、规范与底层分层，是写代码前的唯一依据。
> 定位：**独立软件**。不寄生于 Laup / life-sequence-wiki，产物是纯文本 + 矢量图。

---

## 0. 设计立场

### 0.1 为什么不用 Laup 承载

Laup 是文档渲染器，目标是"把文字变成网页"。系统发育图的目标是"把数据变成可发表的矢量图"。
两者的错误代价完全不同：文档写错显示成一段文字；**论文图写错是数据错误，会误导审稿人和读者**。

具体不兼容点：

| 维度 | Laup | 系统发育图需要 |
|---|---|---|
| 出错后果 | 显示异常 | 结论错误，必须**响亮地炸** |
| 数值类型 | 字符串（`\table=` 全是引号字符串） | 带单位带精度的时间/长度数值 |
| 输出目标 | HTML DOM | 矢量 SVG / PDF，字体嵌入 |
| 拓扑 | 无概念 | 二叉/多叉 clade 树，支持 Newick |
| 数据量级 | 一页 | 上千 taxon × 数十性状 |

最后一行是决定性的。`SpeciesORLevel` 里 `TIME Year` 是 `null` 还是 `125.0 ± 2.3 Ma`，
在字符串模型里只能靠约定，在数值模型里应当靠类型。

### 0.2 三条铁律

1. **Newick 管拓扑，DSL 管其余一切。** 拓扑可从 BEAST / FigTree / MEGA 导入导出，生态不断。
2. **数值永不做字符串往返。** 时间有单位有精度，长度有区间，缺失是 `null` 不是 `""`。
3. **渲染层不重算拓扑。** 布局只读已校验的图对象（graph object），保证"校验过"与"画出来"是同一份数据。

---

## 1. 要素模型（六层）

一层 = 一组互不相干的职责 + 一份自己的数据。层间只允许**单向**依赖（L6→L1）。

### L1 拓扑 Topology

图的骨架，唯一真相来源。

- **节点**：clade（内部节点）/ taxon（叶节点）
- **边**：分支（branch），携带长度语义
- **支持率**（support）：可多值（如同一个节点上 `UFBoot / SH-aLRT / PP` 三个值）
- **命名**：每个节点有一个稳定 `uid`（不复用名字，节点改名不该断引用）

**数据结构**
```js
Node {
  uid: string            // 稳定标识，DSL 里所有引用靠它
  type: 'clade' | 'taxon'
  label: string           // 内部节点的 clade 名（可空）
  support: number[]       // 支持率，原样保序，不解释语义
  branchLength: number | [number, number] | null
                              // 标量=定长；区间=不确定度（画成带）；null=由标度层推断
  meta: Object            // 中文名、拉丁名、命名人、命名时间、生物群、产地…
  parent: Node | null
  children: Node[]
}
```

⚠️ **`branchLength` 三态必须区分**。`0` 是"测得为零"，`null` 是"没测"——混成一个默认值，
整棵树的时间标度会静默偏移。这是本软件最容易被写错的地方。

### L2 标度 Scale

决定"横轴代表什么"。**三者互斥，必须显式声明**，不许猜。

- `time` — 时间（Ma）。需全局 `timeUnit` 与时间原点。
- `length` — 替换数（substitutions/site）。横轴不写单位也能画，但出版必须写。
- `equal` — 等距 cladogram，分支长度不代表任何量。

```js
Scale {
  kind: 'time' | 'length' | 'equal'
  domain: [number, number]   // 显式值域，不从数据猜（猜会裁掉误差范围）
  label: string              // "Ma" / "substitutions per site"
}
```

⚠️ **`domain` 必须显式给**。从数据 min/max 反推会把 youngest bound 的不确定性裁掉——
图上看不出任何问题，但结论是错的。

### L3 注释 Annotation

文字层。论文图里信息密度最高的一层。

- **叶标签**：中文名（正体）+ 拉丁名（斜体）+ 命名人 + 年份，四段可选、位置可选
- **clade 标签**：节点上方或右侧，可选配色
- **高亮框**：圈出重点类群（图中 Yuezhuornis 那个红框）
- **剪影/复原图**：贴在特定节点旁

```js
Label {
  node: uid
  kind: 'leaf' | 'clade' | 'highlight' | 'silhouette'
  segments: [{ text, style: 'normal' | 'italic' | 'bold' | 'sup' }]
  anchor: 'right' | 'above' | 'outside'
  showName: showAuthor: showYear: boolean
}
```

### L4 性状轨 Trait Tracks

右侧/左侧的附加数据列（图中那两条"前肢/后肢长度比"）。

- **连续量** → 条形或散点（bar / dot），**必须带单位**
- **离散状态** → 点阵矩阵（状态格），**缺失值必须画成空心/斜杠，不许静默跳过**
- 每条轨独立定义独立配色，但共享行高

```js
Track {
  key: string
  kind: 'continuous' | 'matrix'
  unit?: string
  domain?: [number, number]
  states?: { value: string, color: string }[]   // matrix 用
  columns?: string[]                            // matrix 的列（性状）
  on: uid[]                                     // 挂到哪些节点
}
```

⚠️ **缺失值是数据的一种状态，不是"没有这一行"。** 图上一片空白，
读者会误以为"这些类群没有这个性状"。

### L5 地质轴 Stratigraphy

底部的时间刻度带（图中 Jurassic / Cretaceous 那几行）。

- **纪世期带**：不均匀刻度（侏罗纪 201.4–145 Ma，白垩纪 145–66 Ma）
- **地层柱**：组 / 段 / 层（Tiaojishan 组、Daohugou 组…）
- **产地与生物群**：可挂到节点（`BioGroup: "Jehol Biota"`）

```js
StratBand { from: number, to: number, name: string, rank: 'period'|'epoch'|'age' }
Formation { name: string, from: number, to: number, color: string }
```

### L6 出版样式 Publication

学术出版的硬约束。

- **色盲安全色板**：默认不用纯红/纯绿对比（那张图的红绿在 deuteranopia 下会并成一色）
- **期刊栏宽**：单栏 85mm / 双栏 180mm / 通栏 178mm，可自定义
- **字号**：按最终物理尺寸算，不是按屏幕像素
- **字体嵌入**：导出 PDF 必须嵌字体，否则审稿方打开是乱码
- **输出**：SVG（可编辑）/ PDF（投稿）/ PNG（预览）

---

## 2. DSL 规范

### 2.1 设计原则

1. **行读取**：一条指令一行，行即边界。这满足"逐行读取 + 函数传参"。
2. **声明优于命令**：写状态，不写动作序列。`x.time(125)` 而非 `set_time(125)`。
3. **链式但有明确接收者**：`->` 挂在**当前作用域**上，作用域由块结构决定，不由上一行决定。
4. **失败要响亮**：任何类型/单位/引用错误立即抛，带行号，绝不降级成 warning。
5. **注释用 `//` 或 `/* */`**，不复用 `#`（`#` 在很多工具链里有歧义）。

### 2.2 文件结构

```
// 文件级：树的身份
@tree "Avialae phylogeny"
@author "小风"
@year 2026

// ── 1. 节点类型定义（可选，声明字段类型与必填性）
class Taxon {
  zh:      string     // 中文名
  latin:   string     // 拉丁名（渲染时自动斜体）
  author:  string?    // 命名人
  year:    int?       // 命名年
  biogroup: string?   // 生物群
  locality: string?   // 产地
}

// ── 2. 拓扑（Newick，唯一真相）
tree {
  ((Compsognathus:0, Sinraptor:0)Compsognathidae:0,
   (Ornithomimus:0, ... )Ornithomimosauria:0, ... )Avialae;
}

// ── 3. 时间绑定
time Yuezhuornis   125.0 ± 2.3 Ma
time Archaeopteryx 150.5 ± 0.5 Ma

// ── 4. 样式
color Yuezhuornis  branch #A52A2A
color Avialae      branch #4A90D9

// ── 5. 高亮
highlight { Yuezhuornis Zhengheornis }

// ── 6. 性状轨
track limb_ratio {
  continuous  unit "ratio"
  on Dromaeosauridae, Troodontidae, Avialae
}

// ── 7. 地质轴
strat {
  Jurassic   201.4 .. 145.0
  Cretaceous 145.0 .. 66.0
  formation "Tiaojishan Fm."  125.0 .. 122.0
}

// ── 8. 版面
scale time 66 .. 205
page  width 180mm  height auto
out  svg  pdf
```

### 2.3 指令清单

| 指令 | 形式 | 说明 |
|---|---|---|
| `@meta` | `@key "value"` | 文件元信息 |
| `class` | `class Name { field: type }` | 节点类型声明（字段类型化、可选、必填） |
| `tree` | `tree { <newick> }` | 拓扑，块内是纯 Newick |
| `time` | `time <uid> <value>[±<err>] <unit>` | 时间绑定，单位强校验 |
| `length` | `length <uid> <value>` | 分支长度（替换数） |
| `color` | `color <scope> <slot> <value>` | slot: `branch` / `text` / `label` |
| `width` | `width <uid> <value>` | 分支线宽 |
| `highlight` | `highlight { uid... }` | 高亮一组节点 |
| `label` | `label <uid> show <fields>` | 控制叶标签显示哪些段 |
| `track` | `track <key> { ... }` | 性状轨定义 |
| `strat` | `strat { ... }` | 地质轴定义 |
| `scale` | `scale <kind> <min> .. <max>` | 标度类型与值域 |
| `page` | `page width 180mm` | 版面尺寸 |
| `out` | `out svg pdf png` | 输出格式 |

### 2.4 指令调用的通用形态

```
<verb> <target> <args...>
```

- `verb` — 已注册的动作（动词表，可扩展）
- `target` — 作用对象（uid / 作用域名 / 块）
- `args` — **必须带类型**。这是与原设计的最大差异，见下。

`?` 表示可选。链式写法（你原稿里的 `->`）作为语法糖保留：

```
Yuezhuornis -> time 125.0 Ma -> color branch #A52A2A -> width 2.0
```

等价于三条独立指令。这是"链式但有明确接收者"的落点：链首显式给接收者，
链尾不需要虚状态机。

---

## 3. 你原稿的四处结构性问题

### 3.1 `TIME(125, Mya)` 的单位不可校验

`TIME(125, Mya)` 里 `Mya` 是裸 token。写 `Mya` / `mya` / `百万年` / `MYA` 都能过解析。
**单位必须来自封闭枚举**，否则"125 Mya"和"125 Ma"在库里是同一个值还是两个值?,
这是个静默错误。

→ `time Yuezhuornis 125.0 Ma`，单位 ∈ `{Ma, ka, a}`，大小写敏感。

### 3.2 `TIME Year` 与 `TIME(125, Mya)` 同名不同义

原稿里 `class` 声明了 `TIME Year` 字段，`bind` 又给 `TIME(...)`。
同一个名字在"字段"和"构造器"两个位置，语义还不一样（一个是声明时间，一个是化石年代）。
**化石年代 ≠ 命名时间**——一个是地层学数据，一个是文献元数据。

→ 拆开：`time`（化石年代，进 L2 标度）与 `year`（命名年，进 L3 注释）。

### 3.3 链式调用的接收者靠"上一行"隐式传递

`#->bind(...)` 紧跟在 `define(Yuezhuornis) { }` 后面——依赖上一行的隐式上下文。
但中间一旦插入 `define(其他) { }`，绑定就落到错误对象上，**且不报错**。

→ 链首必须显式点名接收者：`Yuezhuornis -> time ...`。
这是"论文级"和"能跑"的区别：论文图错一位就是错。

### 3.4 缺失值与零值不可区分

`Author = null` 与 `Author = ""` 在多数实现里会被 `||` 合并。
但"没有命名人"和"命名人字段为空串"在图上要显示成不同东西（前者显示"?"，后者可能显示空）。

→ 内部统一 `null | string`，空串是合法字符串，不是缺失。

---

## 4. 底层分层

```
┌─────────────────────────────────────────┐
│ 5. 渲染 render/                         │  SVG / PDF / PNG
│    ├─ svg.ts        矢量输出
│    ├─ pdf.ts        字体嵌入 + 矢量
│    └─ layout.ts     坐标计算（纯函数）
├─────────────────────────────────────────┤
│ 4. 布局 layout/                         │  排布，不含语义
│    ├─ tips.ts       叶节点行分配
│    ├─ branches.ts   折线/矩形路径生成
│    └─ tracks.ts     性状轨几何
├─────────────────────────────────────────┤
│ 3. 校验 validate/                       │  🔴 出错即抛，不降级
│    ├─ types.ts      字段类型与单位
│    ├─ refs.ts       uid 引用完整性
│    ├─ chronology.ts 时间单调性（父早于子）
│    └─ scales.ts     标度与值域相容性
├─────────────────────────────────────────┤
│ 2. 解析 parse/                          │  纯语法，无语义
│    ├─ lexer.ts      逐行 tokenize
│    ├─ directives.ts 指令注册与分发
│    └─ newick.ts     Newick 解析（独立）
├─────────────────────────────────────────┤
│ 1. 文档 doc/                            │  纯数据结构
│    ├─ graph.ts      Node / Edge
│    ├─ tracks.ts     Track
│    └─ strata.ts     Band / Formation
├─────────────────────────────────────────┤
│ 0. 模型 model/                          │  ⬅️ 本规格文档即此层产物
│    语义定义、类型、枚举、约束
└─────────────────────────────────────────┘
```

### 4.1 关键分层原则

- **第 2 层不认识生物学。** parser 只知道"有一条 time 指令，三个 token"。
- **第 3 层是唯一会"拒绝"数据的地方。** 所有约束集中于此，渲染层假设数据已合法。
- **第 4/5 层是纯函数。** `layout(graph, spec) → positions`，同输入同输出，无副作用、可缓存。
  这是"编辑期实时预览"和"导出投稿图"能共用一套代码的前提。

### 4.2 数值与单位

```js
// 一切时间/长度都是带单位的量，不是裸数字
Quantity { value: number, unit: 'Ma' | 'ka' | 'a' | 'substitutions' }
Uncertain { value: number, error?: number, errorKind: 'std' | 'ci95' | 'range' }
```

⚠️ `errorKind` 必须保留。`(125 ± 2.3 Ma)` 里 2.3 是标准差还是 95% 置信区间，
**画法完全不同**（前者 ±1σ 带，后者 ±2σ 或插值区域）。存成裸 `error: 2.3` 就永久丢失了这个信息。

⚠️ **时间方向的符号约定**：`Ma` 是"距今多少百万年"，**数值越大越老**。
所以时间单调性约束是 `父.time >= 子.time`，不是 `<=`。写反了校验器会静默放行所有错误拓扑——
这类方向错误在自测里必须有一例反例兜底。

### 4.3 已实测的语法缺口（2026-10-22 原型探针）

跑通与未跑通的，记账备查：

| 输入 | 结果 | 说明 |
|---|---|---|
| `125.0 Ma` | ✅ → `Ma` | 规范写法 |
| `125.0 ± 2.3 Ma` | ✅ `err=2.3 kind=std` | `errorKind` 正确落库 |
| `125.0 mya` | ✅ → `Ma` | 别名归一 |
| `125.0 Mya` | ❌ 拒绝 | 与 `mya` 不等价，**要么统一收进别名表，要么一律拒**（现为拒） |
| `125.0 百万年` | ❌ 拒绝 | 非 ASCII 单位不收，图注里可写、代码里不认 |
| `125.0 - 127.0 Ma` | ❌ 拒绝 | ⚠️ **区间语法未实现**，`branchLength` 的区间形态与 `time` 尚不对齐 |
| `125.0 Ma?` | ❌ 拒绝 | 正确 |

⚠️ 区间那条是要补的：L1 定义了 `branchLength: [number, number]`，但 `time` 指令
还不认区间形式，两层口径不一致。规范 §5 第 1 条由此派生。

---

## 5. 待决问题

1. **Newick 分支长度与 `time` 指令的关系**：两者都表达"多长"，同时给时谁优先？
   建议 Newick 的长度只在 `scale length` 下生效，`scale time` 下忽略。
   ⚠️ 同时要定：Newick 里的置信区间（`[&95%]0.12`）是丢弃还是保留？
   论文图里 CI 通常要画成带，丢不得。
2. **`time` 的区间语法**：`125.0 - 127.0 Ma` 目前解析失败（§4.3）。
   L1 的 `branchLength` 已支持区间形态，`time` 还没跟上——两层口径必须对齐，
   否则"支持率有区间、时间没区间"的树画出来是不对称的。
3. **单位别名策略**：`Mya` 拒绝但 `mya` 接受，这个不一致是刻意的还是该统一？
   建议统一进别名表并在文档里列出——但要防"别名越收越多最后变成 YAML"。
4. **多叉节点**：论文图常把多叉折叠成"梳状"，但折叠会隐藏信息。是保留真多叉还是可选折叠？
5. **性状矩阵的列顺序**：应可手动指定（图上顺序常是论文化解的顺序，不是字典序）。
6. **是否需要 CLI + 配置文件**：即 `phylo build figure.phylo` → 出 SVG/PDF，
   CI 可跑。这决定要不要做 npm 包。
7. **数据来源**：手动写 `.phylo` 文本，还是需要读 BEAST 的 `.trees` / `.tsv`？

---

## 附录 A：与原稿的对应关系

| 原稿 | 本规格 | 变更原因 |
|---|---|---|
| `class SpeciesORLevel { string ChineseName; }` | `class Taxon { zh: string }` | 字段类型化，可选性显式 |
| `define(Yuezhuornis) { ... }` | `tree { <newick> }` + `label`/`color` 指令 | 拓扑与注释分离，拓扑用标准格式 |
| `#->bind(Yuezhuornis, TIME(125, Mya))` | `Yuezhuornis -> time 125.0 Ma` | 接收者显式 + 单位封闭枚举 |
| `#->branch_color("#A52A2A")` | `color Yuezhuornis branch #A52A2A` | 同上，且颜色槽位化 |
| `#->start_time_axis(TIME=ALL, align=false)` | `scale time 66 .. 205` | 值域显式，不猜 |
| `#->display` | 无（**整个删除**） | 输出是构建期行为，不是文档语义 |
| `--begin notebook--` | 无（**整个删除**） | 这不是软件，是文本标记残留 |
| C++ 核心 | TypeScript 纯函数分层 | 运行环境是浏览器/Node；数值与拓扑处理无性能瓶颈 |