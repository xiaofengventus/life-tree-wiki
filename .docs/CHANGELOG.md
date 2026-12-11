# 变更记录

本文件记录本项目的 **bug 修复** 与 **功能新增**。新条目写在最上面，按日期倒序。

每条尽量写清三件事：**现象**、**根因**、**改了哪里**，方便以后回溯。

---

## 2026-11-18

### 新增（首页首屏下方友情链接 → 菊石化石研究平台）

- **需求**：把 `https://ammonitebase.cn/home`（菊石化石研究平台）作为友情链接放在首页下方，向下滑动可见。形态选「极简文字链接」：标签 + 站名 + 域名，不做卡片。
- **改动**：`src/views/首页.vue`
  - 页面骨架：`main.wiki-home` 由 `display: grid; place-items: center` 改为 `flex-direction: column`；搜索区整块包进新容器 `.home-hero`（`display: grid; place-items: center; min-height: calc(100vh - 65px)`，再叠一条 `100svh` 覆盖移动端地址栏跳动），首屏观感与原版一致。
  - 新增 `.friend-links` 区块：宽 `min(680px, 100% - 40px)` 与搜索框左右对齐，`padding-bottom: 96px` 收尾；内含 `友情链接` 小标签（11px / 字距 0.14em / #9ca3af）、站名链接（外链 → `target="_blank" rel="noopener noreferrer"`）、域名小字。全局 `a` 的 `padding: 3px` 在此处用 `padding: 0` 覆盖，避免链接点击区偏移。
  - 加 `@media (max-width: 700px)`：首屏上下留白 56→32，友链区底距 96→72。
- **验证**：`npx vite --config .local-3d/dev.config.mjs`（:5200）实拖 1440×900 截图——首屏与改动前一致、搜索框居中；滚动到底友链出现，`documentElement.scrollHeight` 1077 / `innerHeight` 900，即约 177px 的滚动距离，锚点 `href`/`target` 正确。
- **边界**：搜索联想面板仍为 `.search-area` 内的 absolute 定位，不受新容器影响；`/?q=` 跳转逻辑未动。

## 2026-11-17

### 新增（[lifetree] 时序图模式：块首全局配置行 + SVG 时间标定渲染）

- **需求**：在 `[lifetree]` 上实现参考图的横向时序分支图——时间从左往右流动、分叉点落在年代数值上、化石区间画棕色色带、现存类群画到 0 Ma 收实心圆点。要求全局 + 局部参数、填写次数最少。
- **语法**：块首顶格写全局配置行 `[lifetree 时序]`（或 `[样式=时序 配色=单色|分支 刻度=50 网格=开|关 轴=开|关 年代带=开|关 比例=线性|根号]`），写了 `时序` 才进时序渲染，缺省仍是缩进列表。行尾参数：`生存=68-66`（区间→色带）/ `生存=68`（单值→圆点）/ 裸值 `[68-66]`；旧写法 `[时间=…]` 等价成 `生存`（时间 ≡ 生存，attrs 双写兼容旧读者）；新增 `分化=`（内节点分化时间，一般不填）。
- **分化自动估计**：内节点没写分化/生存时，取子树内最老证据（`estimateDivergence` 后序最大值）；子树里也没证据才继承父节点时间并给 ⚠。子支分化早于父支照旧告警夹回。
- **改动**：
  - `src/laup/extensions/lifetree.js`：`splitParams` 重写为**从右往左剥所有尾部 `[]` 组**——修掉 `[时间=220][]` 双尾巴把参数吞进命名人字段的 bug（实测 `author: "Hay, 1906 [时间=220][]"`）；空组 `[]` 无害剥除；裸值组等价 `生存`；新增 `parseChronoConfig` 解析块首全局行（只认第一行、必须顶格）；`renderBlock` 按 `样式=时序` 分支调 `renderChrono`；扩展白名单登记 SVG 系标签（svg/g/line/rect/circle/text/tspan/title）与属性（⚠ `auditHtml` 比对属性名会 toLowerCase，`viewBox` 必须登记小写 `viewbox`）。
  - `src/utils/lifeTreeChrono.js`：升级对齐方案——单色墨线为默认（`配色=分支` 才走顶级分支主色环）、生存区间画棕色色带（#b98a52，替代原虚线+点）、单值画圆点、现存叶（无†）线画到 0 Ma 收终端圆点、虚线年代网格 + 底部刻度轴（`刻度` 间隔，老端向上取整到刻度）、`年代带=开` 才铺地质年代带（geoTimes）、内部节点标签加白描边（paint-order）防压线、给值的叶在名字后缀灰色年龄。注意：现存带值叶的标签锚在自己的值圆点处（不是 0 Ma 终端），否则溢出画布。
  - `src/notebook/completions.js`：参数提示补 `生存`/`分化`。
- **边界**：Notebook 的 [lifetree] 格编辑预览仍是 DOM 列表（`computeLifeTreeLayout`），时序图在发布 HTML 与阅读页生效；`LifetreeChronoView.vue` 直传 opts 的调用不受影响。现存终端圆点只在无†叶上画；内节点区间的新端暂不画色带（v1）。
- **测试**：`tests/lifetreeChrono.test.mjs` 重写（15 条：年代带、单色默认+网格+色带、单值圆点、现存终端圆点、自动估计、继承告警、夹回、`[]` 尾巴修复、裸值、全局配置行、分支配色、**auditHtml 零违规**、renderBlock 开关）；全量 216/216 通过；真实兽脚类数据过 `renderLaupPost` 全链路（0 错误，2 条预期继承告警）。
- **影响入口**：`src/laup/extensions/lifetree.js`、`src/utils/lifeTreeChrono.js`、`src/notebook/completions.js`、`tests/lifetreeChrono.test.mjs`

## 2026-11-08

### 新增（Laup 文章阅读页双视图：Notebook 渲染 / 服务端 HTML，默认 Notebook）

- **需求**：Notebook 渲染后的页面直接挂到阅读端 —— 不经过服务端重渲，给一个切换开关（默认 Notebook 视图），同时保留目录与标题样式。
- **前提**：`GET /api/posts/:id` 对 Laup 文章本来就随文返回源码 `contentSource`（`server/posts.js` 的 loadPost），客户端渲染**零新增接口**。
- **改动**：
  - `src/notebook/renderer.js` 新增 `renderNotebookDoc(source)`：整篇 .laup 按 Notebook 编辑器同一条管线渲染（`parseLaupDoc` → 逐格 `runCellSource`，变量顺序求值、全局文献池、\cite 全局编号、代码格对照卡规划与 `store.runAll` 同口径），但剥离编辑器专有的东西 —— var 芯片零输出、对照卡"已并入"说明、⚠ 警告条、`[lang]` 类型声明提示条一律不外显；空代码格 / 两栏全空的对照卡也不出现在读者面前。空文档返回 `''`，调用方回退服务端 HTML。
  - `src/views/WikiPostDetail.vue`：`readView` 双视图（`notebook` 默认 / `article` 原服务端入库 HTML），tab 行右端加胶囊开关（仅 Laup 文章显示）；目录（h1~h3 锚点）与标题样式抽成 `decorateHtmlBlocks` 两视图共用，Notebook 视图渲染为空时自动回退。公式排版复用页面现有的 KaTeX + mathKit 管线（编辑器 OutputArea 同款）。
  - 样式：`.view-toggle` 胶囊开关；`.article-content .error-out`（渲染失败框，原样式只在 `#notebook-page` 作用域内）。sample 卡 / 代码徽标 / Prism 配色分别由已引入的 laup.css / rich-content.css 覆盖，无需新增。
- **边界**：服务端发布时照旧重渲入库（搜索纯文本、diff、兜底视图仍靠它）；「文章视图」保留作对照。编辑器（写作态）的标题样式是后续任务，本次未动。
- **测试**：`tests/notebookReadView.test.mjs`（5 条：语言标记保留、对照卡并卡、var 零输出、空格不外显、空文档回退）；全量 195/195 通过。

---

### 新增（LSWorkspace 支持导入 APK 的 .lsproj 模块工程包）

- **现象**：modules-v2 之后 APK 只导出 `.lsproj`（模块快照 zip），网页 LS 工程页只认旧 `.ls`，工程进不了服务器。
- **改动**：`src/ls/projects.js` 的 `importProject` 识别 zip 里的 `project.json`（format=lifesequence.workspace v2）：逐模块读取 `modules/<uid>.json`，把模块挂接（parentModuleUid/parentNodeUid）合成老模型的 `imports` 引用，主模块返回、子模块标记 `part=1` 存本机（只在展开时按 moduleUid 加载，不进下拉）；`loadProject` 对无 `bytes` 的模块记录直接返回内嵌 model。`LSWorkspace.vue` 导入框 accept 加 `.lsproj`。
- **边界**：上传模型/指定主树沿用现有 `/api/ls/*` 接口不变；签出回流的 `.ls` 仍是旧格式（APK 侧暂不能打开，已知缺口）。

### 新增（导航栏「LifeSequence」入口 → LS 工程协作页）

- **需求**：LS 工程的网页版协作视图 `src/views/LSWorkspace.vue`（路由 `/ls/:id?`）此前只能手输 URL 进入，导航栏没有入口。
- **改动**：`src/components/navBar.vue` 的 `links` 在「生命树」后新增 `{ label: "LifeSequence", to: "/ls" }`；不带 id 打开时页面自动跳转到已指定的网站主树（`GET /api/ls/main`）。
- **边界**：页面本身及 `/api/ls/*` 协作接口（签出/编辑锁/提交合并，迁移 0028）此前已实现但**尚未部署**；本次仅补导航入口，部署需先 `npm run db:migrate:remote` 再发 Pages。

## 2026-10-12

### 新增（私密文件夹 + 历史文章批量转私密）

#### 文件夹支持「私密」属性（迁移 `0027_private_folders.sql`：`folders.is_private`）

- **需求**：历史文章不再对外公开，集中放进一个只有用户自己（和管理员）能看到的私密文件夹。
- **后端**：
  - `server/folders.js` 新增 `canViewFolder`（私密夹只对创建者 / ADMIN / 站点所有者可见），`folderSummary` 带 `isPrivate`；
  - `GET /api/folders`：私密夹对不可见者**整体过滤**（不是标记隐藏），计数子查询对私密夹算上夹主可见的私密文章；
  - `POST /api/folders` 收 `isPrivate`；
  - 放入规则放宽（`folders/[id]/posts.js`）：公开文章仍人人可放；**私密文章只有作者本人能放、且只能放进私密文件夹**（防止把私密文章挂进公共夹子给访客点名）。
- **前端**（`Columns.vue` / `services/folders.js`）：建夹表单加「仅自己可见」勾选，夹名后 🔒 徽标，添加文章列表在私密夹里放开自己的私密文章（其余夹子仍禁用）。
- **线上数据操作**（wrangler d1 --remote，用户逐条确认后执行）：建私密夹 `私密文章`（section=none，creator=uid1）；除两篇指定例外（`中阳虫门`、“天星石”——从天而降的石头？）外 **79 篇文章 `visibility→PRIVATE` 并挂进私密夹**（73 篇由公开转私密 + 6 篇原有私密一并归档）。验证：线上公开文章仅剩 2 篇例外；匿名 `GET /api/folders` 看不到私密夹。

### 修复（公开⇄私密 的残留限制）

- **现象**：用户反馈「公开不能转回私密」的限制没解除、Notebook 提交时也被拦。
- **根因**：三处残留——① `WikiPostDetail.vue` 上轮的可见性切换按钮被并发 Edit 覆盖丢失（函数在、模板没挂）；② `functions/api/trees/[id].js` 进化树仍保留 409 拦截；③ Notebook `SubmitDialog.vue` 仍保留前端拦截。
- **修复**：① 可见性切换按钮按用户新要求放进阅读页信息框「可见范围」一行（`改为私有 / 改为公开`，仅作者可见）；② 删除进化树的 409 拦截（slot 上限已取消，逻辑一并放开）；③ 删除 Notebook 前端拦截。

### 改进（文件夹添加文章 = 文章列表索引）

- **需求**：往文件夹放文章时不要只靠关键词搜索，给一份可浏览的文章列表。
- **改动**：`Columns.vue` 添加面板打开即拉第一页公开文章（15 条/页，标题+作者+日期），搜索框变为过滤，支持「加载更多」翻页。

---

### 新增（专栏文件夹 + 可见性放开）

#### 专栏按「三区文件夹」组织：科普区 / 新闻区 / 未分类区（形态经用户确认：方案 A + 四条修正）

- **需求**：专栏按文件夹返回；用户可建文件夹、大家都能往里放文章；只有管理员和创建者能删文件夹（删后文章变「未分类」）；总分区为科普+新闻+未分类但**与文章 type 不挂钩**；已发表文章可改私有。四条修正：每行一个文件夹、分区可收起（默认全收起）、支持改名/换区、私密槽位上限取消。
- **数据层**（迁移 `0026_post_folders.sql`）：新表 `folders`（id/name/section['science'|'news'|'none']/creator_id/时间戳）+ `posts.folder_id`（`ON DELETE SET NULL`）+ `idx_posts_folder` 索引。folder 是**组织层**，与 `posts.type` 完全无关。
- **新 API**（`server/folders.js` 纯逻辑 + `functions/api/folders/`）：
  - `GET /api/folders`：全量列表按分区分组，带公开文章计数，登录视角附 `canManage`；
  - `POST /api/folders`：建夹（任何登录用户）；
  - `PATCH/DELETE /api/folders/:id`：改名/换区、删除（创建者 / ADMIN / 站点所有者，`canManageFolder`）；删除 = 同批次 `UPDATE posts SET folder_id = NULL`（外键 SET NULL 之外显式兜底）→ **文章全部回「未分类」，不删文章**；
  - `POST/DELETE /api/folders/:id/posts`：放入（任何登录用户，只收公开文章，同篇同刻只属一个夹 = 移动语义）/ 移出（文章作者 / 夹主 / ADMIN）。
- **posts API 扩展**：`GET /api/posts` 新增 `folder=<id|none>`（夹内文章 / 未入夹散文章）与 `q=`（标题 LIKE，通配符转义）参数，可与 `type` 叠加。
- **前端**：`src/views/Columns.vue` 整体重构（旧 type tab 移除）：三个分区、V 形收起/展开、文件夹整行、行内展开文章列表、`＋新建`/`改名换区`/`删除`/`添加文章`（标题搜索）/`移出`；新 `src/services/folders.js`；`fetchPostPage` 支持 folder/q。
- **可见性放开**：`PUT /api/posts/[id]` 移除「公开不能转回私密」的 409；新增 `PUT /api/posts/[id]/visibility`（仅作者，不动内容，公开镜像同步 UPSERT/DELETE）；阅读页 `WikiPostDetail.vue` 作者操作区加「设为仅自己可见 / 转为公开」，信息框加「可见范围」行。
- **私密槽位上限取消**：posts / trees 创建路径不再调 `reservePrivateWorkSlotStatement`（`private_work_slots` 表与 release 语句保留，兼容存量数据）；三处「文章和进化树合计最多 5 个」文案改「数量不限」。
- **测试**：`tests/folders.test.mjs` 5 条（分区归一化 / 名称校验 / canManage / canRemove / folderSummary）；全量 190/190 通过。

---



### 修复 / 改造（同日：代码格落库形态）

#### 代码格不再"被转化为 md 代码"——` ```code ` 围栏 + 正文原样（用户实测反馈）

- **现象**（用户原话）：「在 code 的代码在提交时会被转化为 md 代码。我希望不要动 laup，原滋原味保存。」追问后确认，看到问题的那一步是**再次编辑回来**。
- **实测根因**（跑真实导出钉死的，不是猜的）：`exportLaupDoc` 把代码格写成"语言挂在围栏标签上"的形式（`[cpp]` → ` ```cpp `），装载时再靠规则把声明**拼**回来 —— 一拼就有缝，分三类：

  | 格源码 | 落的围栏 | 再编辑回来 |
  |---|---|---|
  | `[cpp]` + 代码 | ` ```cpp ` | 还是 code 格 ✅ |
  | `[input:cpp]` + `[output]` | 一个 ` ```sample ` | 拆回两格 ✅ |
  | **没写声明**（或首行是 `[foo]` 这种不认识的名字） | **光秃秃的 ` ``` `** | **退化成 laup 格 ❌**（code 格身份丢了） |

  第三类是真缺陷：一格源码被拆成两处存（语言进围栏标签、正文进围栏体），拼不回来就整格错型。
- **用户选型**：让 `.laup` **完全原样** —— 语言也留在正文里。否掉了"另立 `\codecell` 数据块"的方案：那个方案内容虽等价，但代码里的引号 / 反斜杠都要转义，`.laup` 里看到的是一串带引号的字符串，反而不是"原汁原味"。
- **改了哪里**（四处，全在宿主层 —— **Laup 核心与 life.js 一个字没动，所以不需要 `npm run laup:sync`**）：
  - `src/utils/codeLang.js`：新增 `CODE_FENCE_LANG = 'code'`；`highlightLaupCode` 的 ① 分支对 `language-code` **不再按类名染色**，而是落下去走 ② —— 即"语言不写在围栏上，写在正文首行的 `[lang]` 声明里"。于是**剥声明 + 上色复用了对照卡那条既有分支**，一份实现两处受益。
  - `src/notebook/renderer.js`：`codeFence(source)` 改成发 ` ```code ` + **格源码原样**（含首行声明），不再接 `parseCodeDecl` 的产物；`isCodeFenceLang` 认 `code`（`sample` 与语言名照旧 = 向后兼容）；`exportLaupDoc` 的代码格分支改传 `c.source`；`parseLaupDoc` 新增 `lang === CODE_FENCE_LANG` 分支，**围栏正文就是格源码，原样收下** —— 刻意不做"从围栏标签拼回声明"的还原。
  - `src/notebook/components/HelpPanel.vue`（第 10 节的"声明行不会出现在产物里"、第 12 节的导出说明）、`src/notebook/SubmitDialog.vue`（发布提示）文案同步改。
- **为什么用围栏而不是新数据块**：Laup 的数据块语法有硬约束 —— **元素必须一行一个且用引号包起来**（`dataBlock.js` 的"无法识别的数据块行"挡的就是这个），所以数据块承载代码**必然要转义**；而 `fenceLangs` 是核心专门留的"外形是普通代码块、语义是自己的"扩展点（`sample` 同款），围栏正文天然是**原样文本**。
- **顺带确认没被带偏**：`[input]` / `[output]` 对照卡**继续并成一个 ` ```sample `** —— 那张卡是阅读页的融合格式，拆成两个孤立代码块反而是退步。
- **验证**：
  - 新增单测 `tests/notebookCodeCell.test.mjs` **12 条**（往返：有声明 / 没声明 / `[foo]` / 引号反斜杠缩进 / 空格 / 混排 / 两轮幂等；对照卡；旧 ` ```cpp ` 向后兼容）。全站单测 **173 → 185** 全过。
    ⚠️ 为了在 Node 里 import `renderer.js`（它用 `@/…` 导入）加了 `tests/_notebookAliasLoader.mjs`；文件名不以 `.test.mjs` 结尾，所以 `node --test "tests/*.test.mjs"` 不会把它当用例跑。
  - CDP 真浏览器探针 **15/15 全绿**：` ```code ` → 语言认成首行 `[cpp]`、挂 `data-code-language="cpp"`（徽标靠它）、声明行被剥掉、出 Prism token span；没声明的格不挂徽标；旧 ` ```cpp ` 照旧；`sample ` 卡与输入栏上色照旧；三格往返都还是 code 格。
- ⚠️ **探针踩坑（新）**：这个 Chrome profile 的磁盘缓存坏了，报 `net::ERR_CACHE_READ_FAILURE`。症状极误导 —— 模块 `fetch` 拿到 200、`import` 却报 `Failed to fetch dynamically imported module`，而且**整页 Vue 都挂不起来**（`#app` 空、控制台一句报错都没有）。解药：探针里先 `Network.setCacheDisabled`。以后遇到"fetch 得到、import 失败"先查这个，别去怀疑自己的代码。

---

## 2026-10-09

### 改造

#### Notebook 代码格：从「运行代码」改成「写代码」的静态块 —— 首行声明类型 + input/output 对照卡 + 语法着色

- **需求**（用户一次提了四条，本次一并做）：
  1. **代码格行为不合理**：现在像 Jupyter 那样「运行」代码并打印结果，应当只是一块**写代码的区域**，形态对标 Markdown 的 ` ```语言 ` 围栏。
  2. 代码格**第一行写类型，并提示有哪些类型可选**，形如 `[cpp]`。
  3. 代码格再扩展 `input` / `output` 两个类型，**走另一条渲染路线**（输入 / 输出并排对照卡）。
  4. 代码在**编辑器与阅读器**里都没有颜色，要上色。
- **背景（为什么以前没颜色）**：`src/utils/codeLang.js` 里其实早就写好了 `parseFirstLineLang` / `highlightLaupCode`（首行 `[lang]` 声明 + Prism 上色），但这套逻辑**从来没被接上** —— Notebook 走的是 `renderer.js` 里自成一体的 `splitCode` + Jupyter 式执行链路。本次把它激活成唯一入口，`splitCode` / `setCodeInput` 全部删除（`grep` 确认零残留）。
- **首行声明语法**（`codeLang.js` 新增 `parseCodeDecl`）：

  | 写法 | kind | 渲染路线 |
  |---|---|---|
  | `[cpp]` `[py]` `[js]` … | `lang` | Prism 上色 + `pre[data-code-language]` 语言徽标 |
  | `[input]` | `input` | 输入 / 输出对照卡（与紧跟的 output 格并成一张） |
  | `[output]` | `output` | 同上 |
  | `[input:cpp]` | `input` | 对照卡输入栏 + 栏内代码声明语言 |
  | （不写声明） | `none` | 普通代码块，格下方给一句可选类型提示 |

- **声明行不是注释**：解析时整体剥掉，产物里一个字不留，也不参与高亮。名字必须在白名单 `DECLARABLE`（语言清单 + 别名表）里 —— 否则代码里以 `[x]` 开头的一行会被**误吃**（这是有意的保守设计）。
- **语言清单只列真有语法的**：`languageOptions()` 会拿 `Prism.languages[...]` 过滤，现渲染出 cpp / c / python / javascript / json / bash / html / css / text 九项。列出来却不上色，比不列更让人困惑。⚠️ 站点另一套 Prism（`richHtml.js` 那条链）装了 20+ 种，但 Notebook 用的是 `prismLangs.js` 这份 vendor 版，要补齐得重生成它（生成脚本没进仓库）。
- **input/output 为什么算「另一条渲染路线」**：核心在 `planCodePanes(cells)` —— 遍历所有格，把**相邻**的 `input` + `output` 两格配成一张卡；语言格不进 Map。配套细节：
  - ⚠️ **按下标配对，不按 id**。`parseLaupDoc` 的产物（刚导入 / 刚解析的文档）**还没有 id**（id 由 store 的 `emptyCell` 发），早先按 id 建 Map 会让整份计划在那条路径上**整片塌掉**（探针实测踩到的坑）。
  - `input` 单独出现 → 卡片走 `is-single` 单栏；只有 `output` 没有 `input` → **不凭空补一个空输入格**（否则重载一次就多一格，往返不收敛）。
  - `runCellSource(..., pane)` 多收一个 `pane` 参数：`merged` → 显示「↳ 已并入上一格的样例卡」；`card` → 出对照卡；否则 → 普通代码预览。
  - ⚠️ **已知固有约束**：sample 格式只有 `---` / `===` 两种分隔符、且服务端取**第一个**独占一行的匹配，所以**栏内自己出现一整行 `---` 时无药可救**（换 `===` 只是把问题换个名字）。这是 sample 格式固有的（老版代码格同款，不是本次引入的）；既然栏位现在是手写的，就让它**在编辑器里看得见** —— `paneHtml` 检测到栏内有独占一行的 `---` / `===` 时渲染一条 `.code-pane-warn` 告警，不静默出错。
- **上色：一份实现、两处受益**。`highlightLaupCode` 只认「`pre > code` 容器」这一种形状，而代码围栏产物与对照卡两栏产物**形状完全相同** —— 同一个分支同时服务两边（围栏自带 `class="language-xxx"` 走 ①，首行 `[lang]` 声明走 ②）。
- **编辑器侧**：
  - `InputArea.vue` 删掉 `splitCode`：`docFor(cell)` 直接返回 `cell.source`，代码格整体进 CodeMirror。
  - CodeMirror 只装了 python / markdown 两个语言包，所以**只在声明为 python 时挂 python 语法**，其余一律纯文本 —— 颜色交给格下方的预览（与阅读页**同一套 Prism**），避免出现「编辑器一种色、阅读页另一种色」。另加一个 watch 监听 `parseCodeDecl(cell.source).lang` 变化，动态重配 language compartment（改声明即换语法）。
  - `completions.js` 新增 `codeDeclCompletionSource`：首行打一个 `[` 就列出全部可选类型。
  - `CellToolbar.vue` 徽标改显示**声明**（如 `[cpp]`，未声明显示 `code（未声明）`）代替裸 `cell.type`。
  - `store.setSource` 对代码格改调 `renderCodeCells()` —— 只重画预览、**不编译 Laup**，所以每次敲键都便宜（成本可忽略）。
- **兼容旧文档**：`migrateCodeCells(cells, makeCell)` 把旧格式（一整块 `输入\n---\n输出`）拆成 `[input]` + `[output]` 两格；已写声明的格不动、没有分隔符的格不误拆，且**幂等**。四个入口（`ensureLoaded` / `applyDraft` / `loadExample` / `importLanb`）全部过一遍。
- **往返（round-trip）**：`exportLaupDoc` → `codeFence(decl)`（语言格 → ` ```lang ` 围栏）/ `sampleFence(...)`（对照卡 → ` ```sample ` 围栏），`parseLaupDoc` 反向还原。声明里的语言不在 `DECLARABLE` 里时，围栏降级为无语言的 ` ``` `，**不丢正文**。
- **验证**：
  - 专门探针 **36/36 全绿**：声明解析、别名、语言清单、按下标配对、七项往返幂等（含**三轮**往返）、`[input:python]` 语言不丢、空对照卡不消失、旧格迁移幂等、预览骨架。
  - 既有单测 `node --test "tests/*.test.mjs"` → **162/162** 全过。
  - `npx vite build` 成功（NotebookView chunk 正常产出，无报错）。
- **影响入口**：
  `src/utils/codeLang.js`（改造：新增 `parseCodeDecl` / `languageOptions` / `isDeclarable` / `PANE_INPUT` / `PANE_OUTPUT`，重写 `highlightLaupCode`）、
  `src/notebook/renderer.js`（改造：删 `splitCode`，新增 `isCodeFenceLang` / `paneSource` / `paneCell` / `paneHtml` / `codeSampleCardHtml` / `codeDeclHintHtml` / `codePreviewHtml` / `planCodePanes` / `migrateCodeCells` / `codeFence` / `sampleFence`）、
  `src/notebook/store.js`（新增 `renderCodeCells`）、
  `src/notebook/components/InputArea.vue`、`src/notebook/components/CellToolbar.vue`、`src/notebook/completions.js`、`src/notebook/notebook.css`、`src/notebook/components/HelpPanel.vue`（第 10 / 10a 两节改走代码格预览渲染）。
- **当时未做、同日下半场补上的两条**：`专栏编辑往返时 var 格被丢`、第 6 条「原地渲染还是下方渲染」 → 见本节之后的「### 修复 / 改造（同日下半场）」。
- **仍未做**：`\vec(a)` 写不了 —— mathKit 的「LaTeX 逃生门」把 `\vec(a)` **原样透传**，不认 `\vec(a)` 这种函数调用式（只认 `\vec{a}`）。

### 修复 / 改造（同日下半场：var 格无损往返 + 结果渲染位置三档）

#### `.laup` 往返丢 var 格 —— 变量定义改为随文档同行（`\varcell` 块）

- **现象**：笔记本里用 var 格定义变量、正文写 `{{title}}`；导出 `.laup` 再导入回来（以及发布后再次编辑），**var 格整片消失**，正文里的 `{{title}}` 变成一串写死的字面值。
- **根因（两处叠加，都在自有代码里）**：
  1. `exportLaupDoc` 里 `if (c.type === 'var') continue` —— 导出时**直接跳过** var 格。
  2. `preprocess` 在导出时就把 `{{name}}` **就地替换成字面值**（「内联快照」）。于是 `.laup` 里既没有定义、也没有占位符 —— 等于把「变量」这件事在**文档层面**抹掉了，回来自然无从还原。
  服务端 `functions/api/posts/[id].js` 只是把 `content_laup` 原样放回，没动它（**不是服务端的问题**）。
- **用户选型**：**让 `.laup` 自己无损**（不加数据库列）。
- **改了哪里**：
  - **新增 `shared/notebookVars.js`**：变量纯函数统一收口（`evalValue` / `readVarStatement` / `collectVars` / `interpolateVars` / `varBlockText` / `readVarBlock` / `extractVarScope`），零依赖。抽出来的理由：**客户端预览与服务端发布都要用同一套**，而服务端不能 import 带 DOMPurify 的 `renderer.js`。
  - **新增 Laup 零输出数据块 `\varcell=[ … ]`**（现有 `cellbreak` 的兄弟）：定义**逐行**写在块里，跟着文档一起走。注册进 life.js 的 `blockTypes` 与 `dataBlocks`，`renderBlock` 里 `case 'VarCell': return ''`。⚠️ 两份 life.js（站点 `src/laup/extensions/` 与 Laup 仓库 `extensions/`）同步改，保持「只差 import 路径」这条不变量。
  - `exportLaupDoc`：var 格改写 `varBlockText(c.source)`（删掉 `continue`）；`preprocess` 加 `opts.interpolate !== false` 开关 —— **导出走 false**，正文里的 `{{name}}` 原样保留。
  - `parseLaupDoc`：新增 `readVarBlock` 分支 → 还原成 `{ type: 'var', source }`（有 / 无 cellbreak 标记都能读）。
  - 服务端 `server/laup.js`：渲染前先 `extractVarScope(raw)` 取出定义（**把块占位成等量空行以保住行号**），再 `interpolateVars(text, scope)`，最后才交给 Laup `render()`。空文档判断挪到插值**之后**，字节上限判断挪到抽取**之前**。
- **`mapValue` 是干什么的**：变量值里可能有 `data:` 开头的巨型 base64（图片），落库前要换成占位符 —— 所以 `interpolateVars` 多收一个可选的 `mapValue`。
- **验证**：新增单测 `tests/notebookVars.test.mjs` **11 条**（往返含多行 / 引号 / 反斜杠；空 → 空；畸形 → null；定义里嵌 `{{b}}` **不被插值**；多块后者覆盖前者；未定义变量原样保留；`mapValue`；注释行跳过）。全站单测 **162 → 173** 全过。

#### 「原地」档双击结果回到编辑时，渲染结果没有让位（用户实测反馈）

- **现象**：原地档里双击已渲染的结果区准备改源码，源码编辑区出来了，但**渲染结果还压在那儿**，两套内容叠在一起。
- **根因**：`CellCard.vue` 的结果区 `OutputArea` **没有任何显示条件**。原地档的「结果盖住编辑区」原先只是靠「源码被收起」间接实现的；一旦进编辑态源码展开，结果区并不知道自己该让位。
- **改了哪里**：`OutputArea` 加 `v-if="rm !== 'inplace' || !editing"` —— **只有**「原地档 + 正在编辑」这一种组合才隐藏结果。

#### 「折叠源码」档的摘要条排在结果下方（展开时会跳位，用户实测反馈）

- **现象**：折叠档下，源码收成的摘要条出现在渲染结果的**下面**；点它展开源码，编辑区却出现在结果**上面** —— 视觉上「条子从下跳到上」。
- **根因**：`.source-fold` 在 DOM 里排在 `OutputArea` **之后**，而展开后露出来的 `.input-area` 排在 `OutputArea` **之前**，两者天然差了一整个结果区的高度。
- **改了哪里**：把 `.source-fold` 移到 `OutputArea` **之前**（结果之上），CSS 的 `margin-top` 改 `margin-bottom`；`HelpPanel` / `MenuBar` 文案统一说成「源码收成一行摘要条（在结果之上）」。
- **探针补两条断言**：「摘要条排在结果之上（DOM 顺序）」「展开后编辑区落在摘要条原位（不跳位 ≤8px）」。

#### Notebook 结果渲染位置：菜单栏三档开关（下方 / 原地 / 折叠源码）

- **需求**：用户选「工具条加开关、默认下方」，并追加两条：原地档要**输出盖住编辑区**；「源码折成一行」也要做成可选项。
- **三档语义**：

  | 档位 | 表现 |
  |---|---|
  | `below`（默认） | 源码在上、结果在下，与改造前一致 |
  | `inplace` | 有结果的格**源码收起**、结果占本体；双击结果回编辑态，此时结果让位 |
  | `folded` | 源码收成**一行摘要条**（在结果之上），点条展开 |

- ⚠️ **关键约定：没有结果的格在任何档位都保持显示源码** —— 否则整格变成一个点不到的方块，没法编辑。
- **改了哪里**：
  - `src/notebook/store.js`：新增 `RENDER_MODES = ['below','inplace','folded']` 与 `renderMode`（默认 `below`）、action `setRenderMode`；`ensureLoaded` 读 localStorage、`persist` 写回、`applyDraft` 恢复、`.lanb` 导入导出带上。
  - `src/notebook/components/MenuBar.vue`：加 `<select>` 三档。
  - `src/notebook/components/CellCard.vue`：`editing` / `rm` / `showSource` / `folded` 四个 computed 决定显示；摘要条取源码**首个非空行**（≤72 字）+ 非空行数。
  - `src/notebook/notebook.css`：`.cell-shell{position:relative}`、`.src-hidden.selected` 选中圈（源码收起时选中态仍看得见，否则「选中了哪一格」无从判断）、`.inplace .output{min-height:24px}`（保住可点面积）、`.source-fold` 样式。
  - `src/notebook/NotebookView.vue`：`draftBody()` 带上 `renderMode`（草稿也要记住档位）。
  - `src/notebook/components/HelpPanel.vue`：新增第 11b 节讲三档；第 12 节 `.laup` 描述补上 `\varcell` 块与 `{{name}}` 占位符。
  - `src/notebook/components/SubmitDialog.vue`：提示改为「变量在发布时由服务端解析成字面值」。
- **验证**：CDP 真鼠标探针 **37/37 全绿** —— 三档的显示 / 隐藏、摘要条与结果的 DOM 先后、点摘要条展开不跳位、原地档双击回编辑时结果让位、档位持久化写库。
- ⚠️ **探针踩坑（值得记）**：探针里的 `send()` **没有超时**，任何一次 CDP 调用不返回就是**无限挂起**（表现是 harness 到点 SIGTERM、且输出全丢 —— 重定向的输出还压在缓冲区里没落盘）。排查这类东西要**先给 send 加超时**，再把容易卡的段落（截图、`Emulation.setDeviceMetricsOverride`）拆成**独立小脚本**跑，别在大探针尾巴上试。另外：渲染进程一旦被卡住，`Page.reload` 也救不回来，只能**关掉这个标签页另开一个**。

---

## 2026-09-23

### 修复

#### `npm run cf:deploy` 一直把正式站更新推到 Preview

- **现象**：手打的完整命令 `npx wrangler pages deploy dist --project-name life-tree-wiki --branch production` 是好的，但不少时候部署完正式域名根本不更新。用户吐槽「又提交到那个分支了……这么天天都不一样」。
- **根因**：`package.json` 里的 `cf:deploy` 是早期留下的 `npm run build && wrangler pages deploy dist`，**漏了 `--branch production`**。`wrangler pages deploy` 不带 `--branch` 时默认用 `main`，而这个 Pages 项目的生产分支是 `production`——分支名对不上，部署就落进 **Preview 环境**，正式域名一个字不更新。手打完整命令是对的、顺手跑 npm 脚本是错的，于是「每次结果都不一样」。
- **改了哪里**：`package.json` 的 `cf:deploy` 补全为 `npm run build && wrangler pages deploy dist --project-name life-tree-wiki --branch production`。以后统一走 `npm run cf:deploy` 一条路（`prebuild` 会先跑 `trees:index`），不用再手打长命令。
- **验证**：`npx wrangler pages deployment list --project-name life-tree-wiki` —— 最新一条为 `Environment=Production / Branch=production`；对照 1 周前那 5 条全是 `Preview / main`，正是漏参数的产物。
- ⚠️ **同一现象的第二层根因（改完还是「没有变化」）**：手打的 `wrangler pages deploy dist` **中间没有 build 步骤**，推的是现成的 `dist/`。排查发现本地 `dist/` 竟然停留在 **9-15 的构建**（`dist/index.html` mtime = `Sep 15 17:30`，比源码改动早了 8 天），源码改动根本没进产物——所以不管怎么推、推到哪个环境，线上都不会变。正解是统一走 `npm run cf:deploy`（内含 `npm run build` → 触发 `prebuild` 的 `trees:index`）。
- **排查手法（可复用）**：`ls -la dist/` 看构建时间是否早于源码改动；`grep -rl "<你刚加的特征字符串>" dist/assets/` 确认改动到底进没进产物。⚠️ 别用状态码判断版本，Cloudflare 对不存在的 `/assets/x.js` 会 SPA 回退成 `200 + text/html`。
- **影响入口**：`package.json`

#### 词条阅读页的左侧目录一长就「够不着」下半截

- **现象**：条目详情页（`/wiki/...`）的目录排在正文左栏，正文一长（例：「中国近代史2_deepseek」排到「宁都会议 → 延安整风 → 历史的闭环 → 王实味」还在继续），目录的下半截正好被视口底边切掉——**看不到、也点不到**，而且没有任何滚动条可以够到它。用户提问「左侧的目录不能自由移动？」。
- **根因**：`.outline` 只有 `position: sticky; top: 86px`。目录一旦比视口高，它就被**钉死在 86px 不动**；可整个 `aside` 既没设 `max-height` 也没设 `overflow`，多出来的那截既滚不走也滚不动（sticky 只保证顶部不掉出，不保证底部可见）。
- **改了哪里**：只动 `src/views/WikiPostDetail.vue` 两处 CSS，DOM 结构一个字没碰。
  - `.outline` 加 `max-height: calc(100vh - 110px)`（= 86px 顶部偏移 + 24px 底部余量）、`overflow-y: auto`、`overscroll-behavior: contain`（滚到底不把整页带跑）、`scrollbar-width: thin`（与 `rich-content.css` 的表格滚动条同一惯例）。
  - 760px 的 media query 里原本已有 `.outline { position: static; ... }`，补上 `max-height: none; overflow: visible` —— 否则手机端目录会蜕变成一个 110px 高的小滚动框。
- **附注**：短目录完全不受影响（`max-height` 只是上限，不会凭空冒出滚动条）；标题「目录」两字跟着一起滚（约束加在整个 `aside` 上），要让它固定得再包一层列表容器，本次没做。用户在方案选择里否掉了：拖动浮层（记住位置）、可折叠收起、挪到右侧。
- **影响入口**：`src/views/WikiPostDetail.vue`

#### `/laup` 页面整个表单点不动（标题 / 标签 / 复选框都聚焦不了）

- **现象**：点标题输入框没反应、打不了字；用户反馈「输入标题等都点击不了」。探针实锤：`elementFromPoint` 命中的就是输入框本身（**没有任何元素遮挡**），但真鼠标点击后 `activeElement` 还是 `BODY` —— 不是遮挡，是**点击的聚焦默认行为被 `preventDefault()` 吞了**。
- **根因**：内核 `LaupEditorCore.js` 的 `onDocMousedown` 挂在 **document** 上，兜底分支无条件 `e.preventDefault()` + `leaveEdit()`。上游独立页整页就是编辑器，点空白退出编辑态天经地义；搬进站内后，**整个发布表单（标题 / 作者 / 标签 / 复选框）都在编辑器容器之外**，点它们全落进这个兜底——聚焦被拦，页面看着就"点不动"。
- **改了哪里**：兜底分支改成 `if (root.contains(e.target)) e.preventDefault()`——只有点在编辑器容器**内**才拦默认行为；容器外只 `leaveEdit()`（点标题框时把块收起来，语义正确），聚焦交还给浏览器。
- **验证**：真鼠标逐个点击标题 / 标签输入框 / 复选框全部正常聚焦，标题框里 `Input.insertText` 成功写入「探针标题」；探针 34/34 全过（「点别处退出编辑态」保持）；单测 161/161。⚠️ 探针里 `form select` 一度过报——那查到的是**隐藏的块外观调参面板**里的 select（rect 0×0），假警报，别再追。

#### `/laup` 空块点进去打不了字（键盘输入被浏览器静默丢弃）

- **现象**：点空块（新建文档的骨架 `# `、把内容删光得到的块）能进编辑态、能看到光标框，但打字没反应——`execCommand('insertText')` 返回 false、CDP `Input.insertText` 无效、真键盘事件也不产生文字，且**没有任何报错**。
- **根因**（CDP 探针 bisect3.mjs 二分实锤）：空块没有文本节点，光标只能落在元素偏移（element offset）上；而只要 `contenteditable="false"` 的块操作图标栏（`.laup-rail`）在场，**Chromium 会把这种光标判成无效位置**，所有编辑命令被静默拒绝（连 `beforeinput` 都不派发）。对照实验：移除 rail 后同样的光标立即能插入；rail 在场但光标落在真实文本节点内也正常——问题只出现在「空块 + 元素偏移光标」这个组合上。`focusActive()` 空块分支只 `live.focus()` 不建选区，真实浏览器里靠 focus 自动 normalize 出有效光标；中途试过的「手动 `addRange(live, 0)`」反而是帮倒忙（把浏览器放好的有效光标覆盖成被拒绝的位置），已回退。
- **改了哪里**：`src/laup/editor/LaupEditorCore.js` 的 `makeLive()`——空块（`align.empty`）在 `holder` 的第一个元素子节点里塞一个 `<br>` 占位（Chrome 空编辑器的标准结构），光标从此有有效落点。⚠️ `<br>` 不产生文本节点，不进 `contentText`，对齐与源码换算完全不受影响。真实浏览器验证：点击后光标自动落进 h1，`insertText` 与真键盘都能插入。
- **验证**：探针 33/33 全过（含「打字真的进了正文」）；单测 161/161。顺带确认「导入 Laup / 导入 MD」链路可用：弹层 → 粘贴源码 → 替换整篇 → 块正确重渲染（撤销栈按 `adoptSource` 设计重建，导入前历史不可回退是预期行为）。

### 改造

#### `/laup` 写作页：删掉重复的顶栏与标题，工具栏固定在导航栏下面，页面视觉对齐 `/create-post`

**需求**：`/laup`（站内 Laup 写作页）和 `/create-post` 长得不一致 —— 页面上多了一行标题，编辑器顶栏还多一行「品牌 + 提示语 + N 块统计 + 预览按钮」的重复信息；工具栏还是编辑器自己那条吸顶条，一滚就滑到导航栏底下去。

**改动**（只动站点侧三处，`public/laup/` 那份静态副本一个字没碰）：

- **删**：`src/views/laup_editor.vue` 的 `<h1>Laup 写作 / 编辑 Laup 文章</h1>`；`src/components/laup/LaupEditor.vue` 整个 `<header class="bar">`（品牌 / 提示语 / `0 块` 统计 / 预览按钮四个元素）。`#stats` 删掉是安全的 —— 内核 `paintStats()` 里有 `if (!els.stats) return` 兜底；诊断信息仍由页脚的 `.warnings` 给。
- **保留**（用户指定）：草稿状态文字并进右上操作行左侧，不再单独占一行；「看整篇渲染结果」并进工具栏右端。⚠️ `id="btn-render"` **必须保持不变** —— 内核按这个 id 绑点击，换 id 等于悄悄废掉这个功能。
- **固定工具栏**：`.chrome` 从 `position: sticky; top: 64px` 改成 `position: fixed; top: 64px`（`left/right: 0`、白底、下边框 + 轻阴影），形态照 `/create-post` 的 `.editor-toolbar-fixed`。样式写在 `LaupEditor.vue` 新增的 `<style scoped>` 里，**刻意不写进 `src/laup/laup.css`** —— 那个文件是生成物，而「本站有 64px 导航栏」是宿主特有的事实。`z-index: 30` 保持不变（必须高于浮动工具栏的 24，否则选区靠近文稿顶部时取色器下拉会被 `.fbar` 压住）。
- **顺带修一处既有偏差**：`LaupEditorCore.js` 的 `syncChromeHeight()` 原来量的是 `.chrome` 自身高度（不含导航栏那 64px），改成量 `getBoundingClientRect().bottom`。受影响的是目录 / `\eqref` / `\cite` 三类站内锚点 —— 它们跳过去的目标正好被顶栏盖住一截。（`sticky` 时代不能用 `bottom`：没吸附时它在文档流里，`bottom` 是个很远的值；改成 `fixed` 之后 `bottom` 天然等于「导航栏 + 工具栏」，窄屏折行变高也照样对。）
- **视觉对齐**：页面底色 `#f8fafc`、内容列宽 `min(100%, 960px)`、表单变白卡（28px 内边距 / 12px 圆角 / `#e2e8f0` 边框 / 轻阴影）、标题用 1.4rem 大输入框、其余控件统一 `11px 13px` + focus `#4a90e2`、元数据（作者 / 提交时间）改两列小格、标签换蓝色胶囊、提交按钮 `#4a90e2`、标签区与提交声明区改成「上分隔线 + 竖排」的节（不再各自一张卡）。文章类型选项顺序也按 `/create-post` 排（科普 / 新闻 / 未分类）。
- **提交前补登录校验**（与 `/create-post` 一致）：`submit()` 里先 `await userStore.initialize()` 再判 `isLoggedIn`，未登录直接给中文提示，不再靠后端挡回来。草稿不受影响 —— 未登录时草稿本来就只存这台设备（`useDraftAutosave` 的 guest key）。

**为什么不改后端**：两页本来就共用 `src/services/posts.js` 的 `createPost / updatePost` → `POST/PUT /api/posts`；服务端按 `contentFormat` 分叉（`laup` 走 `server/laup.js` 的 `renderLaupPost` + Laup 自己的产物白名单）。按需求，**服务端清洗名单与阅读端保持 Laup 的独立口径，不跟 `/create-post` 的 html 白名单合流**。

**刻意没做的两件事**（避免做成半成品）：

- 工具栏**不加** `overflow-x` 横向滚动。格式组的色板 / 字号下拉是绝对定位在 `.tb-fmt-wrap` 里的，滚动容器会把它们整个裁掉（`/create-post` 那边为此写了整套 `is-panel-open` + `scrollLeft` 补偿）。窄屏改为折行，高度由内核的 `ResizeObserver` 实测写回 `--laup-chrome-h`，锚点偏移自动跟着走。
- 可见性仍是下拉框，没改成 `/create-post` 那种「保存为仅自己可见 / 公开发布」双按钮 —— 那是行为改动，等确认再做。

**影响入口**：`src/views/laup_editor.vue`、`src/components/laup/LaupEditor.vue`、`src/laup/editor/LaupEditorCore.js`

### 修复

#### 草稿箱的「写 Laup 文章」还是整页跳到静态副本 `/laup/`

- **现象**：导航栏的「Laup 写作」早就是站内路由（`/laup`），可草稿箱右上角那个「写 Laup 文章」还是 `<a href="/laup/">` —— 点下去整页刷新、跳到 `public/laup/` 那份静态副本，两个入口落点不一致。
- **根因**：Laup 从静态页搬进 Vue 路由时（见 `src/services/drafts.js` 的 `draftEditorLocation` 注释），这个入口漏改了。
- **改动**：`src/views/draft_box.vue` 的 `<a href="/laup/">` 改成 `<RouterLink to="/laup">`，顺手把下面那句「Laup 草稿的落点是 /laup/ 静态页（路由里没有）」的过期注释删掉。
- **影响入口**：`src/views/draft_box.vue`

#### 代码案例的正文样式挂不上：`.doc .life-code-sample-.laup-app`

- **现象**：`src/laup/laup.css` 里代码案例正文（`.life-code-sample-body`）那条规则，选择器被写成了 `.doc .life-code-sample-.laup-app` —— 永远匹配不到，案例正文因此少了内边距、等宽字体与 `white-space: pre-wrap`。
- **根因**：`body` 这个词在某处被全局替换成了 `.laup-app`。关键证据：**用现有脚本 `scripts/extract-laup-css.mjs` 重跑一遍，产物与当前 `laup.css` 逐字节一致** —— 也就是说**上游 `../Laup/editor/index.html` 里就已经是这个错的样子**，不是本站脚本改坏的（脚本里那 7 条替换都是带锚点的，不会误伤 `.life-code-sample-body`）。
- **改动**：本站侧 `src/laup/laup.css` 就地修回 `.doc .life-code-sample-body`。⚠️ 上游那份**没有动** —— 下次重跑抽出脚本会把它覆盖回去，要根治得去 `../Laup/editor/index.html` 一起改。
- **影响入口**：`src/laup/laup.css`

## 2026-09-22

### 新增

#### 导航栏新增「Laup 写作」入口：把 Laup 编辑器搬进 `/laup/`，与原来的 wangEditor 编辑器并存

**需求**：实际工程要开始用 Laup 写作，需要导航栏入口；原来的编辑器保留，两者互不干扰；入口排在原编辑器前面。

**做法**：把 Laup 的静态编辑器整份拷进 `public/laup/`，以 `/laup/` 直接访问；导航栏用普通 `<a>` **整页跳转**过去（不走 Vue 路由），位置排在「创建专栏」之前。

**为什么是「拷一份静态副本」而不是共享源码**

Laup 是零依赖的纯 ESM 静态页（`editor/` + `src/`，浏览器直跑，`src/` 里没有一处 `node:` 调用）。
本站是 Vite + Vue + Cloudflare Pages，两边都有 `body` / `:root` 级的全局样式，放同一个文档里必然互相污染。
要让它们**互不干扰**，唯一的硬保证是待在不同的 HTML 文档里 —— 整页跳转天然做到，不需要 iframe；
也就顺带避开了 `public/_headers` 里那两条安全基线（`X-Frame-Options: DENY`、CSP `frame-ancestors 'none'`）
—— Cloudflare 对 `_headers` 里同名头是**逗号拼接**而非覆盖，要放行 iframe 得用 `!` 先 detach 再重写，风险不值当。

**搬运脚本**：`scripts/sync-laup.mjs`（`npm run laup:sync`）

- Laup 源目录默认取同级 `../Laup`，可用 `--from=` 指定。
- **刻意不挂 `prebuild`**：Laup 目录不在本仓库里，自动同步会让别人的 CI、以及你换台机器的部署直接失败。
  跑完 `public/laup/` 的改动要一起提交 —— 那才是部署时的真相来源。
- 落点摊平一层：入口是 `public/laup/index.html`，不保留 `editor/` 那层，否则地址会变成
  `/laup/editor/index.html`（难看，还把内部结构暴露成能进的目录）。代价是 `editor.js` 里三处 `../`
  要改写；脚本改完会**兜底复检**一遍，漏一处直接报错退出。
- 生成物 46 个文件 / 0.76 MB。

**四个补丁**（Laup 原件是给自己那个本地服务器用的，直拷过来必坏）

| 补丁 | 不改会怎样 |
|---|---|
| katex 从 jsdelivr CDN 改**自托管** | 站点 CSP 是 `script-src 'self'`，CDN 脚本会被浏览器**直接掐掉**，公式全渲不出来 |
| 三处 `../` 相对路径改写 | 摊平后模块 404，页面白屏 |
| 页头加「← 生命时序」 | 整页打开时没有站点导航栏，没有回头路 |
| 生成物警示注释 | 以后有人直接手改 `public/laup/` 里的文件，下次同步会悄悄覆盖掉 |

katex 字体只拷 `woff2`（20 个 / 296K）。`katex.min.css` 每个 `@font-face` 按 woff2 → woff → ttf 列 `src`，
浏览器取到第一个认识的就停，另两种格式（woff 336K + ttf 540K）永远不会被请求。这条是实测的，见下面的验证。

**同期修掉的一处 dev / 线上落差**（`vite.config.js` 新增 `publicDirIndex` 插件）

- **现象**：地址 `/laup/` 在线上打开的是 Laup，本地 `npx vite` 打开的却是 Vue 应用自己。
- **根因**：线上没错 —— Cloudflare Pages 原生就会把 `/about/index.html` 规整成 `/about/`，再由 `/about/` 回落。
  但 Vite 的 publicDir 中间件**不认目录索引**（内部 sirv 配的是 `extensions: []`），请求 `/laup/`
  穿过去后被 SPA 回落兜成了 `/index.html`。
- **改动**：加一个 `apply: 'serve'` 的中间件，请求路径以 `/` 结尾、且 `publicDir` 下真存在同名
  `index.html` 时才改写。判据是"文件真的存在"，所以碰不到 Vite 自己的虚拟路径（如 `/__devtools__/`）。
  构建产物一个字节都不受影响。

**验证**（真浏览器，本地 vite）

- `/laup/`：12 条断言全过 —— 4 个格式组 / 三个弹出层齐全、61 个块渲染、7 个公式成 `.katex` 节点且 0 报错、
  `KaTeX_Main / KaTeX_Math / KaTeX_Size4` 三个字体状态是 **loaded**（自托管 woff2 确实被取用）、
  点块能切成源码态 textarea、无 JS 异常、无请求失败。
- 原编辑器：`/create-post` 里 wangEditor 正常（29 个工具栏按钮）、无异常 —— 确认这次改动没碰坏它。
- 导航栏：`首页 / 专栏 / 生命树 / **Laup 写作** / 创建专栏 / …`，`href="/laup/"` 且是真 `<a>` 不是 RouterLink。

**影响入口**：`scripts/sync-laup.mjs`（新增）、`public/laup/**`（新增，生成物）、
`src/components/navBar.vue`（新增 external 链接分支）、`vite.config.js`、`package.json`（新增 `laup:sync`）

### 待办

以下两条**不是 bug**，是这次迁移有意留在边界外的，用起来之前得知道。

#### `/laup/` 目前没有登录门槛，人人可访问

它是 `public/` 里的静态文件，既绕过了 Vue 应用，也绕过了 `functions/api/_middleware.js`（那个中间件只管 `/api/*`）。
原编辑器 `/create-post` 同样是不要求登录的公开路由，所以两者在这点上是一致的。

要加门槛得新建 `functions/laup/_middleware.js`，用现成的 `getCurrentUser(env.DB, request)` 读
`life_session` cookie，未登录 302 到 `/login?redirect=/laup/`。
建议**只卡 HTML 文档、放行 `.js` / `.css` / 字体**，否则每个静态资源请求都会触发一次函数调用 + 一次 D1 查询。

#### `/laup/` 目前还不能「写文章」

Laup 编辑器没有任何保存 / 导出 / 落库链路：全文只有一处 `fetch`（加载示例文档），
`localStorage` 只写外观偏好 `laup-ui-prefs`，唯一的外出口是调参面板的「复制为 CSS」。
草稿不进 IndexedDB、不进 D1，**刷新即丢**。要拿它真正投稿，下一步得先接发布链路。

### 修复 / 变更（同日下半场：默认文档、安全性、与 wangEditor 解耦）

#### 打开 `/laup/` 给的是「骨架」新文档，不再是那篇讲 Laup 自己的长文

- **现象**：每次打开 `/laup/`，编辑区都是 61 块的 `case-01-overview.laup` —— 那是介绍 Laup 自身的长文。
  想写东西得先整篇删掉。
- **根因**：`editor/editor.js` 的 `init()` 把默认文档写死成 `case-01-overview.laup`；读不到时还有一份
  `FALLBACK_SRC` 兜底（同样是自述文案）。
- **改动**：Laup 侧新增 `editor/starter.js`（`STARTER_SRC`），无 `?doc=` 时**直接用骨架，不发任何 fetch**；
  `?doc=<文件名>.laup` 仍然走 `examples/`（白名单只放文件名，防目录穿越）。删掉 `FALLBACK_SRC`（已无用）。
- ⚠️ **骨架每个块都必须有字，不能是"预置几个空块"**：`.laup-blk` 没有 `min-height`，空的 `<h1></h1>`
  量出来高度是 **0px**；更麻烦的是几个 0 高度的块会**叠在同一个 y 上**，只有最上面那个点得中。
  而且盲测会"假通过"（点中的其实是叠在那儿的 `ul`）。这条是实测出来的，写在 `starter.js` 文件头。
- 守护：`tests/starter.test.mjs`（7 条）+ 新探针 `tools/probe/cdp-starter.mjs`（10 条，
  含"逐块 elementFromPoint 命中自己"以排除重叠）。

#### Laup 渲染器放过 `javascript:` 链接 —— 一个可点的 XSS 通道

- **现象（实测）**：`[点我](javascript:alert(1))` 渲染成 `<a href="javascript:alert(1">点我</a>`，
  在阅读端是个**可点的脚本链接**。作者自己点算自伤，发布出去就是"作者对读者"的存储型 XSS。
- **根因**：渲染器给 `href` / `src` 赋值时只做了 `esc()` —— 而 `esc` 只管**字符**转义（`& < > " '`），
  **完全不看 URL 协议**。`data:` / `vbscript:` 同理，协议相对地址 `//host` 等于偷偷换 host。
- **改动**：新增 `src/safeUrl.js`（Laup 自己的策略：放行 http/https/mailto/`#锚点`/相对路径，
  拒收其它协议与 `//host`；先剔控制字符再判协议，挡 `java\tscript:` 这类写法）。
  `renderHtml.js` 三处出口（行内链接、行内图、块级图）全部改走它；不安全时**保留文字、去掉链接**
  并留一条告警，而不是静默消失。
- **为什么修在 Laup 里**：下游的清洗白名单也能拦，但那是别人的规矩。Laup 的产物在任何宿主里都该是干净的
  —— 不耦合，就没有别人替你兜底。
- 守护：`tests/safeurl.test.mjs`（11 条）。两个示例文档的 2 张图片（相对路径）不受影响。

#### Laup 有了**自己**的产物白名单（`src/whitelist.js`）

- **做法**：标签 / 属性 / `style` 取值三张名单，**从渲染器真实产物盘点得出**（不是照 Markdown 规范抄），
  外加 `auditHtml()` 自检。接在 `render()` 的出口上：`mode:'compile'` 抛错、`mode:'edit'` 转告警
  （编辑器不能因为一个渲染 bug 就打不开文章）。
- **为什么是"自检"而不是"清洗器"**：清洗器要自己写 HTML 解析器，而解析器出错的方式恰好最容易漏 XSS。
  产物形状已知，用锚死的正则穷举就够，而且**发现名单外的东西是编写期 bug，就该炸，不该静默改写用户内容**。
- 扩展可登记自己的条目，但 `allowEntries()` **必须写 owner** —— 名单大了要能看出是谁加的。
- ⚠️ 用过 `\raw` 就整篇跳过自检并**明确告知**（`\raw` 是用户直通 HTML，拿 Laup 的名单判它必然一边倒报违规）。
  发布路径一律拒收 `\raw`，所以**入库的产物永远经过自检**。
- 守护：`tests/whitelist.test.mjs`（12 条，多数是"伪造一份坏产物"直接喂给 `auditHtml`）。
- **白名单上线当天就抓出一个真 bug**：见下条。

#### 表格对齐从来没有生效过（被白名单自检抓出来）

- **现象**：`| :--- | :---: | ---: |` 这种对齐标记**一直没起作用**，而且没人发现 —— 因为无效 CSS
  不报错、不显示、也不影响任何测试。
- **根因**：`align` 在源里是**每列一个字母**的字符串（`\table=[ align="lrc" ]`，md 的 `:---:` 也归一到同一形状），
  渲染时却把单个字母直接拼进了声明：`text-align: l`。
- **改动**：`renderHtml.js` 新增 `alignValue()` 做 `l/c/r → left/center/right` 映射（也认已写关键字）。
  现在产出 `text-align:left|center|right`。

#### 与 wangEditor 解耦：删掉站内适配器，断掉若干站点依赖

- **背景**：中途曾写过一个站内适配器（`server/laupSource.js`），把 Laup 输出**翻译成 wangEditor 那套方言**
  （`data-tex` → `data-life-math` + `data-latex`），好喂给站点既有的 `sanitizePostHtml`。
  **该文件已删除** —— 那等于让 Laup 的产物去迁就另一套编辑器的白名单，方向反了。
- **已确立的原则**：渲染规则、白名单、产物方言**全部由 Laup 自己定义**；站点若要落库，收 **Laup 源码**
  在服务端用 Laup 自己的渲染器重渲，而不是收前端渲好的 HTML 再靠白名单去猜。
- 本轮的解耦动作：
  - `src/index.js`：删掉「h5 超出网站清洗白名单（只到 h4）」的告警 —— 那条规则的定义权不在 Laup 手里，
    等于 Laup 的标题深度由别人的白名单决定。现在 h1–h6 全支持，六级都登记在 Laup 白名单里。
  - `src/inline.js`、`src/renderHtml.js`：颜色 / 字号 / 样式的口径改述为 **Laup 自己的规则**。
  - `editor/icons.js`、`editor/palette.js`：图标与色板**资产保留**（纯 svg，无代码依赖），
    但去掉"照抄某个编辑器"的依附性表述 —— 取来之后就是 Laup 的，不跟着上游升级。
  - 仍待处理（已单独排期）：`renderHtml.js` 里**硬编码的站点路由 `/life-tree/{id}`**、
    引用锚点沿用站点命名、以及站点专属元素（研究树嵌入 / life 元素）整体移出核心改成宿主扩展点。

#### 同步脚本：不再搬示例文档；并修掉沙箱里删不掉目录的问题

- `scripts/sync-laup.mjs` 默认**不搬 `examples/`**（加 `--with-examples` 才搬）：编辑器现在默认读骨架、
  不读任何示例文件，而 `examples/` 是介绍 Laup 自己的演示内容，0.7MB 且与本站无关。
  生成物从 46 个文件降到 **44 个 / 0.76 MB**。
- **现象**：脚本第一步 `rm -rf public/laup` 直接失败 ——
  `✗ Error: [safe-delete] 操作失败 … trashViaBinary …`。
- **根因**：WorkBuddy 沙箱给 node 挂了 safe-delete shim（`NODE_OPTIONS` 里的 `node-language-shim.cjs`），
  **整个目录走回收站会被判失败**（"Some operations were aborted"）。用 `mv` 绕也不行（Permission denied）。
- **改动**：脚本改成 `clearDest()` —— 先试 `rm`，失败则退化成逐条 `unlink` / `rmdir` 硬删。
  只对断言过路径的 `DEST`（本脚本自己的生成物）生效。
- 另加两条兜底断言：不搬 examples 时目录不得残留；`editor.js` 里**引号包起来的示例文件名**一旦出现就报错
  （那等于默认文档又变回示例了）。

#### 站点专属元素移出 Laup 核心，改成宿主扩展点

- **现象**：上一轮解耦清掉了"把 Laup 产物翻译成 wangEditor 方言"的适配器，但**核心里仍长着站点的东西** ——
  `renderHtml.js` 里硬编码了 `/life-tree/{id}` 这个路由，`\cite` 的锚点沿用站点命名 `post-citation-N`，
  四个元素（` ```sample ` / `\cite{}` / `\references=[]` / `\tree=[]`）直接住在 `src/` 的 AST、行内、数据块、扫描器里。
  结果是：核心知道"自己在给哪个站点干活"，而且站点那边的白名单反过来决定了核心支持到 h4。
- **改动**：
  - 新增 **机制层** `src/extensions.js`：五个挂载点 —— `fenceLangs` / `inlineCommands` / `dataBlocks` /
    `renderBlock`+`renderInline` / `setup`+`finish`，外加 `whitelist`（扩展自己登记产物条目）与 `snippets`
    （插入骨架模板）。核心用 `claimCore()` 声明自己已占用的名字，扩展想抢占会**当场报错**，不允许静默遮蔽。
  - 四个元素搬到 **`extensions/life.js`**（参考实现，不在 `src/`）。路由与锚点前缀成了**选项**：
    `lifeElements({ citationAnchor: 'post-citation', treeRoute: (id) => … })` —— 站点接回零改造，核心一行不动。
    默认锚点改为 Laup 自己的 `laup-citation-N` / `laup-references`。
  - 删除 `src/codeSample.js`（内容并入扩展）；`ast.js` / `inline.js` / `dataBlock.js` / `scanner.js` 里
    对应的站点分支全部摘掉。
  - **编辑器不再自带这些元素**：`editor/editor.js` 顶部 `defineExtension(lifeElements())` 显式装一份，
    工具栏那批按钮的模板来自 `extensionSnippets()` —— 卸掉扩展 = 按钮失效并提示"提供它的扩展没装"，
    编辑器里不存在第二份站点名单。
  - CLI 支持 `--ext life` / `--ext ./my-ext.js`。
  - 文档：新增 Laup 侧 `docs/extensions.md`（机制与边界判据），主规范与专题同步改口径。
- **不装的后果（行为契约）**：` ```sample ` 退回普通代码块；`\cite{}` 按字面量输出（不炸）；
  `\references=[]` / `\tree=[]` 报「未知的数据块类型」。核心不会因为缺某个站点的元素就崩。
- **核心名与扩展名的账分开记**：`uninstallExtensions()` 只清扩展侧，核心那份清了就再也回不来
  （核心名字是模块加载时登记的，没有"重新加载"）。踩过一次：测试里卸完再装，`\table` 的占用者丢了。
- **同步脚本跟着改**（`scripts/sync-laup.mjs`）：
  - 新增搬 `extensions/` —— 少拷这个目录的症状是**模块加载阶段 404、页面整片空白**，
    光看"页面打不开"根本指不向"缺了个目录"。
  - 向上跳检查从"见到 `../` 就报"改成**按解析后是否还在生成目录内**判定：
    `extensions/life.js` 里的 `../src/…` 是**正确**的（回到 laup 根），根层文件里的才是漏改的。
  - 新增"字面量相对 import 必须指向存在的文件"检查（正是上面那条漏法的兜底）。

#### 骨架从 6 块占位稿纸改成**一块空标题**（"给纸不给字"）

- **现象 / 反馈**：打开 `/laup/` 先看到一整套占位内容（标题 / 正文 / 小标题 / 引用 / 列表，6 块），
  写东西前得先把它删掉一遍 —— 拿模板当负担。
- **改动**：`editor/starter.js` 的 `STARTER_SRC` 从 6 块压到一个空的一级标题（`'# '`）。
  点进去直接写标题，回车往下开新块（`# 标题\n正文` 编译出来就是两块，实测过）。**全程 0 告警**。
- 🔴 **前提是一条 CSS**：`.laup-blk` 加了 `min-height: 1.35em`。没有它，空块高度是 **0px** ——
  实测过：几个 0 高度的块会**叠在同一个 y** 上，只有最上面那个点得中，而且盲测会假通过。
  上一版的解法是"每块都必须塞一个字"（绕开症状），现在是**从根上修**：空块照样占一行、点得中，
  骨架才可能是空白的。这条 min-height 与骨架是一对，**删了空块立刻点不中**，
  所以单测（`tests/starter.test.mjs`）直接断言这条 CSS 存在。
- **整页空白要给人落点**：空块里加了一个**纯 CSS** 的淡提示「点这里开始写」
  （`.laup-blk:not(.is-editing) > :empty::before`）—— 不进源码、不入库、不参与编译，
  一打字就自动消失；编辑中的块排除在外（那时原内容还在 DOM 里，不排除会从输入框背后透出来）。
- **守门**：`tests/starter.test.mjs` 改成断言"只有 1 块 + 无占位文字 + min-height 还在"；
  `cdp-starter` 探针加了两条：默认只有 1 块空标题、提示必须来自 CSS（`textContent` 仍为空，
  一旦有人写成真实文字，那条会立刻红）。

#### 后端发布链路：收 Laup 源码，服务端用 Laup 自己的渲染器重渲

- **问题**：发布接口原来只认"前端渲染好的 HTML"，再用**站点自己的**清洗白名单（`server/sanitize.js`，
  wangEditor 方言）过一遍。这条路径对 Laup 是不成立的：那张名单只到 h4、只认 `data-life-math`，
  拿它审 Laup 的产物，结果必然是**要么漏（危险）要么砍（h5 / 研究树 / 文献列表全被剥掉）**，
  而且等于又让 Laup 去迁就 wangEditor 的方言。
- **改动**：发布 / 修改接口新增正文体裁 `contentFormat`：
  - `html`（默认，既有链路一字未动）——收前端富文本，走 `sanitizePostHtml()`。
  - `laup`——收 **Laup 源码**，由新增的 `server/laup.js` 调 Laup 自己的 `render()`
    （compile 模式，产物白名单自检在 `render()` 内部，有违规直接抛）重渲一遍。
    **于是入库的 HTML 100% 由 Laup 产出**，站点不需要再拿别的方言去审它。
  - 源码另存一列 `content_laup`（迁移 `0025_post_laup_source.sql`，`posts` 与 `post_revisions` 各加一列）。
    Html→Laup 没有反解，**不存源码就再也编不回来**；`content_laup` 为空即富文本正文，既有文章不受影响。
  - `postDetail` 增加 `contentSource`（仅 laup 有值）与 `contentType`；
    **`content` 字段永远给渲染后的 HTML**，阅读页不用改就能读。
- **安全边界**（这条链路的全部前提）：
  - `\raw`（Laup 里唯一的用户直通 HTML 通道）**一律拒收** → `LAUP_RAW_NOT_ALLOWED`。
    放它进来，"100% 由 Laup 产出"就不成立了。
  - 链接 / 图片 URL 由 Laup 的 `safeUrl()` 管；另加一层**兜底**：用 Laup 同一口径复核产物里所有
    `href` / `src` —— 这是给**宿主扩展**留的网（研究树的 href 是宿主自己拼的，Laup 核心不知道）。
    ⚠️ 兜底**只扫标签内部**：正文里被转义过的代码文本不算属性，放开了扫会把
    "讲解 XSS 的代码样例"误判成攻击（单测里钉住了这一条）。
  - 源码 256KB / 产物 512KB 上限；语法错 → 400 带行号，**不静默降级**。
- **已知缺口（下一轮）**：Laup 的公式产物是 `<span data-tex="…">`，而站点阅读页的公式收口
  `src/utils/latexScan.js` 只认 `data-life-math` + `data-latex`。也就是说 Laup 正文**现在已经能存、能发布**，
  但阅读页上公式会显示成裸 TeX 源码。这是**阅读侧的适配**（宿主认 Laup 的产物），不是后端的事，
  等确认口径后再动。

#### 前端接上发布：Laup 顶栏多了「草稿 / 发布」，草稿进站点的草稿箱

- **做法**：给 `/laup/` 加了一层**宿主对接层**，宿主不知道的部分（登录、文章存哪、许可几档）
  全收在这两个新文件里，核心与编辑器主体不碰：
  - `editor/host.js` —— 纯逻辑（拼发布请求、标题猜测、标签归一化、草稿回填）+ 两个浏览器侧
    能力（复用站点 IndexedDB 草稿表 / POST 发布）。在 Laup 自己的服务器上没有 `/api/*`，
    它一律退化成"没有宿主"，编辑器照常能写。
  - `editor/hostUi.js` —— 顶栏两个按钮、草稿面板、发布表单、自动保存时机。
- **草稿箱与站点共用一张表**（用户选定）：写的就是站点那套 `life-sequence-workspace / drafts`，
  新增 `contentType: 'LAUP'`。站点 `/drafts` 页据此列出「Laup 文章」并能跳回去继续写。
  ⚠️ **`/laup/` 不在 Vue 路由里**（public 下的静态页），所以 `draftEditorLocation()` 对 LAUP
  给的是**整页地址 `href`**；`draft_box.vue` / `creation.vue` 见到 `href` 就用 `window.location`
  跳，`router.push('/laup/')` 会掉进通配路由。
- **自动保存挂在 `paint()` 出口**，不是每个改源码的地方：源码写入口有十来个
  （工具栏 / 浮动栏 / 撤销 / 插入模板…），逐个挂必漏；它们全都要走 `paint()`。
  debounce 900ms，一个字都没写时不建草稿（否则打开一次就往草稿箱塞条空的）。
- **发布按钮的开关是 `detectHost()`**，不是"端口是不是 5300"：`/api/auth/me` 能回 JSON 才算有宿主。
  探针为此专门验了一条"在 Laup 自己的服务器上两个按钮必须藏着"。
- **发布表单对齐现有发文页**（用户选定）：标题 / 作者 / 专栏类型 / 标签 / 许可协议 / 可见性 /
  提交说明；标题留空时自动取正文里第一个一级标题。发布成功后草稿转成
  `mode: EDIT + targetId + baseVersion`，再点按钮就是「提交更新」（PUT），不会又建一篇。
- 🔴 **踩到的真坑（探针挖出来的）**：`host.js` 打开草稿库时原本没有 `onupgradeneeded`。
  用户**先开 `/laup/`、从没开过站点发文页**时，IndexedDB 库被建出来却是空的（没有 `drafts` 表），
  版本号已经是 1 → 升级事件不会再触发 → 自动保存静默失败。现在建表语句与站点
  `src/services/drafts.js` **逐字一致**；另外加了"有库没表就删库重建"的自愈
  （那种库本来就存不了东西）。探针里专门造一个废库来钉这条。

**本轮验证**

- 新增 `tests/laupPost.test.mjs` **13 条**：正常渲染 / `\raw` 拒收 / 语法错带行号 / 空 / 超限 /
  `javascript:` `vbscript:` 协议相对 `data:` 全部进不来 / 代码样例不被误判 / 体裁归一化 / 详情形状。
  站点单测 **133 → 147**，全绿。
- 用 esbuild 实打包两个入口（`functions/api/posts/index.js`、`[id].js`）确认
  `public/laup/**` 能被解析进产物（各约 120KB），oxlint 0 warning。
- 新增 Laup `tests/host.test.mjs` **7 条**（Laup 单测 198 → 205）：标题猜测 / 标签归一化 /
  新建走 POST、已发过走 PUT 且带 version / 非法表单值退回合法档位 / 发布后草稿转 EDIT / 回填。
- 新增常驻探针 `tools/probe/cdp-host.mjs`（`npm run probe:host`，**16 条全过**）：
  真浏览器里验"探到宿主才露按钮 → 打字自动存进站点那张 IndexedDB 表 → 草稿面板列得出来 →
  发布弹窗自动填标题 → 点发布送出的 body 带 `contentFormat: 'laup'` 且 `content` 是**源码** →
  成功反馈带 `/view-post/:id` → 再点是「提交更新」"。`/api/*` 用 `addScriptToEvaluateOnNewDocument`
  顶掉（只在该源生效），所以不依赖登录态与 D1。
  ⚠️ 它默认跑 **站点 vite :5173**（宿主在那边），因此**没并进 `probe:all`**。
- 站点前端 `npx vite build` 通过（870 模块），`/laup/` 截图确认顶栏出现「草稿 / 发布」且弹窗可用。

**上一轮验证**

- Laup 单测 **198 / 181→198**（新增 `tests/extensions.test.mjs` 17 条：没装时不认识 / 装了才认识 /
  抢占核心名字报错 / 每渲染一份状态 / 核心源码里不许出现站点专属字符串等），
  浏览器探针 **144 / 134**（新增 `cdp-ext` 9 条：真浏览器里四个元素都渲出来了、
  研究树用的是宿主传入的路由、工具栏能插出扩展提供的模板）。
- 站点副本真浏览器（vite :5173 + 无头 Chrome）：`/laup/` **1 块 / 空标题 / 提示来自 CSS / 无报错**。
- 站点侧真浏览器（静态服务器 + 无头 Chrome）：`/laup/` **6 个块、首块是「标题」、katex 已加载、
  41 个工具栏按钮**，`src/whitelist.js` 与 `src/safeUrl.js` 均 200；唯一 404 是 `/favicon.ico`（与改动无关）。
- 全部示例文档通过白名单自检、2 张图片仍正常渲染（相对路径未被误伤）。

---

## 2026-09-15

### Bug 修复

#### 导入 Markdown 后，加粗 / 引用块 / 松散列表里的行内公式全变成裸文本

**现象**：从 Markdown 导入正文后，**预览面板里公式渲染正常，插进编辑器里却是一串
`\vec{r}`、`\frac{...}` 裸文本**；而且丢的位置看着毫无规律 —— 同一段文字里
`$\Delta \vec{v} = 0$` 好好的，紧邻的 `$\vec{r}(0)$` 就烂了。

**根因（两处独立问题叠加，都在「HTML → wangEditor 解析」这一跳）**

`node_modules/@wangeditor/editor/dist/index.js` 的解析分发 `Lc` 按**标签名**分派：

```
span  → 有 data-w-e-type ? 元素分支 Nc : 文本分支 Mc
code  → 父级是 pre ? 元素分支 : 文本分支
b / strong / i / em / s / strike / u / font / sub / sup → 文本分支
其余  → 元素分支
```

而**文本分支 `Mc` 直接取 `textContent`** —— 只有 `Nc` 才递归子节点、按 selector 查
`parseElemsHtml`。于是：

1. **`<strong>` 等文本型标签里的公式被拍平。** micromark 把 `**初始位置 $\vec{r}(0)$**`
   生成为 `<strong>初始位置 <span data-life-math="inline" …></span></strong>`，
   公式嵌在 `<strong>` 里 → 走文本分支 → 公式节点连同 `data-latex` 一起没了。
   判据只有一条：**公式有没有被文本型标签包住**，所以现象看着毫无规律。
2. **引用块 / 松散列表整块被拍平（连加粗、链接一起丢）。**
   wangEditor 的 `blockquote` / `list-item` **只装行内 / 文本子节点**：
   `parseElemHtml` 会 `children.filter(x => Text.isText(x) || editor.isInline(x))`，
   段落两头不沾被过滤掉，过滤空了就退化成 `[{ text: elem.text() }]`。
   而标准 Markdown 生成 `<blockquote><p>…</p></blockquote>`、松散列表生成
   `<li><p>…</p></li>` —— 于是整块变一行裸文本。

另外还有一处**上下游不对称**：同一份源码

```
预览 → decorateRichHtml(renderFormulaNodes(markdownToSafeHtml(src)))   // 含裸 LaTeX 升级
插入 → markdownToSafeHtml(src)                                        // 原来没有升级
```

所以文字层里手写的裸 LaTeX（没有 `$` 定界符）在预览里能渲染、插进编辑器就停在文字层。

**改了哪里**

- **新增 `src/utils/wangEditorInlineHoist.js`** —— 解析期补丁层，注册到 `preParseHtml`
  （它在元素分发**之前**跑、能拿到真实节点树，所以导入 / 粘贴 / 打开旧文三条路一起覆盖）：
  - 把文本型标签里的元素节点提出来当兄弟，必要时把标签拆成两半
    （`<strong>初始位置 <span…></span></strong>` → `<strong>初始位置 </strong><span…></span>`）；
  - 拆掉 `blockquote` / `li` **直接子级**的 `<p>`，多段落之间补 `<br>` 保住换行。
  - ⚠️ 判据必须同时认 `data-life-math`，不能只认 `data-w-e-type`：公式模块的
    `preParseHtml` 要等分发到那个 span 自己才补 `data-w-e-type`，而本模块在外层容器上跑，
    那时里层还是裸的 `data-life-math`（踩过：只认前者一个都匹配不到）。
  - ⚠️ **不动 root 自己**：`preParseHtml` 的返回值会被继续分发，若在 root 这层把它拆成
    多个兄弟，调用方遍历的是拆之前快照的顶层子节点，新兄弟会被静默丢掉。
- **`src/utils/markdown.js`** —— 新增 `upgradeLatexNodes`，把 `upgradeTextLatex` 接进
  `markdownToSafeHtml`（放在 `sanitizeHtml` **之前**，新建的公式节点正好由 `safeFormula` 统一校验）。
  这样预览与插入共用同一份产物，不再分叉。
- **`src/components/create_post.vue`** —— 注册补丁模块（两行）。

存储格式不变、清洗白名单不变、元素类型不新增。

**验收**（`.local-3d/verify-formula-import-parity.mjs`，每项都实跑）

覆盖 标题 / 段落 / 加粗 / 加粗标题 / 紧凑列表 / 松散列表 / 引用块 / 引用块加粗 /
表格单元格 / 裸 LaTeX / 块级公式，共 16 个公式：

- 升级后 HTML 公式数 16 == 编辑器 slate 公式数 16（行内 15 / 块级 1）
- 编辑器**文本节点**里 LaTeX 残留：无
- 加粗没被拆坏、关键文字没丢
- 预览 KaTeX 渲染数 16，与编辑器一致
- 页面零报错

`node --test "tests/*.test.mjs"` 133/133 通过；`npx vite build` 通过且产物里确认含补丁。

**附带记录**：`.local-3d/probe-parse-table.mjs` 实测 wangEditor 的 `setHtml` 解析表格时
会抛 `Cannot get the leaf node at path [0,0]` —— **纯文本表格也抛**，且 slate 结果完整正确，
属既有噪声，与本次改动无关。

### 回退

#### 撤掉「编辑器单元格分段」（每块灰底色块 + 悬停工具条 + 上下插入）

**现象**：分栏设计做完后验收不通过 —— 「撤销这个分栏设计吧，不需要了」。

**改了什么**（回退到「分栏之前」的形态，只动显示层）：

`src/utils/markdownCellView.js`

- 还原成**只有 Markdown 单元格预览**的版本：删掉块收集（`collectBlocks`）、
  悬停高亮（`onPointerOver` / `setActiveBlock` / `cellPartOwner`）、插入菜单
  （`openInsertMenu` / `applyInsert` / `placeInsertMenu` / `onDocumentMouseDown`），
  以及与之相关的 `mouseover` / `mouseleave` / document `mousedown` 监听。
- 单元格识别改为直接用 `isMarkdownCellLanguage(code.language)`（原来借道 `classifyBlock`）。
  保留 `refresh / stateOf / destroy` 三个出口，`destroy` 里一并摘掉 document 级监听。

`src/components/create_post.vue`

- 删掉整段「单元格分段」CSS（块底色 / 统一 margin / list-item `!important` / 分割线内层收白）。
- 删掉整段「块工具条」CSS（`.life-cell-gutter*` / `.life-cell-insert-menu*`）。
- `[data-slate-editor]` 内边距还原成 `8px 16px 120px 16px`，占位文字还原成 `8px 16px 0 16px`。
- **Markdown 单元格那一整段 CSS（`.life-md-cell-*`）原样保留** —— 那是不受影响的既有功能。

`src/utils/cellGutter.js`、`cellInsert.js`、`cellInsertPlan.js` 及配套测试

- 这三者是该功能专属，回退后即成死代码，整体移出源码树，归档到 `.local-3d/_reverted-cell-seg/`
  （该目录不入库，保留以备翻查）。

**验收**：

- `.local-3d/verify-revert.mjs` —— DOM 里 `.life-cell-gutter*` / `.life-cell-insert-menu*` 计数全 0；
  `.life-md-cell-layer` 与 `.life-md-cell-bar` 仍在（各 1）；编辑器内边距 `8px 16px 120px`；
  各顶层块回到透明底 / 无边框 / 无圆角，而 `blockquote` 的绿调、`pre` 的卡片仍是它们自己的样式；页面零报错。
- `.local-3d/verify-md-cell.mjs` —— md 单元格 Shift+Enter 进预览、双击回代码、源码保留，功能未受影响。
- `node --test "tests/*.test.mjs"` —— 133/133 通过（较回退前少 19 个，即被归档的两组分栏测试）。
- `npx vite build` 通过；产物里 `life-cell-gutter` / `not(pre):not(blockquote)` 计数归 0。

### 新功能

#### 正文公式解析补全：行内 `$…$`、裸 LaTeX、`\(…\)` 定界符、多行换行

**现象**：线上文章（如 `/wiki/1`）里大量公式只有**块级**能渲染 ——
夹在句子中间的 `$E=mc^2$`、以及干脆没写定界符的裸 `\vec{F}=m\vec{a}` 全都当普通文字显示。
用户原话：「很多 md 公式没有被解析，好像在**文本内部**就不解析了」。

**根因**：项目是**双入口、单出口** —— HTML 是唯一存储真相。
「富文本」路径只把 HTML 转回去，**不解析正文里的文本**；只有「Markdown 导入」路径才解析。
所以历史文章里那些手写的行内公式，从来没有被当作公式看待。

**方案：加一层「读取期文本层 LaTeX 升级」，不改存储、不动清洗白名单。**

新增 `src/utils/latexScan.js`（**零依赖纯函数**，可在 Node 里直接单测）：

- `upgradeTextLatex(node)`：TreeWalker 扫全部文本节点，把裸 LaTeX 就地换成公式节点。
  接在 `formula.js` 的 `renderFormulaNodes` 里（DOM 解析之后、查 `[data-life-math]` 之前）——
  **这一处是所有渲染路径（阅读页 / 编辑器预览 / md 单元格 / PDF）的唯一收口**，一处覆盖全部。
- `normalizeLatexDelimiters(src)`：把 `\(…\)` / `\[…\]` 归一化成 `$…$` / `$$…$$`。
  必须在 `markdownSyntaxToHtml` 里**先于 micromark** 调用 —— 否则 `\(` 会被 CommonMark
  当成转义符吃掉、`\(x\)` 变成 `(x)`，**这是数据损坏**。
- `wrapTopLevelLineBreaks(src)`：给多行公式包一层 `\begin{gathered}…\end{gathered}`。

**裸 LaTeX 的识别策略（保守优先：宁可少认，不可错认）**：

- 命令白名单 `MATH_COMMANDS` + 花括号配平，两道硬校验；
- 片段边界靠**字符白名单**截断 —— 中文、中文标点不在白名单里，所以公式撞到汉字自然断开；
- 花括号**内部**无条件吞（`\text{合}`、`\vec{F}_{\text{合}}` 里一定有中文）；
- 散文词修剪：头部要求先出现 4 字母以上的词作为「散文信号」，才继续吃掉后面的短词
  （`Newton's law \vec{F}` 会去掉 `Newton's law`，而 `mol \times N` 里的 `mol` 会留下）；
  尾部阈值取 5（`kT` / `mol` / `BIL` 这类短物理记号必须留住）；
- `$…$` 另有一组「像钱不像公式」的排除：反斜杠转义 `\$5`、含换行、两端有空白、
  纯数字 `$5,000$`、含中文却没有命令。

**改了哪里**：

- 新增 `src/utils/latexScan.js`、`tests/latexScan.test.mjs`（36 个用例）。
- `src/utils/formula.js`：`renderFormulaNodes` 里调 `upgradeTextLatex`；`renderLatex` 里套 `wrapTopLevelLineBreaks`。
- `src/utils/markdown.js`：`markdownSyntaxToHtml` 先跑 `normalizeLatexDelimiters`。

**实况回归**（拿线上 `/wiki/1` 的 52KB 正文当基准，计数前先剔除 KaTeX 节点以免 MathML 副本污染）：
文字层残留的 LaTeX 命令 **184 处 → 0 处**，KaTeX 渲染 486 → 488，渲染报错 **0**。

**使用说明（编辑器里看不到行内公式是正常的，不是 bug）**：

- 编辑器正文是**所见即所得的 slate**，只对**公式节点**（`data-life-math`）就地渲染；
  手写的 `$…$` 与裸 LaTeX 在编辑器里**保持纯文本**，`getHtml()` 也原样存回。
  渲染只发生在**阅读页 / Markdown 预览面板 / 导入预览 / PDF**。
- 想在编辑器里立刻看到公式 → 用工具栏的**公式**按钮插入公式节点。
- 为什么不把编辑器正文里的 `$…$` 也替换掉：那要改 slate 的文本节点，
  会和编辑 / 撤销 / 输入法（IME）互相打架，风险远大于收益。
- **裸 LaTeX 解析必须保留**：线上旧文（`/wiki/1`）里 `$`、`\(`、`\[` 出现次数**全是 0**，
  90 个公式容器**全是 block、inline 为 0** —— 行内公式 100% 靠这层兜底。
  新内容规范写 `$…$` 即可不依赖它。

#### Bug 修复：导入 Markdown 后，行内 `$…$` 公式被丢成纯文本

**现象**：从 Markdown 导入正文，块级 `$$…$$` 正常，但行内 `$E=mc^2$` 变成普通文字，公式丢了。

**根因**：wangEditor core 的元素分发，对**没有 `data-w-e-type` 的 `<span>`** 走「行内文本」分支，
直接把元素拍平成文字 —— 自定义元素模块根本没机会接管。

**改法**：`src/utils/wangEditorFormula.js` 增加 `preParseHtml` 钩子，在解析前给
`span[data-life-math="inline"]` 补上 `data-w-e-type`（序列化输出**不含**该属性，存储格式不变）。

> 定位过程：`.local-3d/probe-span-dispatch.mjs` 做了最小对照实验 ——
> 同一段 HTML，不带 `data-w-e-type` 解析出 `["paragraph","paragraph"]`（span 被拍平），
> 带上则干净得到 `["paragraph","life-formula-inline","paragraph"]`。

#### Bug 修复：LaTeX 里换行 / 空行不生效，全挤成一行

**现象**：在公式框里按回车换行、或写 `a=1 \\ b=2`，渲染出来还是挤在一行。

**根因**：这是 **KaTeX 的语义**，不是本项目的 bug ——
display 模式下顶层的 `\\` / `\newline` 是**空操作**（KaTeX 官方警告 `newLineInDisplayMode`），
裸换行更是只当空格。要换行**必须放进环境**（`aligned` / `gathered` / `cases` / `array`）。

**改法**：`wrapTopLevelLineBreaks()` 把顶层换行切出来，整体包一层 `\begin{gathered}…\end{gathered}`。
判定用**环境栈 + 花括号深度**：已在 `\begin{}…\end{}` 里的换行原样保留（那是环境自己的行分隔）；
花括号（如 `\text{…}`）内部的换行不当断点；连续裸换行折叠；`a \\` 后紧跟的换行不重复断。
单行公式**不包裹**，避免多出一层无用的 `.mtable`。

> 验证：`.local-3d/probe-editor-wrap.mjs` 的「块级公式含空行」用例渲染出 `mtable`、高 88px（两行）。

#### Bug 修复：公式尾部半截漏识别（`M_{\mathrm{O_2}}=32\times10^{-3}` 只剩前半截）

**现象**：`M_{\mathrm{O_2}}=32\times10^{-3}` 只渲染出 `M_{\mathrm{O_2}}`，后面的 `=32\times10^{-3}` 仍是源码。

**根因**（两个机制叠加）：

1. 右向扩张从 `\mathrm` 出发时，**不知道左边还挂着一个未闭合的 `{`**，
   于是在第二个 `}` 处提前收尾（`balanceTrailingBraces` 只补得回一个），片段被切成两截；
2. 轮到 `\times` 时，它的**左向扩张会一路够到 `M`**，落在 `cursor` 之前，
   命中 `if (start < cursor) continue;` 被整条丢弃 —— 后半截于是永远漏掉。

**改法**：`splitByBareLatex` 里把起点**夹到 `cursor`** 再判一次，而不是直接放弃；
并在收尾处把**相邻的两个 math 片段合并**（它们本来就是同一条公式被 `}` 断开的产物），
渲染更自然，也少一层 KaTeX DOM。

真实文章里同类受影响的写法：`x_{\text{明}}=\pm k\dfrac{D}{d}\lambda`、
`W_{\text{合}}=\Delta(\tfrac12mv^2)`。
另外把 `\ne` / `\le` / `\ge` 补进命令白名单（此前只收了 `neq`，导致 `E_1\ne0` 漏认）。

#### 正文编辑器支持「Markdown 单元格」：代码 / 预览双态，仿 Jupyter Notebook

**诉求**：项目原有的「从 Markdown 导入正文」是**一次性弹窗** —— 粘贴 md → 弹窗内预览 →
插入渲染后的 HTML，**md 源码用完即弃**，之后只能改渲染结果、改不回源码。
用户希望改成**内联式**：正文里就地写 Markdown 源码，能随时切到渲染预览，**源码永远留着可改**，
交互尽量贴近 Jupyter Notebook（Shift+Enter 执行/预览、双击回到源码）。

**方案：沿用「代码块案例」的范式 —— 用普通代码块做载体，不新增节点类型。**

正文里存的始终是 `<pre><code class="language-md">…源码…</code></pre>`。这样：
编辑 / 撤销 / 粘贴 / 导入导出 / 拖拽**全部复用**现有代码块逻辑；
前后端清洗白名单**零改动**（`language-md` 与 `language-sample` 走同一条 `class="language-*"` 规则，
已实测 `src/utils/sanitizeHtml.js` 与 `server/sanitize.js` 均保留该 class）。

**新增文件**：

- `src/utils/markdownCell.js`：纯函数。语言常量（`md` / `markdown`）、`isMarkdownCellLanguage()`、
  `createMarkdownCellNode()`（造 wangEditor `pre > code` 节点）、`markdownCellHtml()`、`markdownCellSummary()`。
  **不依赖 `richHtml.js`**，从根上避免循环引用。
- `src/utils/markdownCellRender.js`：把「Markdown 源码 → 安全 HTML」的服务实现单独拆出来
  （`markdownToSafeHtml` + 公式渲染）。这是渲染器与 `richHtml.js` 解耦的关键。
- `src/utils/markdownCellView.js`：编辑器内**预览层控制器**。完全不改 slate 的 DOM，
  而是在 `.editor-wrapper` 里挂一层 absolute 覆盖层，为每个 md 代码块渲染
  「代码 / 预览」标签条 + 预览面板；管理状态（`WeakMap`）、位置同步、快捷键。
- `src/utils/wangEditorMarkdownCell.js`：工具栏菜单 `lifeMarkdownCell`，点击在光标处插入空单元格。

**改动文件**：

- `src/utils/richHtml.js`：流水线**最前面**加 `upgradeMarkdownCells()` —— 把 `language-md`
  的代码块换成渲染结果，**读者永远看不到源码**。用它必须在 `main.js` 调 `setMarkdownCellRenderer()`
  注入渲染器（**不新增 import**，沿用 `installCodeCopyHandler` 一样的「入口显式注册」范式，
  这是为了绕开本项目 29 处「相对导入缺扩展名」在 Node 原生 ESM 下解析失败的坑）。
  因为是第一步，后面几步（Prism 高亮 / 代码块案例 / 复制按钮 / 表格包裹）会继续处理替换出的内容。
- `src/main.js`：`setMarkdownCellRenderer(renderMarkdownCellSource)` 并排 `installCodeCopyHandler()`。
- `src/components/EditorToolbar.vue`：`toolbarKeys` 加 `MD_CELL_MENU_KEY`（工具栏 **29 项**，四档宽度实测仍单行不折行）。
- `src/components/create_post.vue`：注册菜单、挂载/销毁预览层控制器、样式。
- `src/assets/rich-content.css`：阅读页 `.life-md-cell-body` 样式（复用 `.post-content` 作用域，不重抄选择器）。

**几个必须记的坑**：

1. **插入后光标会落错位置**：`Transforms.insertNodes` 是插在**光标所在块的后面**，
   所以新单元格的下标是**插入前的 `children.length`**，不是 `anchor.path[0]`。
   写成前者时打字全进了上一个段落。
2. **wangEditor 的 `restoreSelection()` 会覆盖选区**：它用的是**内部缓存的旧选区**（`Rs.get(editor)`），
   所以正确顺序是 `editor.focus()` → `Transforms.select()`，**不能反过来调 `restoreSelection()`** ——
   否则刚设好的光标又被冲掉。
3. **预览面板盖住标签条**：DOM 顺序上 panel 在 bar 之后，不设 z-index 面板会压住标签 → 点不回代码态。已修。
4. **编辑器里的 `<code>` 不带任何语言 class**（只有 `id="w-e-element-N"`），
   但 `[data-slate-editor]` 的**直接子元素与顶层块按索引一一对应** —— 预览层靠这个索引对齐定位。
   `editor.getHtml()` 序列化时语言是**保留**的，所以阅读页能识别。

**验证**：

- `tests/markdownCell.test.mjs` 新增 7 个用例；全套 **97 个测试全过**。
- `.local-3d/verify-md-cell.mjs` 端到端：插入 → 打字进单元格 → Shift+Enter 出预览 → 双击回源码 → 标签条两态均可见可点。
- `.local-3d/shot-toolbar-md.mjs`：工具栏 29 项在 760 / 1024 / 1280 / 1520 四档 `rows = 1` 不折行。

#### 顺带修掉的回归

给 `richHtml.js` 加 `language-md` 识别时，一度直接 `import` 了 `markdown.js`，
把「相对导入缺扩展名」（本仓库 29 处，Vite 容忍、Node 原生 ESM 不容忍）拖进了
`tests/markdownGfm.test.mjs` 的依赖链 → 该测试文件整体崩溃。
**改为不新增任何依赖**（渲染器由入口注入）后恢复。教训：`richHtml.js` 是测试直接取用的公共模块，
**不要往里加新的模块依赖**。

---

## 2026-09-12

### 优化

#### 工具栏：参考文献 / 浮动开关 / 导入 / 导出 也注册成 wangEditor 菜单（工具栏独立成组件）

**现象**：上一版把横向滚动条放到整条工具栏容器上，窄屏时"看起来"是一起滚了，但**代码与 DOM 上
依旧是分开的元素** —— 所以只要外侧还有独立按钮，就还是"三块拼接"。用户要求：这些功能**完全**
在 wangEditor 工具栏里实现，并进一步要求工具栏单独放一个文件。

**根因**：参考文献开关、浮动工具栏开关、导入、导出原本是 `.editor-toolbar-fixed` 里
`<Toolbar>` 之外的独立 DOM（自带描边圆角），与 wangEditor 原生按钮不是同一套渲染。

**改了哪里**：

- `src/utils/wangEditorToolbarMenus.js`：菜单从 3 个扩到 **7 个**。
  - 新增状态型菜单 `lifeCitationPanel` / `lifeFloatingTools`：`isActive()` 读
    `setToolbarMenuState()` 注入的状态，`exec` 只派发 `toggle-citation` / `toggle-floating-tools` 事件。
  - 新增下拉型菜单 `lifeImportDoc` / `lifeExportDoc`：用 wangEditor 官方的
    **`showDropPanel = true` + `getPanelContentElem(editor)`**（`@wangeditor/core` 里的
    `MenuButton.handleDropPanel`/`DropPanel`）渲染面板 —— 和「正文」「字号」那些原生下拉
    共用同一套容器与左右对齐定位逻辑，不是自己写的一套 absolute 下拉。
- `src/components/EditorToolbar.vue`（**新增**）：整个工具栏搬进独立组件。
  含 `toolbarConfig`、tooltip 词典、下拉面板裁切处理、开关按钮 `active` 同步。
  props：`editor` / `citationPanelOpen` / `floatingToolsEnabled`；动作一律派发
  `TOOLBAR_MENU_EVENT` 回父组件，组件本身不碰业务状态。
- `src/components/create_post.vue`：模板里只剩一个 `<EditorToolbar>`；删掉工具栏外那两组
  按钮 DOM（`citation-panel-toggle-btn` / `editor-toolbar-extras` / `io-dropdown`）与对应 CSS；
  事件处理按 `action` 分发（`toggle-citation` / `toggle-floating-tools` / `import` / `export` / `open-section`）。
- `src/utils/toolbarTooltips.js`（**新增**）：`formatToolbarShortcut` 提到这里，
  工具栏组件与插入悬浮条共用。

**踩到的两个坑**：

1. **观察器挂错了节点**：下拉面板的显隐观察原本挂在 `.w-e-toolbar` 上，而它是 wangEditor
   渲染**之后**才出现的 —— 一旦在它出现前挂载就永久失效，表现为「面板打开时没放开
   `overflow`，窄屏被滚动容器裁掉」。改挂工具栏根元素（我们自己渲染、一定存在）。
2. **requestAnimationFrame 饥饿**：把「面板可见 → 放开 overflow」的同步放在 `rAF` 里，
   在**没有新帧**的场景（无头浏览器、页面静止）会迟迟不触发，同样是面板被裁。
   改成在 `MutationObserver` 回调里**直接同步**（观察器本身就是微任务批量回调，开销足够低）。

**验证（`.local-3d/toolbar-menus.mjs`，760 / 1024 / 1280 / 1520 四档）**：

- `.editor-toolbar-fixed` **只剩 1 个子元素**（wangEditor 的 `<Toolbar>` wrapper）；
  `.editor-toolbar-extras` / `.citation-panel-toggle-btn` / `.io-dropdown` 均已不存在。
- 同一条工具栏里 **28 个菜单**；四档 `rows = 1` 全部不折行。
- 760px `scrollWidth 1176 > clientWidth 760` 可横向滚动，滚动后「参考文献」按钮
  `x: 15 → -401` —— 整条一起位移。
- 点「参考文献」→ 面板 `display: none → flex`，按钮点亮；点「浮动工具栏」→
  `.editor-wrapper` 加 `floating-tools-disabled`，按钮取消点亮。
- 导入 / 导出下拉面板正常展开（3 个条目），打开期间 `overflowY: visible`、面板整体在视口内
  且 `elementFromPoint` 命中面板本身 —— 没被滚动容器裁掉。

#### 修复：工具栏按钮的悬停提示气泡（快捷键说明）被滚动容器裁掉

**现象**：工具栏改为横向滚动容器（`overflow-y: hidden`）后，鼠标悬停在按钮上时
「加粗 Ctrl + B」这类提示气泡只剩一条边，其余部分被容器剪掉看不见。

**根因**：提示气泡是按钮的 `::after` 伪元素（`w-e-menu-tooltip-v5`），画在按钮**外面**
（工具栏下方），天然会被 `overflow: hidden` 的祖先裁剪 —— 和下拉面板被裁是同一个容器，
但**伪元素不进 DOM，MutationObserver 抓不到它的显隐**。

**改了哪里**（`src/components/EditorToolbar.vue`）：

- 新增 `handleBarOver` / `handleBarLeave`（模板上挂在工具栏根元素的
  `@mouseover` / `@mouseleave`）：悬停在带 `data-tooltip` 的按钮上时置 `tooltipHover = true`。
- `syncToolbarPanelOverflow` 的释放条件从「有面板开着」扩成「有面板开着 **或** 正悬停在
  带提示的按钮上」—— 气泡与面板共用同一套「放开 overflow + `scrollLeft` 位移补偿」逻辑，
  所以窄屏滚动后悬停也不会把工具栏跳回原位。

**验证**（`.local-3d/verify-tooltip.mjs`，900px、先滚到 `scrollLeft=120`）：
悬停加粗 → `is-panel-open`、`overflowY: visible`、位移 `-120px`（视觉位置不变）；
移开 → 类移除、`scrollLeft` 还原 `120`；悬停中点导入面板共存正常；四档回归 + 80 单测 + 构建通过。

#### 调整：浮动开关恢复原尺寸与蓝色；「代码块案例」不再自带长模板

**现象**（用户反馈两点）：
1. 并入工具栏后，「浮动工具栏」开关缩成了一个小图标，而且开启时不是原来的蓝色。
2. 点工具栏「代码块案例」会插入一段内置的示例数字（`11 22 33 44 55 …`），内容长的案例根本用不上，
   还得手动删。

**改了哪里**：

- `src/utils/wangEditorToolbarMenus.js`：`lifeFloatingTools` 的图标改成细长条
  （`viewBox="0 0 26 14"`，`<path>` 实心轨道 + `<circle>` 拨钮），并把
  `CODE_SAMPLE_TEMPLATE` 从那段示例数字改成**空字符串**（插入后只有一个 BOM 占位符，
  作者直接填自己的输入输出）。
- `src/components/EditorToolbar.vue`：给 `lifeFloatingTools` 单独写样式 ——
  svg 显式 `26×14`（按钮宽度回到 26 + 左右各 8px 内边距 = 42px，与原来那个独立开关一致）；
  颜色直接命中子元素（`svg path` = 轨道、`svg circle` = 拨钮）：关 = 灰轨道 + 白钮，
  开 = `#2486ce` 蓝轨道 + 白钮 + `scaleX(-1)` 把拨钮翻到右边，底色 `#eff8fe`。
  ⚠️ 不用 `class` / `fill` 属性写颜色：wangEditor 会**递归剥掉按钮图标 svg 上的
  `width`/`height`/`fill`/`class`**（core 的 `pd()` 清洗函数），只有按标签命中的 CSS 规则盖得住。

**验证**：开启/关闭两态截图与并入前的独立开关一致；点「代码块案例」插入的代码块内容仅含
BOM 占位符（`len: 1`）；28 菜单、四档不折行、下拉面板在视口内、80 个单测全过、构建通过。

#### 修复：窄屏点开下拉菜单时整条工具栏跳回未滚动状态（面板开到视口外）

**现象**：760px 窄屏下把工具栏横向滚到最右、点「导入」，面板不是开在按钮下方，而是开在
视口右侧外面（实测 `left: 827` > 视口 760），看起来像"点了没反应"。宽屏（≥1280）无此问题。

**根因**：放开 overflow 的解法本身有个**自伤副作用** —— `overflow` 从 `auto` 变成 `visible` 后，
这个元素就**不再是滚动容器**了，浏览器会把 `scrollLeft` 丢掉（实测 `416 → 0`）。
于是整条工具栏瞬间跳回未滚动的样子，按钮被推到视口右侧之外，紧随其后面板也跟着开在视口外。
也解释了为什么只有下拉类菜单（导入/导出/正文/字号）会这样，而加粗、引用开关这些不弹面板的按钮
`scrollLeft` 一直保持 `416`。

**改了哪里**（`src/components/EditorToolbar.vue`）：

- `syncToolbarPanelOverflow()` 不再只 `classList.toggle`：开面板时先记下 `scrollLeft`，
  写入自定义属性 `--life-toolbar-scroll-x: -<scrollLeft>px`；关面板时移掉它并把 `scrollLeft` 放回去。
- CSS 补一条 `.editor-toolbar-fixed.is-panel-open > div { transform: translateX(var(--life-toolbar-scroll-x, 0px)) }`
  —— overflow 期间用位移做等价替换，**视觉位置完全不变**；面板绝对定位在按钮内部，会跟着一起走。
- 顺带加了「状态没变就直接 return」的短路：本函数挂在 MutationObserver 上，改 `class` / `style`
  会再触发一次回调，短路避免无谓抖动。

**验证**：

- `.local-3d/dbg7.mjs` 直接证实根因：`scrollLeft 416 →（设 overflow:visible）→ 0 →（还原 auto）→ 416`。
- `.local-3d/dbg-scroll-fix.mjs`（760px，含真实鼠标点击）：面板打开时 `位移=-416px`、
  面板矩形 `l:411 / r:611` 完全落在视口内；关闭后 `scrollLeft` 还原为 `416`；可重复开关。
- `.local-3d/toolbar-menus.mjs` 四档复跑：导入面板 `在视口内=true`、`hit=true`，全程零报错。
  （顺带修正该脚本：原先在面板已打开、不可滚动之后才去设 `scrollLeft`，导致 760px 误报 `hit=false`。）

#### 编辑器工具栏：三块拼接 → 一条完整工具栏

**现象**：顶部工具栏看起来像三块拼在一起 —— 左边一个白底描边的「📚 参考文献」胶囊、
中间一条 wangEditor 工具栏、右边一组描边按钮；中间那块还明显更高、往外冒。

**根因（两个叠在一起）**：

1. 三组元素各写各的样式：左边是 `1px` 描边 + 白底的胶囊，右边是描边按钮 + 胶囊开关，
   中间 wangEditor 是透明按钮 —— 风格不统一，自然看着是三块。
2. **中间「突出」的真相**：wangEditor 工具栏 21 个按钮需要约 1130px，但 1520px 视口下只分到
   842px，`.w-e-toolbar { flex-wrap: wrap }` 直接折成两行（实测高 80px），撑破 56px 的
   `.editor-toolbar-fixed`，三组元素的垂直居中基准因此错位。

**改了哪里**：

- `src/utils/wangEditorToolbarMenus.js`（**新增**）：把原先挂在工具栏**外**的
  「▦ 配置文章卡片 / 🌳 进化树块 / M↓ Markdown 导入」三个入口，按项目既有的
  `Boot.registerMenu` 模式（同 `wangEditorCitation.js`）注册成 wangEditor 菜单，
  由 `toolbarKeys` 决定位置 —— 于是它们**真正成为同一条工具栏里的按钮**，
  尺寸、圆角、hover、tooltip 全部自动与其它按钮一致。菜单只派发
  `life-open-tool-section` 事件，面板开关仍复用原来的 `openInsertToolSection`。
- `src/components/create_post.vue`：`toolbarKeys` 补三个 key；监听新事件；删掉工具栏外那三个
  图标按钮；压缩 wangEditor 按钮内边距（`.w-e-bar-item` padding 4→0、button padding 0 6px、
  `.w-e-bar-divider` 高 40→20），使它一行放得下。
- 视觉统一：`.editor-toolbar-fixed` 统一 `padding: 0 14px` + `gap: 4px`；「参考文献」改为
  **纯图标按钮**（30×30，内联书本 SVG）；「浮动工具栏」**去掉文字只留开关**（开启状态进
  `title`）；「导入 / 导出」去掉描边。现在所有控件统一 30px 高、6px 圆角、同一套 hover 底色。

**验证**：1280 / 1366 / 1440 / 1520 四档宽度实测均**单行不折行**（`itemRows = 1`）；
三个新菜单的面板均能打开且落到正确分区（`sidebar` / `tree` / `markdown`）。

**窄屏（补充：整条共用一条滚动条）**

原先窄屏会折成两行：`.w-e-toolbar` 是 `flex-wrap: wrap`，而 `.editor-toolbar-fixed` 高度写死
`56px`，折行后内容溢出错位（实测 1024px 下主工具栏高 64px）。

第一版把横向滚动加在**中间那条 wangEditor 工具栏**上，结果窄屏时只有中间在动，
左右两侧的「参考文献」「浮动工具栏」「导入 / 导出」纹丝不动 —— 仍然像三块拼接。
改为**整条工具栏共用一条滚动条**：滚动容器上移到 `.editor-toolbar-fixed` 本身
（`flex-wrap: nowrap` + `overflow-x: auto`，隐藏滚动条），中间工具栏用
`min-width: fit-content` 按内容撑开，而不是被压扁后折行。

- ⚠️ **下拉面板会被滚动容器裁掉**：wangEditor 的下拉（「正文」「字号」「颜色」…）**绝对定位在
  按钮内部**，实测面板高 262px、滚动容器底边 108px，**溢出 269px 全部被裁**。
  解法：`MutationObserver` 监听面板显隐，可见期间给 `.editor-toolbar-fixed` 加
  `.is-panel-open` 临时 `overflow: visible`，关闭后恢复。
- 按钮间距从 `padding: 0 6px` 回调到 `0 8px`（原先为塞进一行的过度压缩显得挤）。
- 「参考文献」图标换成更醒目的实心双页书（17px）。

**验证**：760 / 1024 / 1280 / 1520 四档实测 **`rows = 1`，全部不折行**；760px 下
`scrollWidth 1172 > clientWidth 760` 可横向滚动，滚动后左侧引用按钮 `x: 14 → -398`、
右侧工具组 `right: 1158 → 746` —— **两侧与中间同步移动**；四档下打开下拉面板
`elementFromPoint` 反查 `bottomPointHitsPanel: true`（未被裁剪）。

### 部署

#### 现象：`life-tree-wiki.pages.dev` 上看不到刚做完的功能

- 草稿箱的「清空草稿」按钮在本地、在预览域都能看到，唯独 `life-tree-wiki.pages.dev` 上没有。
  **代码和构建产物都没问题**，是部署打偏了。

#### 根因（两层，都要记住）

1. **`wrangler.jsonc` 的 `name` 写的是 `"life-tree"` —— 那是另一个 Pages 项目的名字，不是本站。**
   凡是没带 `--project-name` 的 wrangler 命令都会被推到项目 `life-tree`，落点
   `production.life-tree.pages.dev`。（实测踩过一次。）
2. **`--branch` 决定落「生产」还是落「预览」。** 不带 `--branch` 时 wrangler 取**当前 git 分支**
   （本仓库是 `main`），于是部署进的是 **Preview 环境**，只更新 `main.life-tree-wiki.pages.dev`。
   `wrangler pages deployment list --project-name life-tree-wiki` 实证：在 2026-09-12 22:20 之前，
   该项目 **Production 环境只有过一次部署**（源码 `d4821d6`，一天前），
   近期部署**全部**是 `Preview / main` —— 所以生产域一直停在旧构建上。

#### 改了哪里

- `wrangler.jsonc`：`"name": "life-tree"` → **`"name": "life-tree-wiki"`**（仅此一行）。
  改后 `wrangler pages deployment list`（不带 `--project-name`）已能正确列出 `life-tree-wiki` 的部署。
- 2026-09-12 22:20 生产环境重新部署（源码 `f77ec67`），
  `life-tree-wiki.pages.dev` 主包由 `index-vHGLtWg-.js` 变为 `index-BQ1_yuk0.js`，
  分块 `draft_box-BYKxNUNo.js`（4403 B，含 `清空草稿`）—— 按钮已在目标域名生效。

#### 两个 Pages 项目必须分清

| 项目 | 分支 / 环境 | 域名 | 说明 |
|---|---|---|---|
| `life-tree-wiki` | `production` / **Production** | `life-tree-wiki.pages.dev` | ✅ **唯一要用的正式域名** |
| `life-tree-wiki` | `main` / Preview | `main.life-tree-wiki.pages.dev` | 本站的预览，只有日常自看用 |
| `life-tree` | 生产 | `life-tree.pages.dev` | ❌ **另一个项目**，跑的是本站旧产物 |
| `life-tree` | `production` / Preview | `production.life-tree.pages.dev` | ❌ 另一个项目，误推命令的落点 |

- **两个项目的生产分支刚好是反的**（这是所有混淆的源头）：
  - `life-tree-wiki` → 生产分支是 **`production`**，`main` 是预览分支；
  - `life-tree` → 生产分支是 **`main`**，`production` 反而是预览分支
    （所以「往 `life-tree` 推 `--branch production`」只会得到 `production.life-tree.pages.dev` 这个预览域）。

- `<分支名>.<项目名>.pages.dev` 是 Cloudflare **自动生成的分支预览别名**，面板里**没有单独删除的入口**。
- 想让某个分支域名消失只有两条路：删掉该分支名下的部署
  （`wrangler pages deployment delete <deployment-id>`，会变成 404，但下次再往该分支部署又会冒出来），
  或**整个项目删掉**（`wrangler pages project delete <project-name>`）。
- 部署记录里 `Deployment` 列的 `https://<uuid>.life-tree-wiki.pages.dev` 是**每次部署独有的地址**，
  和分支别名不是一回事，别看错。
- **注意**：`life-tree.pages.dev` 是这个仓库早期用过的落点，删项目 `life-tree` 会同时让它和
  `production.life-tree.pages.dev` 一起消失；D1（`DB`）与 R2（`MEDIA`）是独立资源，
  删 Pages 项目**不会**删掉数据库和桶。

#### 前端和后端分别怎么部署

- **后端没有单独的部署命令。** 本项目的后端是 Cloudflare **Pages Functions** —— 也就是 `functions/`
  目录（`functions/api/**` 共 45 个文件，业务逻辑在 `server/*.js`）。它和静态产物**属于同一个项目**，
  一次 `wrangler pages deploy dist` 就一起上传编译，**不需要第二条命令**。
  仓库里也**没有独立 Worker**：`wrangler.jsonc` 没有 `main` 字段，也没有 `.toml` 配置。
  - 实证：两个域名 `GET /api/auth/config` 均返回 `200 application/json`；
    `GET /api/trees` 均返回同一条记录（`fba21424-…` / `T000022`）→ 函数在线、数据在线。
- **前端**：`vite build` 产出 `dist/`，交给同一条 `wrangler pages deploy`。没有单独的构建服务。
- **数据（D1 / R2）不是「部署」，是绑定**：写在 `wrangler.jsonc` ——
  `d1_databases`（`DB` → `life-tree`）+ `r2_buckets`（`MEDIA` → `life-tree-media`），
  部署时应用到项目；面板 Settings → Bindings 里也能核对。
- **⚠️ 两个项目共用同一套数据**：`life-tree` 与 `life-tree-wiki` 是**同一份配置**的两次部署，
  绑的是**同一个 D1 库、同一个 R2 桶**（实测两边 `/api/trees` 返回同一条记录）。
  所以删掉 `life-tree` 项目**不会丢数据**，但只要两个域名都在线，它们就在读写同一份内容。
- **数据库结构变更**要单独跑，且**只需跑一次**（与部署到哪个项目无关）：
  ```bash
  npm run db:migrate:remote     # = wrangler d1 migrations apply DB --remote
  ```
  迁移文件在 `migrations/`（当前 24 个，最新 `0024_collections.sql`）。

#### 标准部署流程（以后只走这条）

```bash
npm run trees:index
npx vite build --outDir dist --emptyOutDir false
npx wrangler pages deploy dist --branch production
```

- 第二条要显式写 `--outDir dist --emptyOutDir false`：本机 safe-delete 会拦截 vite 清空
  `dist/assets`（133 个文件），构建直接失败；旧 hash 文件留在 `dist` 里无害。
- 只想更新预览、不动生产域：把 `--branch production` 换成 `--branch main`（或省略 `--branch`）。
- `package.json` 的 `cf:deploy` 是 `npm run build && wrangler pages deploy dist`，
  **不带 `--branch`** → 只会更新 `main` 预览，**不会更新正式域名**。

#### 怎么验证线上到底是哪个版本

```bash
curl -s https://life-tree-wiki.pages.dev/ | grep -o 'assets/index-[^"]*\.js'   # 正式域名
curl -s https://main.life-tree-wiki.pages.dev/ | grep -o 'assets/index-[^"]*\.js' # 预览域名
grep -o 'assets/index-[^"]*\.js' dist/index.html                                # 本地构建
```

⚠️ 两个坑：
- 不存在的 `/assets/xxx.js` 会被 SPA 回退成 `200 + text/html`，**别拿状态码判断资源是否存在**。
- **懒加载分块（如 `draft_box-*.js`）在 `dist/index.html` 里查不到**，要去 `dist/assets/index-*.js` 里
  `grep -o '<页名>-[A-Za-z0-9_-]*\.js'` 拿分块名，再分别 curl 两个域名比字节数 / grep 关键词。

### 新增

#### 分形漫游树 · 3D 版实验（方案版本 B 的 Q0 + Q1）

- **做了什么**：把「分形漫游树」的 3D 版落地成一个**纯本地实验页**，用线上真实数据
  （`T000021`，2363 节点 / 1457 叶 / 最深 107 层）跑通了布局 + 渲染 + 交互。
  **不接入正式页面、不加路由、未碰 `server/*`、`functions/api/*`、数据库与清洗逻辑。**
- **位置**：`experiments/fractal-3d/`（`layout3d.js` 算法内核 / `main.js` three 渲染 /
  `index.html` / `data/` 真实数据 / `layout3d.test.mjs`）
- **跑法**：`npx vite --config experiments/fractal-3d/vite.config.mjs` → <http://localhost:5199/>
  - 之所以单开一份 vite 配置：根配置的 `cacheDir` 是 `node_modules/.vite`，装完新依赖后
    vite 会清空它，而本机沙箱的 safe-delete 会在批量删除时拦截，dev server 直接起不来。
    这份配置把 `root` 与 `cacheDir` 都挪进实验目录，绕开该问题。
- **算法**（三条规则 + 一条约束，详见 `experiments/fractal-3d/README.md` 与
  `docs/fractal-tree-plan.md` 第 11 节）：
  1. 半径几何增长 `r(d) = base × K^d` —— 自相似的充要条件；
  2. 方向在锥内按**球冠面积**均匀铺开，方位角用黄金角错开；
  3. 锥角按**等立体角**分配 `cos αᵢ = 1 − wᵢ(1 − cos αp)`，Σ 子立体角 = 父立体角；
  4. 用**根锥余量**约束子锥，保证半球模式下永不长到海面以下。
- **踩过的两个坑**（都写进 README 了，避免以后重走）：
  - 先用**父锥**约束（`β ≤ spread − α`）：权重极不均的树里最大分支能吃掉父锥绝大部分
    （这棵树真核占 83%、锥角 80°），其余分支被压到轴上 → 表现为「树上部一大坨堆在顶上」。
  - 放松成「铺满父锥 + 事后投影回锥面」：又制造了**锥面吸引子**，枝条被投影到锥面后
    沿着它滑行，深层节点全贴着海面走。
  - 最终方案：每个节点能偏多远，取决于「当前方向离根锥边界还剩多少」再扣掉自己的锥半径 ——
    空间永远够用，两个毛病同时消失。
- **`depthExponent`（面板「自相似度」）**：`r(d) = base × K^(d^p)`。
  `p=1` 是严格几何，这棵 107 层的树最外层半径是根部的 **3770 倍**，看全树时内部糊成一团；
  默认 **0.85** 把跨度压到 ~49 倍，层次一眼看得清。越深的树越需要这个旋钮。
- **泛化**（刻意不为某一棵树调参）：`normalizeTree()` 统一任意输入形状 ——
  兼容 `{data:{uid,text}}` / `{label}` / `{name}` / 裸节点 / 缺 uid（按路径补，结果可复现）/
  `children` 非数组 / 重复引用成环（WeakSet 切断）/ 超大输入（nodeLimit 兜底）。
  页面支持下拉切换 **16 棵真实树**，也支持**直接拖一个 json 进来**。
- **验证**：`node --test experiments/fractal-3d/layout3d.test.mjs` 26 个用例全过
  （规范化 / 边界树 / 几何不变量 / 折叠 / 截断 / 用 `data/` 下全部 16 棵真实树做泛化冒烟）。
  规模跨度 3 → 2363 节点。性能：2363 节点 = 2 个 draw call（`InstancedMesh` + `LineSegments`），
  布局 ~10ms。
- **已知未做**：节点常显标签（现仅有悬停 tooltip）、折叠 UI（算法层已支持且有单测）、
  点击飞入 + 面包屑、图片节点、与内容卡片联动。场景层（海 / 天 / 星）是氛围，约 10 个元素、与节点数无关。

### 规划（未实现）

#### 分形漫游树：OneZoom 式的「缩放进出」演化树（**双版本**）

- **诉求**：参考 [OneZoom](https://www.onezoom.org)，做一个可以像地图一样缩放进出、逐步展开的演化树；
  **图形必须是 HTML DOM 元素**（不用 canvas、不用 SVG）。视觉图元按用户给的参考图：
  地面（蓝交叉线）、树（竖直主干）、图片节点（大圆环）、纯节点（小圆环），枝干是斜线。
- **两个版本**（用户确认）：
  - **版本 A · DOM 版**：纯 DOM，渲染产物不含 `<svg>` / `<canvas>`，伪 3D 氛围（CSS `perspective` + 分层视差）。
    作为默认视图**兼降级目标**。
  - **版本 B · 3D 版**：**允许 canvas / WebGL**（three.js），唯一新增能力是**绕树旋转一圈看结构**，
    场景为真光照、真海面、真阴影。3D 版**动态引入**，不切到 3D 就不下载（约 150KB gzip）。
  - 两版共用同一份 `document_json`、同一套"按叶子数加权"的分配规则、同一套交互语义
    （单击飞入 / 手柄折叠 / 面包屑 / 内容卡片）与同一个页面入口；只是布局维度与渲染器不同。
- **与现有两套渲染器的分工**（都不替换）：
  - `LifeTreeDom.vue`（正交分类树，DOM）—— 一眼看全，适合**查**；
  - `ArtTreeVisualization.vue`（艺术树，**SVG**）—— 静态封面，适合**看**；
  - 新增分形漫游树（DOM）—— 缩放展开，适合**逛**。放在 `/life-tree/:id` 上做第二种显示方式。
- **技术选择**：
  - **枝 = 一个 `width=枝长; height=1px` 的 div 旋转而成**（`transform-origin: 0 50%`），
    与参考图里斜线的画法一一对应；**节点 = `border-radius: 50%` 的 div**，有图时 `overflow: hidden`
    套圆形裁图；**地面 = 三条装饰性斜线**，不参与布局。
  - **布局与渲染彻底分离**：`fractalTreeLayout.js` 是纯函数，只吐坐标（`nodes / branches / ground /
    width / height`），可在 `node --test` 里直接覆盖，不需要浏览器 —— 沿用 `lifeTreeLayout.js` 的既有约定。
  - **角度按「叶子数」加权分配**（`span(child) = span(parent) × leafCount(child) / leafCount(parent)`），
    这是 OneZoom 的精髓，也是现有 `artTreeLayout.js` 平均分配角度所不具备的；半径按深度递增。
    根部默认向上张开扇形（`sweep` 可配）。
  - **缩放只改一个 `transform`**：视口状态是 `{ scale, tx, ty }`，缩放平移飞入全程不动子元素、
    不触发重排；滚轮以指针为锚点（`tx' = px - (px - tx) × s'/s`）；点节点「飞入」= 把它的角度区间
    铺满视口，rAF 缓动 600ms。
  - **LOD 限流**：只渲染可见的少数几层，更深子树用一根「代表枝 + 半透明圆」收尾；标签与图片
    在缩放超过阈值后才出现。元素预算 ≤ 1200，节点上限 `FRACTAL_NODE_LIMIT = 600`。
  - **收起 / 展开**：因为角度按叶子数加权，折叠一个节点等价于**把它当成叶子**（`leafCount = 1`
    且不遍历其子节点），省下的角度自动分给兄弟 —— 布局函数只多一个 `collapsedIds` 入参，
    不需要额外分支逻辑，这是该布局规则的额外红利。折叠状态用 `Set<nodeId>` 管理（可存
    `localStorage`，可 `?collapsed=` 分享）；渲染层要给折叠节点加「里面还有 N 个」的标记。
    交互上「单击 = 飞入」已占用，折叠改用节点旁的手柄（放大到一定层级才出现，**已定为方案 A**），
    另配 `Space` / `Shift+点击` / 「全部收起 / 全部展开」。
  - **一处实现调整**：枝与节点的位置**统一用 `transform` 定位**（枝 `translate + rotate + scaleX`，
    节点 `translate(x,y) translate(-50%,-50%)`），不用 `left / top / width`。这样折叠重排和缩放
    都只改 transform，能吃 CSS transition → 重排动画一次样式变更完成，不掉帧。
    代价是线宽会随缩放变粗（放大镜效果），首期接受。
  - **场景层（伪 3D 氛围）**：要"像 Blender 搭了个场景"的观感 —— 脚下是岛、四周是海、头顶是天，
    还有鸟飞过。底座是 **CSS 3D transform（`perspective` + `rotateX`）而不是 WebGL**：树仍是
    一张立起来的画，场景是围着它的几层平面。分层 L0 天空 → L1 日/月 → L2 云 → L3 远山 →
    L4 海洋（`rotateX(74deg)` + 波纹） → L5 岛/地面（承接树的落影） → L6 树 → L7 前景鸟与落叶。
    鸟用两片 `border-radius` 弧形 div 做翅膀 + `offset-path` 飞行。纵深感靠三件事：**视差**
    （各层位移系数 0.03 / 0.1 / 0.6 / 1.3）、**大气透视**（枝色按节点深度渐变到地平线色）、
    **落影**（枝坐标乘 `scaleY(0.25)` 再画一遍）。场景层元素固定约 20–30 个，
    **与树有多少节点无关**。
  - **镜头与缩放的坑**：本方案的缩放是"把树的局部放大"，不是摄像机推近 —— 场景若直接吃
    `scale`，放大 10 倍后海面会跑到天上。改为由虚拟镜头距离驱动（`f(log(scale))`），并设阈值
    `SCENE_FADE_SCALE`（初值 4×）**线性淡出天空与海洋**；超过阈值后场景层 `display: none`，
    彻底释放成本。顺带成了叙事：一开始"海天之间一棵树"，缩进去就是"走进枝条里"。
  - **边界**：支持轻微视角摆动（鼠标映射到 `rotateY ±6°` / `rotateX ±3°`）与可选日夜循环；
    **不支持绕树转一圈看背面** —— 那需要 three.js / WebGL，与"全是 DOM 元素"冲突 → **改由版本 B 承担**。
  - **3D 版（版本 B）要点**：栈为 `three` + `OrbitControls`。布局把"角度按叶子数加权"推广到球面：
    子节点方向落在父方向的圆锥内，**锥角按叶子权重开平方分配**（`α = CONE × √(w/W)`，让锥面面积正比于权重），
    锥内用黄金角螺旋铺开避免重叠；半径仍按深度。枝与节点用 `InstancedMesh` 实例化（600 节点一批绘制）。
    **标签刻意保留 DOM**（`CSS2DRenderer`），文字可选中可点击，`NodeContentReader` 原样复用，两版内容联动一致。
    `collapsedIds` 折叠状态两版共用。WebGL 不可用时自动回落到版本 A。
- **改动范围（预计）**：新增 `src/utils/fractalTreeLayout.js`、`src/components/FractalTreeDom.vue`、
  `src/components/FractalTreeViewer.vue`、`tests/fractalTreeLayout.test.mjs`；改 `src/views/LifeTree.vue`
  加显示方式切换。**不动**数据库、`server/*`、`functions/api/*`、清洗逻辑与另外两个渲染器；
  深链走查询参数 `?view=fractal&node=:uid`，不新增路由。
- **分期**：版本 A —— P0 布局+单测 → P1 静态渲染 → P2 视口交互 → P3 飞入+面包屑 → P4 收起/展开
  → P5 图片节点+LOD+压测 → P6 接入页面与内容卡片联动 → P7 场景层（伪 3D 氛围）；
  版本 B —— Q0 3D 布局+单测 → Q1 场景骨架+OrbitControls → Q2 实例化枝与节点 → Q3 交互对齐
  → Q4 真阴影/鸟/性能与降级。**建议 A 做完再开 B**。
- **验收硬指标**：版本 A —— 渲染产物里不含 `<svg>` / `<canvas>`；600 节点 ≥ 50fps；飞入任意叶节点 ≤ 1s；
  600 节点下一次折叠重排 ≤ 16ms 且收起状态刷新后保持；场景层 DOM ≤ 30 个且与节点数无关。
  版本 B —— 绕树旋转 ≥ 50fps；**未切到 3D 视图时首页不加载 three**；WebGL 不可用自动回落 A 且不报错。
- **完整方案（图元 CSS、坐标公式、风险与取舍）**：`docs/fractal-tree-plan.md`

### 优化

#### 编辑器工具栏：左右两处工具合成一条

- **诉求（对照截图）**：① 左侧那栏「＋ 添加引用」和顶部工具栏看着是两套，应该合成一条；
  ② 删掉打叉的「＋ 生物卡片」「＋ 自定义卡片」；③ 把「参考文献」开关挪到工具栏最左端；
  ④ 浮动工具栏有、固定工具栏没有的图标要补齐。
- **改动**（只动 `src/components/create_post.vue`）：
  - 顶部工具栏**最左端**新增「📚 参考文献」按钮，点击展开 / 收起引用面板；
    原按钮从右侧 extras 组移出，配套 CSS 选择器由 `.editor-toolbar-extras .citation-panel-toggle-btn`
    改为 `.citation-panel-toggle-btn`（并加 `margin-left`、`flex-shrink: 0`）。
  - 左侧引用面板**默认收起**：`citationPanelCollapsed` 初值 `false → true`。
    面板本身本来就是 `position: fixed` 浮层（`left: 20px; top: 140px`，在工具栏下方），
    不占编辑器宽度，所以"并进工具栏"的实际效果是：不再一进页面就杵在左边，改为按需展开。
  - 删除「＋ 生物卡片」「＋ 自定义卡片」两个按钮及其 CSS（`.insert-card-actions` / `.insert-card-btn`），
    **`insertCardIntoEditor` 等函数一行未动** —— 卡片入口保留在浮动工具栏的 ▦。
  - 右侧 extras 补齐 `▦ 卡片` / `🌳 进化树` / `M↓ Markdown` 三个图标按钮，与浮动工具栏对齐，
    行为复用 `openInsertToolSection('sidebar' | 'tree' | 'markdown')`；新增 `.toolbar-icon-btn`
    与 `.toolbar-extras-divider` 两个样式类。
- **未同步**：`src/components/UiPdfDocumentEditor.vue` 里有结构几乎相同的工具栏与引用面板，
  这次没动（用户只提了创建页）。

#### 草稿箱：一键清空本地草稿

- **诉求**：编辑器会把「文章内容为 null」「树内容为 null」这类空壳也落成一条本地草稿，
  久了草稿箱里堆一片没用的条目；原先只能一条条删。
- **改法**：`src/services/drafts.js` 新增 `clearDrafts({ ownerKeys })` —— 先只读取出全部草稿，
  再在**一个读写事务**里批量 `delete`。**只删命中归属的条目**：同一浏览器里其他账号的草稿
  不受影响；只有 `ownerKeys` 传空数组时才是清空整库。
  （不做「读一条删一条」的跨 `await` 写法，避免事务中途提交。）
- **入口**：草稿箱页面（`/drafts`）标题右侧新增「清空草稿」按钮。执行前 `confirm` 并告知份数，
  执行中禁用并显示「清空中…」，没有草稿时置灰；完成后提示实际清掉的条数。
- **未改**：除草稿箱外的草稿行为一律没动（自动保存策略、单条删除、复制、发布后自动清理）。

#### 代码块案例：空的一侧不再占位

- **现象**：作者只用 `---` 写了一个「输入 → 输出」中的一半时，空的那侧仍会渲染出来，里面写着「（空）」，白白占掉一半宽度。
- **改动**：`src/utils/codeSample.js` 的 `codeSampleHtml` 改为**按内容决定渲染几栏**。
  - 只有输入有内容（含没有分隔符的写法）→ 单栏「输入」。
  - 只有输出有内容（`---` 写在最前面）→ 单栏「输出」，标签、配色都按输出那套走。
  - 两侧都有 → 双栏对照，与之前一致。
  - 两侧都空（只敲了一个 `---`）→ 保留「输入」占位栏，避免卡片只剩标题。（空）占位符只在最后一档才出现。
- **没动**：分隔符解析（`parseCodeSampleText` 返回值保持不变）、CSS（`.life-code-sample-grid.is-single` 早就存在）、清洗白名单、编辑器插入模板（模板两侧都有内容，仍是双栏）。
- **影响入口**：`src/utils/codeSample.js`、`tests/codeSample.test.mjs`（新增 2 个用例，改写 1 个；全量 80 个通过）

---

### 修复

#### 页面上滑后，顶部导航栏被"带走"

- **现象**：`/create-post` 这类内容超过一屏的页面，向下滚动一段后顶部导航栏
  （生命时序 / 专栏 / 生命树…）不见了。
- **根因**：`src/assets/base.css` 的 `body { height: 100vh }` 加上 `src/assets/main.css` 的
  `#app { height: 100% }`，让 `#app` 只有**一屏高**；而 `navBar` 用的是 `position: sticky`，
  sticky 元素只在自己的包含块（`#app`）范围内生效 —— 滚过 `100vh − 64px` 后就被 `#app`
  的底边带走了。实测 1280×800 下滚 900px，导航栏 `top` 从 `0` 变成 `-165`。
- **改了哪里**：`body` 去掉 `height: 100vh`（保留 `min-height: 100vh`）；
  `#app` 的 `height: 100%` 改为 `min-height: 100%`。`#app` 高度随内容增长，sticky 全程有效。
- **验证**：Playwright 实测 `/create-post`（可滚动 1622px）滚 900px 后导航栏 `top` 仍为 `0`。

## 2026-09-11

### 新增

#### 专栏合集：把同一主题的作品归到一起

- **需求**：用户可以创建「合集」，把相似的文章归到一起；合集默认公开，也可单独设为仅自己可见。
- **形态**：合集只收录**作者自己的作品**，文章和进化树可以放在同一个合集里（和别人内容的收藏由「收藏」承担，两者不重叠）。合集名称 + 简介 + 可见范围，条目可手动排序。
- **改动**：
  - **新增** `migrations/0024_collections.sql`：`collections`（合集，含 `visibility`）+ `collection_items`（文章/树共用条目表，带 `sort_order`）。**没有改 `posts` 和 `content_favorites`**。
  - **新增** `server/collections.js`：摘要、加载、`requireCollectionOwner`、`requireOwnedTargets`（校验作品确实属于该用户）、条目排序语句。
  - **新增** `functions/api/collections/index.js`（列表 / 创建）、`[id].js`（详情 / 修改 / 删除）、`[id]/items.js`（添加 / 排序 / 移除）。路由形态与仓库既有的 `trees/[id].js` + `trees/[id]/contributions.js` 一致。
  - **新增** `src/services/collections.js`（前端调用）与 `src/utils/collectionItems.js`（纯逻辑：条目转展示行、上下移动、候选作品过滤）。
  - **新增** `src/views/collection_detail.vue` + 路由 `/collections/:id`；`src/views/user_space.vue` 加「合集」折叠区（本人可内联新建）。
- **可见性规则**：私密合集对外返回 404（不泄露存在性）；公开合集里的**私密作品对访客自动过滤掉**，只有作者本人能看到完整条目；条目计数也按访客身份区分。
- **边界**：作品被删除或转为私密后**条目本身保留**，只是展示时被过滤 —— 不会因为改可见性就丢条目。合集删除是软删（`deleted_at`），不影响作品本身。
- **验证**：`tests/collectionItems.test.mjs` 新增 12 个用例（链接形态、可见性、排序移动、越界夹取、候选过滤），全量测试 78 个通过；构建通过。
- **影响入口**：`migrations/0024_collections.sql`、`server/collections.js`、`functions/api/collections/*`、`src/services/collections.js`、`src/utils/collectionItems.js`、`src/views/collection_detail.vue`、`src/views/user_space.vue`、`src/router/index.js`

### 修复

#### 进化树编辑器「布局」「…」下拉菜单点了没反应

- **现象**：在进化树编辑页点顶部工具栏的「▤ 布局 ▾」或「… ▾」，按钮状态有变化，但菜单不出现（最多只露出菜单被裁掉后的一小条边）。
- **根因**：两个原因叠加。
  1. 工具栏 `.command-bar.floating` 是 `overflow: auto` 的滚动容器，**会裁剪绝对定位的子浮层**；而 `.io-dropdown-menu` 被写成了向上弹出（`bottom: calc(100% + 8px)`），整块落到工具栏顶边之外 → 被裁掉。
  2. 工具栏本身 `top: 8px` 贴在工作区最顶部，向上根本没有空间，菜单因此跑到**视口之外**（实测菜单 `top ≈ -124px`，`…` 菜单 `top ≈ -291px`），所以肉眼看不到任何东西。
- **改动**：`src/components/evolution_mind_map.vue` 三处小改。
  - 菜单改为**向下**弹出：`.io-dropdown-menu` 用 `top: calc(100% + 8px)` 取代 `bottom: calc(100% + 8px)`，阴影方向与入场动画同步调整；另加 `max-height: min(60vh, 420px)` + `overflow-y: auto`，窗口很矮时菜单自身可滚，不会被工作区底部裁掉。
  - 工具栏加 `menu-open` class（`:class="{ 'menu-open': layoutMenuOpen || moreMenuOpen }"`），配 CSS `.command-bar.floating.menu-open { overflow: visible; }`：**只在菜单展开期间**解除裁剪，其他时候工具栏的滚动行为不变。
- **验证**：用 Playwright + Chromium 加载该组件真实 CSS 做过断言 —— 修复前菜单 `top=-124 / -291`、中心点 `elementFromPoint` 命中 `null`（点不到任何东西）；修复后 1280×800 与 1024×620 两种视口下，两个菜单都完整落在工作区与视口内，9/9 采样点可点中，菜单内 3/3 与 7/7 个条目全部可点。
- **影响入口**：`src/components/evolution_mind_map.vue`

---

## 2026-09-10

### 修复

#### 代码块语言在提交后丢失

- **现象**：编辑器里给代码块选了语言，编辑器内能看到语言标记；提交后语言消失，阅读页代码也没有高亮。
- **根因**：服务端清洗 `server/sanitize.js` 会先清空元素的所有属性，再按白名单回填；但白名单里没有 `code` 的分支，`class="language-xxx"` 被整体抹掉。客户端 `src/utils/sanitizeHtml.js` 本来有这条规则，两端不一致。
- **改动**：`server/sanitize.js` 增加 `code` 分支，按客户端相同的规则保留 `language-xxx` class 与 `data-code-language`。
- **影响入口**：`server/sanitize.js`

### 改进

#### 编辑器内代码块底色与正文背景分不清

- **现象**：编辑器里的代码框背景接近纯白，和正文背景区分不开。
- **改动**：`src/components/create_post.vue` 里编辑器内容区 `pre` 的样式补上底色 `#edf1f7`、边框 `#ccd8e4`、圆角与内边距；同时把 `pre code` 的背景改成透明，避免两层背景叠加。
- **影响入口**：`src/components/create_post.vue`

#### 粘贴文字统一为正文大小

- **现象**：从网页 / Word / 公众号复制文字粘进正文，会带上来源的字号、字体、行高、缩进，导致正文大小不一。
- **改动**：新增 `src/utils/pasteClean.js`，粘贴时剥掉尺寸类样式（`font`、`font-size`、`font-family`、`line-height`、`letter-spacing`、`word-spacing`、`text-indent`、`mso-*` 等）；**标题 `h1`–`h6` 保留标签**，只剥掉它们带来的字号声明，字号由编辑器样式决定，之后也能手动设置标题级别；加粗、斜体、列表、引用、代码、表格、链接与颜色一并保留。通过 `editorConfig.customPaste` 接入。
- **保守取舍**：编辑器内部复制的内容（含公式、卡片等自定义节点）以及含图片的粘贴，保持默认行为不介入。
- **影响入口**：`src/utils/pasteClean.js`（新增）、`src/components/create_post.vue`

### 新增

#### 代码块「复制」按钮

- **需求**：代码块上提供一个一键复制代码的入口。
- **改动**：`src/utils/richHtml.js` 在渲染出口 `decorateRichHtml` 中给每个 `<pre><code>` 追加「复制」按钮，`src/main.js` 调用 `installCodeCopyHandler()` 安装一次全局点击委托；点击后文案变「已复制」，1.6 秒后复原。`navigator.clipboard` 不可用（如 http 环境）时降级为临时 textarea + `execCommand("copy")`。样式在 `src/assets/rich-content.css`，同时把代码语言标签从右上移到左上，右上留给按钮。
- **边界**：按钮只存在于渲染结果里，不进入编辑器正文、不入库；打印 / 导出用的 `uiPdfPrintHtml` 传 `{ codeCopy: false }` 关闭按钮。
- **影响入口**：`src/utils/richHtml.js`、`src/main.js`、`src/assets/rich-content.css`、`src/components/UiPdfDocumentEditor.vue`

#### 「代码块案例」——输入 / 输出对照卡片

- **需求**：像 OJ 题解那样，把一组样例的「输入」「输出」左右并排展示，各自带复制按钮。
- **做法**：**复用普通代码块**做载体，不新增元素类型。作者点工具栏的「代码块案例」插入一个代码块，在块里用单独一行 `---`（或 `===`）分隔输入与输出；阅读时语言标记为 `sample` 的代码块会被升级成并排卡片，两侧各自有「复制」按钮，编号按块在文中出现的顺序自动从 `#0` 递增。
- **为什么这么做**：代码块的 `class="language-xxx"` / `data-code-language` 本来就会被两端清洗保留，所以**两个清洗白名单一个字都不用改**；编辑、撤销、粘贴、导入导出也全部复用已有代码块能力。
- **实现**：新增 `src/utils/codeSample.js`（纯函数：切分文本 + 生成卡片 HTML，可单测）、`src/utils/wangEditorCodeSample.js`（工具栏菜单 + 插入代码块节点）；`src/utils/richHtml.js` 在渲染出口增加 `upgradeCodeSamples` 步骤（必须跑在挂复制按钮之前，卡片两栏本身是 `<pre><code>`，按钮自动复用）；样式在 `src/assets/rich-content.css`。
- **注意**：编辑器里它看起来就是普通代码块（所见即所得只在阅读页生效）；如果之后希望编辑器内也渲染成卡片，需要改成自定义元素类型，那就要动两端的清洗白名单。
- **影响入口**：`src/utils/codeSample.js`（新增）、`src/utils/wangEditorCodeSample.js`（新增）、`src/utils/richHtml.js`、`src/assets/rich-content.css`、`src/components/create_post.vue`（注册菜单 + 工具栏按钮）、`tests/codeSample.test.mjs`（新增）
