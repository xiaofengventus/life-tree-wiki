# Laup v2 待实现清单（全量盘点）

> 盘点日期：2026-11-20
> 基线：`src/laup2/`（24 项测试通过）+ `docs/laup-v2-language-reference.md`
> 目的：一次性把「还没做的」找全，按优先级排，避免边做边漏。

---

## 0. 优先级总览

| 优先级 | 含义 | 包含 |
|---|---|---|
| **P0** | 不补就无法替换 v1 / 无法接入 Notebook | D1 |
| **P1** | 多目标输出（公众号 / 网页）需要 | A1、A5、C1–C4、C8 |
| **P2** | 书籍 / PDF / 编辑器迁移 | A3、A4、C5–C7、D3–D6 |
| **P3** | 工程化与长期维护 | B3–B12、E1–E4、F1–F5 |

---

## A. 语法 / 节点缺口（与 v1 对齐）

| 编号 | 待实现 | 现状 | 验收标准 |
|---|---|---|---|
| A1 | 通用数据块 `defineDataBlock` + `\table=[ ]`、`\image=[ ]` | ❌ | 字段式语法可注册；列数不齐报行号 |
| A2 | ~~围栏扩展 + sample 输入/输出卡~~ | 🚫 已放弃 | 用户决定：不引入 sample 特例，也不引入 `[input:cpp]` 写法 |
| A3 | `lifetree` 围栏 | ❌ | 复用站点的树渲染器/预览图 |
| A4 | 图片图注与尺寸 | ⚠️ 只有 alt 兜底 | 支持独立图注、最大宽度 |
| A5 | 任务列表 `- [ ]` / `- [x]` | ✅ 已实现 | `\begin{todo}`，一行一项；只读复选框渲染 |
| A5b | 分类卡 `\begin{card}` | ✅ 已实现 | `name` 可选；行 = 「等级 名称 [备注]」，渲染为 Wiki 信息框 |
| A5c | 研究树嵌入 `\begin{tree}` | ✅ 已实现 | uid / `/life-tree/<uid>` / 本站链接；只存入口 |
| A6 | 行内附件 `attachment:名称` | ❌ | 宿主解析器可替换 |
| A7 | `\cellbreak` 与单元格拆分 | ✅ 已实现 | `parseCells()` 拆格，兼容 v1 块写法 |
| A8 | var 格（`var x = 1`） | ✅ 已实现 | 一个格里可写多条；按顺序求值 |
| A9 | 相邻 `[input]` / `[output]` 格合并成卡 | ✅ 已实现 | 纯文本、无语言；不支持 `[input:cpp]` |
| A10 | 跨格文献池与全局引用编号 | ✅ 已实现 | 脚注 / 公式 / 文献 / 标题 id 共享语义状态 |
| A11 | 导出：AST → Laup 源码 | ✅ 已实现 | `exportSource` / `exportCells`，往返幂等 |
| A12 | `\raw` 的安全替代 | ⚠️ 已禁用 | 受限白名单或组件嵌入 |
| A13 | 图注/表格标题的统一编号（图 1、表 1） | ❌ | 编号可引用 |

> 已完成（勿重复）：`\cite`（含 `1-3` 区间）、`\begin{references}`、`\eqref` 回填、stay / stay-line、目录、脚注、变量插值。

---

## B. 内核正确性与健壮性

| 编号 | 待实现 | 现状 | 说明 |
|---|---|---|---|
| B1 | 强调定界符遵循 CommonMark 规则 | ✅ 已实现 | flanking 判定；`_` 不在词内生效；支持 `\*` 转义 |
| B2 | 行内节点 `span` | ✅ 已实现 | 命令与强调容器带行列号；纯文本节点不带 |
| B3 | 表格校验 | ⚠️ 宽松 | 列数不齐、分隔行非法应诊断 |
| B4 | 段落软换行规则 | ⚠️ 简化 | 行尾两空格硬换行、中英混排空格 |
| B5 | 列表续行 / 深层缩进 | ⚠️ 仅单行项 | 列表项内多段、代码、引用 |
| B6 | 环境内容模式 `inline-lines` | ❌ | 「只保留换行、只解析行内」 |
| B7 | 错误恢复 | ⚠️ 基本 | 未闭合参数后的重新同步策略 |
| B8 | 大文档性能 | ❓ 未测 | 10 万字级解析耗时、内存 |
| B9 | 安全审计 | ⚠️ 部分 | 属性注入、图片协议、公式长度、外链 rel |
| B10 | 诊断稳定化 | ⚠️ | 错误码表、文案、severity 规范 |
| B11 | 自引用防护 | ❌ | 模板/文献递归、循环变量 |
| B12 | 数学区边界 | ✅ 已定规则 | `$` 内不解析，需补测试覆盖嵌套 `$` |
| B13 | 表格单元格健壮性 | ⚠️ 脆弱 | 切分时忽略代码片段内的 `\|`；不支持三反引号行内代码；支持 `\|` 转义 |
| B14 | 单文档 `\cite` 的提示 | ⚠️ 只报越界 | 文案应引导到 `[references]` 格（文献只在格层） |

---

## C. 输出目标（typeset 设计落地）

| 编号 | 待实现 | 说明 |
|---|---|---|
| C1 | `targets` 扩展 `web` / `wechat` / `book` | 目前只有 `html` |
| C2 | WeChat emitter | 全内联样式、无 `<style>`、图片绝对 URL、外链转文末 |
| C3 | Theme tokens + 预设 | `presets.web.article` / `presets.wechat.default` / `presets.book.a5` |
| C4 | 能力声明 + fallbacks + warnings | 例如 `math: ['katex','image','text']` |
| C5 | paged 布局 | 分页、页边距、页眉页脚、目录页码、脚注页底 |
| C6 | PDF renderer | 字形度量（fontkit）+ 字体子集 + 绘制指令 |
| C7 | 资源解析器 | `attachment:` / `/media/` / CDN 绝对化 |
| C8 | 公式转图/矢量 | KaTeX → SVG/PNG（无浏览器路径） |
| C9 | Markdown / 纯文本导出 | 可选目标，便于粘贴到第三方平台 |

> 依赖提示：C6 需要 `@pdf-lib/fontkit` 与一份可嵌入的中文字体（之前安装被中止）。

---

## D. 编辑器与集成

| 编号 | 待实现 | 说明 |
|---|---|---|
| D1 | Notebook 接入 v2 | 🟢 公测入口 `/laup-v2`（复用 Notebook 编辑器，预览走 `src/notebook/kernelV2.js`）。**v1 / v2 已彻底独立**：v2 不翻译 v1 写法（`[input:cpp]`、`\varcell`、```code/```sample、`[lifetree]` 直接报错）。内核版本显式落库（`posts.content_kernel` / `post_revisions.content_kernel`，migration 0029），服务端与阅读端优先用它，存量为空时按 `shared/laupKernel.js` 判定。灰度开关 / 双跑对比未做 |
| D2 | 补全改为注册表驱动 | ✅ 已实现 | `commandCompletions` / `environmentCompletions` / `cellCompletions` |
| D3 | 工具栏由 `formatSpec` → 注册表生成 | 避免新增命令要改两处 |
| D4 | 语法高亮 | 基于 token 输出，而不是正则猜 |
| D5 | 错误面板 | 用 `diagnostics.span` 定位到行/列 |
| D6 | `/laup` 编辑器迁移 | 编辑器功能：liveEdit / toggleOps / inlineMap |
| D7 | 并存与回滚 | 保留 v1 开关，出问题可切回 |
| D8 | 补全 / 工具栏按新语法生成 | 从注册表与格声明表自动生成 `[var]`、`[references]`、`[input]`、`[output]` |

---

## E. 迁移与验证

| 编号 | 待实现 | 说明 |
|---|---|---|
| E1 | golden 对比测试 | 同一文档 v1 / v2 结构对照 |
| E2 | 全量语料回归 | `public/notebook-example.laup` 等真实文档 |
| E3 | 旧格式迁移 | `life-pdf-layout/1`、`\references=[ ]` → v2 |
| E4 | 删除 v1 的计划 | 依赖 D1/E1，先并存后替换 |
| E5 | 跨渲染器一致性 | 同一份文档在 v1 / v2 / 预览器下结构一致（用本文档当 fixture） |

---

## F. 文档与发布

| 编号 | 待实现 | 现状 |
|---|---|---|
| F1 | 语言说明书 | ✅ 已完成（随实现更新） |
| F2 | 插件作者 API 文档 | ❌ `defineCommand/Environment/DataBlock/Fence` |
| F3 | 迁移指南 | ❌ 语法对照 + 注意事项 |
| F4 | 版本与 CHANGELOG | ❌ |
| F5 | 独立发布（npm） | ❌ 可选，取决于是否对外开放 |

---

## G. 已明确不做 / 延后

| 项 | 原因 |
|---|---|
| 浏览器端 PDF（printToPDF） | 与「去掉浏览器依赖」目标冲突，仅保留 `scripts/laup-pdf.mjs` 作对照基线 |
| `\raw` 直通 HTML | 安全风险，v2 禁用 |
| `sample` 围栏 / `[input:cpp]` | 放弃：对照卡**只由相邻 `[input]` / `[output]` 格合并渲染**，围栏语言不承担语义 |
| `\references=[ ]` / `\begin{references}` | 移除：参考文献只保留 `[references]` 格一种写法 |
| 复杂 CommonMark 全兼容 | 只对齐到本项目实际使用的子集 |

---

## H. 建议执行顺序

1. **D1**（Notebook 灰度接入）：内核、格层、导出、补全都已就绪；
2. **B1 + B2**（强调规则 + 行内 span）：让错误能定位，避免"看起来能跑但排版错"；
3. **D2**（补全自动生成）：为接入 v2 做准备；
4. **D1**（灰度接入）：真实环境验证；
5. **C1–C4**（web / wechat 目标）：兑现"一份内容多目标"；
6. **C5–C6**（paged + PDF）：最后啃硬骨头。
