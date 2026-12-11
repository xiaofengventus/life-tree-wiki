# Life Sequence 系统发育树制图工具 — 技术设计报告

> **2026-11-01 修订提示**：本报告保留了 2026-10-31 的历史设计；数据库、xur 产物、网页引擎及旧字段方案有过时内容。当前 LIFE SEQUENCE 采用文件与静态包，`.xur` 嵌套、`.xue` 平铺；显示识别符号不写入节点成员。§4.2.1、§4.5、§4.7、§4.8、§5 已改为修订摘要，完整方案见 [v0.2 专题修订](life-sequence/模块、假设、群组与树枝形状-v0.2.md)。历史原文见 [修订前归档](life-sequence/archive/技术报告-20261031-before-v0.2.md)。其余章节仍需按新约定逐步修订，不能视为当前安卓实现状态。

> 版本 v1.0（2026-10-31）· 定位：**非科研**，目标是整理地球上完整的系统发育树并可视化制图
> 前置约定：本报告只做设计，不动代码。文中所有「现有」指本仓库当前实现。

---

## 0. 一句话总览

**用户手写 xur 源文件（文本，代码式）→ 编译器编译 → xur 产物（JSON，现有 `life-tree.xur` v6 结构的升级版）→ 前端用现有 simple-mind-map 思维导图渲染，新增时间轴坐标；后台上传时源文件与产物双份保留。** 与 Laup 的「源码落库、服务端重渲」模式完全同构。

### 0.1 术语消歧（重要，先对齐）

「xur」在本项目里已有两个含义，必须分开：

| 名称 | 是什么 | 现状 |
|---|---|---|
| **xur 源文件** | 用户手写的文本代码（本报告新设计），扩展名建议 **`.xur`** | 不存在，待新建 |
| **xur 产物** | 编译输出的 JSON，`format:"life-tree.xur"`，`version:6` | 已存在：`src/utils/evolutionMindMapModel.js` 的 `createXurFile()` |

- 建议：**源文件用 `.xur`（纯文本），产物改称/导出为 `.xur.json`**。落库时源码是唯一真相，产物只是缓存与导出物（与 Laup 的 `content_laup` 原则一致：落库收源码、服务端用编译器重渲，产物不作为编辑入口）。
- 现有产物 v6 升级为 **v7**：在 v6 的 `document` 上新增 `evolution` 元数据段（时间、颜色、时间轴配置），归一化时对缺字段补默认值 → 老文件照常打开。

---

## 1. 现状盘点（可复用资产）

| 资产 | 位置 | 对本工具的作用 |
|---|---|---|
| xur 产物模型 v6（`createXurFile` / `normalizeMindMapDocument`） | `src/utils/evolutionMindMapModel.js` | 编译器的**输出目标格式**，升 v7 |
| 思维导图组件（simple-mind-map 引擎） | `src/components/evolution_mind_map.vue` | 前端渲染基座，新增时间轴布局模式 |
| 植物学艺术布局（已识别 xur） | `src/utils/artTreeLayout.js` | 装饰视图继续用；时间视图是新增布局 |
| 服务端树清洗（识别 `life-tree.xur`、4MB 上限、UID 白名单） | `server/trees.js` `sanitizeTreeDocument` | 编译产物入库前的最后清洗，直接复用 |
| 树的发布/官方树/fork/贡献审核链路 | `server/trees.js` + `official_tree_admin.vue` + `src/services/trees.js` | 上传与发布走既有权限模型 |
| Notebook 变量系统（`shared/notebookVars.js` 零依赖、前后端共用） | `shared/notebookVars.js` | xur 编译器的**工程范式**：纯函数、零 DOM 依赖、客户端预览与服务端发布共用一份实现 |
| Laup 源码落库模式（源码为真相、服务端重渲） | `server/laup.js` | 存储与发布链路的模板 |

**独立边界（沿用 Laup 的教训，2026-10-31 修订）**：xur 源语言、编译规则、产物方言由本工具的编译器独立定义，不跟随 wangEditor 也不跟随 simple-mind-map。**不做「画布 JSON 反向翻译成源码」的随意适配器**——但支持两条**规范化生成路径**，共用同一个「邻接表 → 平铺源码」序列化器：①外部文件导入（xmind 等，§4.6）；②用户在画布编辑后显式点「重新生成源码」。语义无损（全部字段都在邻接表+节点属性里），但**不保证保留手写格式与注释**——生成型文件无影响，对手写文件仅在用户显式确认时覆盖。第一版画布编辑结果默认导出产物 JSON，源码回写列为显式操作而非自动同步。

---

## 2. 总体架构

```
┌─────────────────────────────────────────────────────────┐
│  数据层   Life Sequence（D1，新增 ls_* 前缀表）             │
│   地质年代表 · 分类单元(平铺) · 树边 · 生物群 · 地层 · 映射   │
└──────────────▲──────────────────────▲───────────────────┘
               │ upsert(可选)          │ geoTimes 快照注入
┌──────────────┴──────────────────────┴───────────────────┐
│  编译层   shared/xur/（零依赖纯函数，前后端共用）            │
│   tokenizer → parser → AST → analyzer(语义) → codegen     │
│   输入：.xur 源文本 + 地质年代表快照                         │
│   输出：xur 产物 JSON v7 + 诊断(带行号)                     │
└──────────────▲──────────────────────▲───────────────────┘
               │ 实时编译(预览)         │ 服务端编译(发布/上传)
┌──────────────┴──────────────────────┴───────────────────┐
│  渲染层   evolution_mind_map.vue（simple-mind-map）        │
│   + 新增 PhyloTimeLayout：x 轴=Mya，背景=ICS 年代色带       │
│   分层：年代背景层 → 边层 → 节点层 → 标注层                  │
└──────────────▲──────────────────────▲───────────────────┘
               │                      │
┌──────────────┴──────────┐  ┌────────┴──────────────────┐
│  编辑器（notebook 加      │  │  后台（official_tree_admin │
│  xur 格型，实时预览+诊断） │  │  扩展：上传 .xur → 试编译   │
└─────────────────────────┘  │  → 校验 → 双份落库 → 入库LS │
                             └───────────────────────────┘
```

存储原则：**双份落库** —— `content_xur_source`（源文本，唯一真相）+ `content_xur`（编译产物 JSON，缓存/导出用）。发布时服务端**重新编译**源文件，不信任上传方带来的产物。

---

## 3. Life Sequence 数据库设计（D1 / SQLite）

> **3.0 起步采用「数据包」模式，不建库（2026-10-31 决定）**
>
> 第一版**不写 ls_* 迁移**，Life Sequence 全部数据以 JSON 数据包放仓库：
>
> ```
> shared/life-sequence/
>   geoTimes.json      # 国际地质年代表（ICS 现行版）
>   taxa.json          # 分类单元平铺表（schema = 3.2 的 ls_taxa 字段）
>   edges.json         # 树边平铺表（= ls_taxon_edges）
>   bioGroups.json     # 生物群 + 生物群-地理映射（= ls_bio_groups/ls_bio_group_geo）
>   strata.json        # 地层 + 地层-类群映射（= ls_strata/ls_strata_taxa）
>   axisPresets.json   # 时间轴坐标预设（= ls_time_axis_presets）
> ```
>
- 理由：编译器本来就设计成「吃快照」编译（§5.1 的 `geoTimes.snapshot.json`），数据包是它的超集；git 管版本、改动可追溯、无需迁移；几万节点的 JSON 仅几 MB，前端可全量加载，筛选/搜索在内存做。
- **JSON schema 与 §3.2 的表结构一一对应**——这是预留的升级路径：等出现「交叉查询变复杂 / 多人后台直录 / 数据量到几十 MB」任一情况，把数据包整包灌进 D1 即可，表结构不用重设计。
- 边界澄清：不用数据库的只是 Life Sequence **参考数据集**；树/文章的发布仍走现有 D1（`trees` 表 + `content_xur_source`/`content_xur` 两列照旧）。
- 相应调整：M1 = 「录 ICS 数据 → 生成数据包 JSON + schema 校验（jsonschema/单测）」，不再含 `db:migrate:remote`。

所有新表加 `ls_` 前缀，独立于现有 `trees`/`posts`。**平铺存储，树关系只存边**（非嵌套），嵌套结构只在编译产物里出现。

### 3.1 时间基准约定

- 一切地质时间用 **Mya（百万年前）REAL 值**，区间约定 **`[end_mya, start_mya)` 半开**（老值含、新值不含）。
- ⚠️ **命名年份不是 Mya**：`命名人/命名年份` 是公元纪年（如 Linnaeus, 1758），字段类型用 `INTEGER year_ce`，与 Mya 体系分开，不要做 `->TIME` 映射（用户草稿中标注 `->TIME` 是个设计缺陷，此处纠正：只有「生存时间/分化时间」才映射到 TIME 坐标系）。
- 年代表数据源：ICS《国际年代地层表》现行版本，一次性录入 + 快照文件冻结，表里带 `ics_version` 字段便于日后更新。

### 3.2 表清单

```sql
-- ① 国际地质年代表（画图坐标映射 + 时间↔年代表名映射，一张表两用）
CREATE TABLE ls_geo_times (
  id INTEGER PRIMARY KEY,
  level TEXT NOT NULL,          -- eon/era/period/epoch/stage/substage
  name_cn TEXT NOT NULL,        -- 中文名，如 寒武纪
  name_en TEXT,                 -- Cambrian
  start_mya REAL NOT NULL,      -- 541.0（老端）
  end_mya   REAL NOT NULL,      -- 485.4（新端）
  color_hex TEXT NOT NULL,      -- ICS 标准色，如 #7FA056
  parent_id INTEGER REFERENCES ls_geo_times(id),
  ics_version TEXT NOT NULL,
  UNIQUE(name_cn, start_mya, ics_version)
);
-- 「时间-年代表映射」= 在本表上按 Mya 区间查询；坐标映射见 3.4 轴预设

-- ② 分类单元（= SpeciesORlevel，平铺、非嵌套）
CREATE TABLE ls_taxa (
  id TEXT PRIMARY KEY,              -- uid，与产物节点 uid 一致
  chinese_name TEXT NOT NULL,
  latin_name TEXT NOT NULL,         -- 建议唯一索引，学名是天然主键
  rank TEXT,                        -- DOMAIN/KINGDOM/.../GENUS/SPECIES
  author TEXT,                      -- 命名人
  year_ce INTEGER,                  -- 命名年份（公元）
  live_start_mya REAL,              -- 生存时间老端；阶元可空→编译器 earliest 推导
  live_end_mya   REAL,              -- 生存时间新端
  earliest_source TEXT,             -- 'explicit' | 'derived'（是否由下属推导）
  bio_group_id INTEGER REFERENCES ls_bio_groups(id),
  source_kind TEXT, source_id TEXT, -- 出处（TREE/ARTICLE/XUR 文件引用）
  created_at TEXT, updated_at TEXT
);
CREATE UNIQUE INDEX ls_taxa_latin ON ls_taxa(latin_name);

-- ③ 树边（父子关系，平铺表达整棵树）
CREATE TABLE ls_taxon_edges (
  id INTEGER PRIMARY KEY,
  parent_id TEXT NOT NULL REFERENCES ls_taxa(id),
  child_id  TEXT NOT NULL REFERENCES ls_taxa(id),
  sort_order INTEGER NOT NULL DEFAULT 0,
  divergence_mya REAL               -- 分化时间（可空）
);

-- ④ 生物群
CREATE TABLE ls_bio_groups (
  id INTEGER PRIMARY KEY,
  name_cn TEXT NOT NULL,            -- 如 澄江生物群
  description TEXT
);

-- ⑤ 生物群-时间-地理映射
CREATE TABLE ls_bio_group_geo (
  id INTEGER PRIMARY KEY,
  bio_group_id INTEGER NOT NULL REFERENCES ls_bio_groups(id),
  time_from_mya REAL, time_to_mya REAL,   -- 该生物群的时代范围
  geo_ref TEXT NOT NULL,            -- 古地理区域名 / 现在地理 / 站内文章链接
  kind TEXT NOT NULL                -- 'PALEOGEO' | 'MODERN' | 'ARTICLE'
);

-- ⑥ 地层 与 地层-生物群映射
CREATE TABLE ls_strata (
  id INTEGER PRIMARY KEY,
  name_cn TEXT NOT NULL, type TEXT,     -- 组/阶/统…
  time_from_mya REAL, time_to_mya REAL,
  region TEXT
);
CREATE TABLE ls_strata_taxa (
  strata_id INTEGER NOT NULL REFERENCES ls_strata(id),
  taxon_id TEXT NOT NULL REFERENCES ls_taxa(id),
  bio_group_id INTEGER REFERENCES ls_bio_groups(id),
  PRIMARY KEY (strata_id, taxon_id)
);

-- ⑦ 时间轴坐标预设（画图用：年代表 → 坐标）
CREATE TABLE ls_time_axis_presets (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,               -- 线性 / 分段等宽 / 对数
  config_json TEXT NOT NULL         -- {"mode":"linear","from":541,"to":0}
);
```

### 3.3 一致性校验（编译器 + 入库时双重执行）

- 子节点生存时间必须与父节点重叠（不重叠 → 告警，允许显式 `override` 压掉）；
- `divergence_mya` 落在父节点生存区间内；
- 树边无环、单父（每节点仅一条入边）；
- 时间区间 `start_mya > end_mya`（老 > 新）。

### 3.4 年代表 → 坐标映射（画图核心）

三种预设模式，由 `ls_time_axis_presets` 提供：

1. **线性**：`x = (startRef - mya) / (startRef - endRef) * axisWidth`
2. **分段等宽**：每个「纪」等宽，纪内部再线性 → 视觉均衡，适合展示全地史
3. **对数**：近现代放大

坐标换算实现放 `shared/xur/timeAxis.js`，与渲染层共用同一份函数（保证编辑器预览 = 阅读页所见）。

---

## 4. xur 源文件格式规范

### 4.1 文件骨架（对齐草稿）

```text
--begin notebook--

#->define {
  寒武纪: TIME(541, 485.4),
  奥陶纪: TIME(485.4, 443.8)
}
#->bind(level, TIME)          # 半全局：本 notebook 内的分类阶元生效
#->bind(geo, TIME)            # 全局：写入用户/站点级默认
#->start_time_axis(TIME=ALL, 对齐=纪)
#->start_stl                  # 启用系统默认样式（style 之省写）

class SpeciesORlevel {
  ChineseName: string
  LatinName:   string
  Author:      string = null       // 命名人
  YearCE:      int    = null       // 命名年份（公元，见 3.2 的纠正）
  LiveTime:    TIME   = null       // 生存时间；阶元可空 → earliest 推导
  BioGroup:    string = null       // 主要存在的生物群，引用 #->define 的名字
}

node Homo sapiens extends SpeciesORlevel {
  ChineseName: "人属"（\"智人\"）,
  LiveTime:    TIME(2.4, 0),
  BioGroup:    无
}

node Hominidae extends SpeciesORlevel {
  ChineseName: "人科",
  LiveTime:    null,               // → 编译器 earliest(下属) = 2.4 Ma
  children: [ Homo_sapiens ]       // 平铺写法：引用节点学名组装
}

--end notebook--
```

### 4.2 语法要素

| 要素 | 语法 | 说明 |
|---|---|---|
| 包裹 | `--begin notebook--` / `--end notebook--` | 可省略，缺省整文件即正文 |
| 数据块 | `#->define { 名字: 值, ... }` | 常量表（TIME、颜色、生物群名），类比 notebook 的 `\varcell`，**随文件走、无损往返** |
| 模板插值 | `{{名字}}` | 正文里引用 define 的值 |
| 类声明 | `class 名 { 字段: 类型 [= 默认] }` | 字段模板与类型检查依据；内置默认类 `SpeciesORlevel`，可另定义 |
| 节点 | `node 学名 extends 类 { ... }` | **平铺**；两种组装方式：① `children:[引用]`；② `parent: 引用`。禁止同文件混用两种引用方向 |
| 时间值 | `TIME(start, end)`、`TIME(寒武纪)`、`TIME(寒武纪, 300)` | 名字查 `#->define` 与 Life Sequence 年代表快照；单参数=取该单元全区间 |
| 作用域 | `#->bind(level/species, TIME)` 半全局；`#->bind(geo, TIME)` 全局 | bind 声明某类字段的取值语境；geo 写入用户全局偏好（存 `ls_time_axis_presets`/用户配置），level 只影响本文件 |
| 样式 | `#->branch_color(规则)`、`#->text_color(规则)`、`#->set_branch_color(color)`、`#->set_text_color(color)` | 规则可以是常量、按 rank 分色、按年代分色（如 `#->branch_color(by: TIME, palette: ICS)`） |
| 时间轴 | `#->start_time_axis(TIME=ALL, 对齐=纪/世/期, history_axis=false)` | 打开时间坐标；`start_history_axis` 打开人类史侧轴（公元纪年，向右延伸到当代） |
| 默认样式 | `#->start_stl` | 启用系统默认配置（含 ICS 色带背景、默认字体、默认节点形状） |
| 展示 | `#->display` | 声明本文件作为「可渲染制图」输出（区别于纯数据文件） |

### 4.2.1 匿名分支节点（2026-11-01 修订）

保留 `-> [...]`、`-> {...}`，归一化为 kind=branch 的真实节点。匿名不等于没有身份：首次编辑保存时分配并写回稳定 uid，不能每次按 anon-N 重编号。匿名节点存入用户工程，但不伪造参考包里的正式分类单元。

分化事件时间与生存区间分开；旧单参数 TIME 的含义需要迁移确认。绘图的公共竖干不自动成为一个祖先节点。详见 [v0.2 专题修订](life-sequence/模块、假设、群组与树枝形状-v0.2.md) 的 §4.2.1。
### 4.3 指令优先级（从高到低）

1. 节点内显式设置（`set_branch_color` 写在节点体内）
2. 半全局（`#->bind(level, ...)` + 本文件样式指令）
3. 全局（`#->bind(geo, ...)`）
4. `#->start_stl` 系统默认配置

### 4.4 EBNF（节选）

```ebnf
document   = [ "–begin notebook--" ], { directive | classDef | nodeDef }, [ "–end notebook--" ] ;
directive  = "#->", ident, [ "(", argList, ")" ] [ block ] ;
classDef   = "class", ident, "{", { field, ":", type, [ "=", literal ] }, "}" ;
nodeDef    = "node", ident, [ "extends", ident ], "{", { field, ":", value | refList }, "}" ;
value      = string | number | "null" | timeValue | ident | template ;
timeValue  = "TIME", "(", ( number, [",", number] | ident ), ")" ;
refList    = "[", ident, { ",", ident }, "]" ;
```

### 4.5 模块化单树：默认主树与显式挂接（2026-11-01 修订）

维护一个有版本的默认主树，同时保留来源和替代假设。模块可为平铺 .xue 或嵌套 .xur；使用稳定 uid、单一节点定义者和唯一导出根。

import 加载依赖，children 中明确挂接；不按学名或 import 行号猜位置。依赖可共享，同一批节点在一个有效树中不能重复挂接。锁文件固定模块/参考包版本，局部预览与完整发布分别校验。删除原文中未经实测的性能承诺。详见 [v0.2 专题修订](life-sequence/模块、假设、群组与树枝形状-v0.2.md) 的 §4.5。
### 4.6 导入器：不写代码的路径（xmind 等大纲文件 → xur）

**定位**：很多用户不想写 xur，只想「把手头的大纲拖进来变成树」。导入器是独立模块（`shared/xur/importers/`），输出走两条路：①直接生成**规范化 xur 源码**（可继续手写增强）；②直接进可视化校对界面（§7.3）。

**支持格式与解析**（第一版）：

| 格式 | 解析方式 | 说明 |
|---|---|---|
| XMind（新版） | zip → `content.json` | 浏览器端 JSZip 解包，前端导入、不占服务端 |
| XMind（旧版 8） | zip → `content.xml` | DOMParser 兜底，后续再做 |
| 缩进大纲（.txt/.md） | tab/空格层级 | 最简单，保底格式 |

**节点文本 → 字段的启发式拆分**（这是导入器的核心，规则可配置）：

- **拉丁名**：二名法/三名法正则（首字母大写属名 + 小写种加词，容忍斜体标记、亚属括号、`sp.`/`cf.`/`aff.`）；
- **中文名**：CJK 连续串；
- **命名人 + 年份**：括号模式 `（Linnaeus, 1758）`/`(L., 1758)`，缩写与人名列表；
- **数字**：孤立大数（>1000）→ 命名年份 `year_ce`；带小数或 <1000 的数值按上下文 → Mya；
- **其余文本** → `note`（修正信息）；
- **层级 → rank 推断**：对照内置阶元词表（界门纲目科属种…）匹配节点文本；匹配不到按父节点 rank 顺推。

解析结果 = 平铺 taxa + edges（复用 §3.0 数据包的 schema），逐条进入**校对界面**：左栏树图、右栏当前节点的字段表单（中文名/拉丁/命名人/时间/备注），自动解析置信度低的字段标黄。确认后生成 xur 源码 + 产物，走正常发布链路。

### 4.7 多假设：有基线的完整替代视图（2026-11-01 修订）

保存 default 与带基线、研究来源、适用范围的 hypothesis。结构变更原子应用后检查单根、单父、无环，不能仅给边加标签再追加连接。第一版只选一个替代假设，不自动叠加。

节点重挂接、异名、分类概念范围变化是不同问题，不能一律以同名节点覆盖解决。假设切换后重新计算群组和布局。详见 [v0.2 专题修订](life-sequence/模块、假设、群组与树枝形状-v0.2.md) 的 §4.7。
### 4.8 并系群/并组：成员规则与自动标注（2026-11-01 修订）

group 保存明确的 include/exclude、node/subtree 范围、声明类型、来源和适用假设，不改变父子结构；颜色和标注画法放 view。它与 BioGroup 地理/生态资料是不同概念。

不连续成员应分段标注，不能用一个包围大框圈入无关节点。作者声明的群类型和程序校验提示分开；资料不完整时不能自动证明单系/并系/复系。详见 [v0.2 专题修订](life-sequence/模块、假设、群组与树枝形状-v0.2.md) 的 §4.8。

树枝的线型、布局和手调控制参数保存到视图配置；自动、约束和固定制图模式分别处理，详见同文 §4.9。

---
## 5. 编译器实现：读文件、链接、校验与双格式生成（2026-11-01 修订）

原“xur 文本 → simple-mind-map v7 JSON → 新建数据库列”不是当前安卓方案。新版管线为：

```text
xur/xue → 保留定位与注释的 AST → 依赖解析/锁定
→ 统一节点与边模型 → 默认树/所选假设校验 → 群组/视图规则
→ 模型输出或 .xur/.xue 序列化 → XMind/网站独立适配
```

推断候选与编译分开；接受/修正后有效值保存到成员。严格转换不重新编号、不静默丢弃模块/群/假设/视图。源文件唯一权威，缓存可重建；固定手调几何属于需保存的制图内容。

共享核心不依赖 DOM/安卓 API，文件读写和测量通过宿主注入。建议目录、接口、原子保存、旧网站 JSON 兼容及验收见 [v0.2 专题修订](life-sequence/模块、假设、群组与树枝形状-v0.2.md) 的 §5、§6。此为设计方案，尚未完整实现。

---
## 6. 解析 xur

分三层，职责分离：

1. **结构解析**（`analyzer` 前段）：源文本 → AST → 邻接表。只认 `#->`/`class`/`node` 语法，不碰 HTML。
2. **产物解析**（前端 `normalizeMindMapDocument` 扩展）：JSON 产物 → 归一化文档。对 `version<=6` 补 `evolution` 默认段；`version>7` 给出版本告警但仍尽力渲染。
3. **安全清洗**（复用 `server/trees.js` 的 `sanitizeTreeDocument`）：产物入库前过一遍 UID/引用/URL 白名单与 4MB 上限。**服务端不清洗源文本本身**（源文本只是代码，编译产物才是要清洗的对象）。

服务端入口新建 `server/xur.js`：

```
compileAndValidateXur(sourceText)   → { ok, product, diagnostics }   # 试编译，不入库
publishXurTree(sourceText, meta)    → 编译 → sanitize → trees 表落库
                                      （contentFormat:'xur'，源+产物双写）
```

---

## 7. 前端可视化交互（复用现有思维导图）

### 7.1 渲染基座与新增布局

- 基座：`evolution_mind_map.vue`（simple-mind-map）。新增一种布局 `PhyloTimeLayout`（放 `src/utils/phyloTimeLayout.js`，与 `artTreeLayout.js` 并列注册）：
  - **y 轴**：沿用思维导图纵向排布（兄弟等距，子树紧凑）；
  - **x 轴**：由 `evolution.timeAxis` + `timeAxis.js` 把每节点的 Mya 区间换算成坐标，支长 = 生存时间跨度（或分化时间，可切换）；
  - **背景层**：ICS 年代色带（`ls_geo_times.color_hex`），随轴模式联动刻度；
  - **节点形状**：阶元=竖线段（生存区间条），物种=圆点；区间条颜色可用 `#->branch_color(by:TIME)` 按年代渐变。
- 无 `evolution` 段（老 v6 文件/普通思维导图）→ 自动回落到现有布局，**一套组件两种模式**。

### 7.2 交互清单

| 交互 | 实现 |
|---|---|
| 缩放/拖拽/画布平移 | simple-mind-map 自带，直接用 |
| 节点点击 → 详情卡 | 显示中文名/学名/命名人/命名年份/生存时间条(在色带上的位置)/生物群链接 |
| 时间游标（hover 轴） | 拉一条竖线，高亮所有「当时存活」的类群（`startMya<=mya<endMya`） |
| 生物群联动 | 详情卡里点生物群 → 弹古地理/现代地理映射（读 `ls_bio_group_geo`） |
| 搜索定位 | 学名/中文名模糊搜索 → 画布聚焦到该节点 |
| 大树性能 | 复用 `ART_TREE_NODE_LIMIT` 思路 + 视锥剔除 + LOD（超过阈值把深层子树折叠成「+N 属」摘要节点，点开展开） |
| 装饰视图 | `artTreeLayout.js` 保留，作为「艺术图」导出模式 |
| 导入入口 | 工具栏「导入」：拖 xmind/缩进大纲 → 启发式解析 → 左树右表单校对界面（§4.6），低置信字段标黄 |
| 多假设切换 | 工具栏「分类方案」下拉（default + 各 hypothesis），切换时局部重排，变化的边高亮；节点详情卡内列「各研究处理对照表」 |
| 并系群圈注 | 读 `evolution.groups`，自动画纵向色带/虚线框（§4.8），点击标注名过滤/闪烁成员 |

### 7.3 编辑器形态：以 xmind 为蓝图的 app（2026-10-31 手稿修订）

以 xmind 的操作手感为蓝图做独立编辑器 app，**双引擎分工**（项目里两套渲染正好各就各位）：

| 引擎 | 用在哪 | 干什么 |
|---|---|---|
| **simple-mind-map**（`evolution_mind_map.vue` 基座） | 编辑画布 | xmind 核心交互：Tab 建子节点、Enter 建同级、拖拽改挂接、双击改名 |
| **LifeTreeDom / `lifeTreeLayout.js`** | 阅读态渲染 | 站内查看页的 DOM 渲染（与编辑画布分离） |

- **画布建节点默认 = 匿名分支**（§4.2.1 的 `->`）：Tab 出来的无名节点就是匿名分支，双击命名后转为正式类群节点并弹出字段面板——手稿里「遇到 -> 就分支」在画布上的对应物。
- **双面板布局**（手稿「代码界面」）：左栏画布或源码（CodeMirror，xur 高亮 + `#->`/import 补全，补全表来自 define 与数据包），右栏**字段区**（当前节点的中文名/拉丁/命名人/时间表单）。
- **入口格式**（手稿顶部）：导入 xmind / 纯文本 `.xur` / JSON，统一走编译脚本；「新建模块」= 建新文件夹 + 阶元模块文件（§4.5）。
- 与真相的关系：画布编辑 → 产物 JSON（导出/发布）；「重新生成源码」为显式操作，输出规范化 xur（§1 修订）。源码面板仍是高级用户的完整入口，两个视角指向同一份邻接表。

---

## 8. 后台上传（保留源文件 + xur）

### 8.1 流程

```
official_tree_admin.vue 新增「上传 .xur」
  → 选文件（.xur 文本，UTF-8，上限 2MB；CRLF 归一化）
  → POST /api/xur/compile          # 试编译：返回产物摘要(节点数/深度/时间范围)+诊断，不入库
  → 管理员确认
  → POST /api/trees  { contentFormat:'xur', xurSource, meta }
       服务端：重新编译（不信任上传产物）→ sanitizeTreeDocument(产物)
       → 落库：trees.content_xur_source + trees.content_xur（+ 常规树字段）
  → （可选勾选）写入 Life Sequence：taxa/edges 按 latin_name upsert，
       冲突时生成 diff 清单供管理员二次确认
```

### 8.2 API 与权限

| 端点 | 方法 | 权限 | 说明 |
|---|---|---|---|
| `/api/xur/compile` | POST | 登录 | 试编译，返回诊断，不入库 |
| `/api/trees`（`contentFormat:'xur'`） | POST/PUT | 沿用现有树权限 | 发布；PUT 不传 xurSource 时沿用原产物 |
| `/api/trees/:id/export?as=source\|product` | GET | 公开 | 下载 `.xur` / `.xur.json` |
| Life Sequence 管理页（`ls_*` 表的 CRUD） | — | ADMIN/站点所有者 | 年代表、生物群、地层维护 |

### 8.3 迁移

一个迁移文件搞定（如 `0028_life_sequence.sql`）：`ls_*` 七张表 + `trees` 表加 `content_xur_source`/`content_xur` 两列。部署时照例 `npm run db:migrate:remote`。

---

## 9. 实施路线图

| 阶段 | 内容 | 依赖 |
|---|---|---|
| M1 | ICS 年代表录入 + `shared/life-sequence/` 数据包（含 schema 校验单测） | 无 |
| M2 | `shared/xur/` 编译器五模块（含 import 拼接 + 两层编译：模块级/整树级）+ 快照注入 + 单测（`tests/xur.test.mjs`） | M1 |
| M2.5 | 导入器（xmind 新版/缩进大纲 → 启发式拆分 → 平铺 schema）+ 校对界面（左树右表单） | M2 |
| M3 | 编辑器：源码面板 + 实时预览 + 诊断展示 | M2 |
| M4 | 渲染：`PhyloTimeLayout` + 年代色带背景 + 详情卡 + 时间游标 + 多假设切换 + 并系群圈注 | M2 |
| M5 | 后台上传/试编译/双份落库/导出端点（模块上传 = 挂接进主树，走整树编译校验） | M2, M4 |
| M6 | Life Sequence 入库（upsert + diff 确认）+ 生物群/地层联动视图 | M5 |
| 远期 | 源码⇄画布双向同步（规范化序列化已备，交互层缓做）；人类史侧轴（`start_history_axis`）；XMind 旧版 XML 与其他大纲格式 | — |

---

## 10. 风险与已纠正的设计点

1. **命名年份 `->TIME`**：公元纪年 ≠ Mya，已拆为 `year_ce`（见 3.2），否则 1758 会被当成 1.758 Ma。
2. **「非嵌套节点」与前端嵌套 JSON 的边界**：数据库与源文件都平铺，嵌套只存在于编译产物——转换全部收敛在编译器 `analyzer` 一处，避免多处各写一遍组树逻辑。
3. **大树性能**：全地史树可能上万节点，simple-mind-map 直渲染会卡；LOD + 视锥剔除列入 M4 验收项，不作为可选优化。
4. **产物版本兼容**：v6 老文件必须照常打开（`normalizeMindMapDocument` 补默认值），`XUR_VERSION` 升 7 时前端读侧先兼容、写侧再升级。
5. **不做的事**（吸取 Laup 教训）：不做画布→源码的反向翻译适配器；不做第二份清洗实现（服务端/客户端清洗必须同一份或同步改）；`shared/xur/` 不引 DOM 依赖。
6. **未决问题（需拍板）**：
   - 源文件扩展名 `.xur`（源）与 `.xur.json`（产物）的命名是否接受；
   - 生物群/古地理的地理参照用什么坐标系（自由文本 → 结构化，第二版再定）；
   - Life Sequence 数据的录入是「从 xur 文件沉淀」还是也提供后台表单直录（建议两者都要，M6 定）。
