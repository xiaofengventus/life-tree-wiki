<script setup>
import { computed } from 'vue'
import { useNotebook } from '../store.js'
import { importNotebookV2 } from '../kernelV2.js'
import { typesetCells } from '../v2doc.js'

const store = useNotebook()

// 每一节 = { title, desc, code(laup 源码) } —— 输出用同一渲染器实时生成
const v2Sections = [
  {
    title: '1. Laup 格：写作与引用',
    desc: '用 Laup 格写正文、Markdown 与公式。用 \\cite{1} 按 1 起始的编号引用文献；引用号显示为下标。首行的 [cpp] / [input] / [output] / [references] 都是 Laup 标记语言（不是代码声明）。',
    code: ['# Laup 示例', '', '这是 **正文**，也可以写公式 $E=mc^2$，或引用文献 \\cite{1}。', '\\cellbreak', '[references]', '第 1 条参考文献'].join('\n'),
  },
  {
    title: '2. Laup 格里的代码展示块',
    desc: '首行写 [cpp]、[python] 等，就是一段只排版、不执行的代码展示块；语言由方括号里的名字决定。相邻的 [input] 与 [output] 会合并成一张对照卡。',
    code: ['[cpp]', 'int main() { return 0; }', '\\cellbreak', '[input]', '2 3', '\\cellbreak', '[output]', '5'].join('\n'),
  },
  {
    title: '3. Markdown 列表、链接与图片',
    desc: '列表支持 - / * / + 与 1. 编号，缩进 ≥ 2 空格自动成为子列表；链接写 [文字](地址)；图片写 ![说明](地址)，独占一段时升级为带图注的块级图，写在文字中间则是行内小图；行尾两个空格是段内硬换行。',
    code: [
      '- 无序项',
      '  - 子项',
      '1. 有序项',
      '',
      '段内换行：行尾留两个空格  ',
      '这一行就会另起：链接见 [示例](https://example.com)。',
    ].join('\n'),
  },
  {
    title: '4. 原生代码格：不写任何声明',
    desc: '代码格（Code）是真正的代码单元格：正文就是代码本身，首行不写任何标记。语言来自项目设置（菜单里的「代码语言」），全文代码格统一使用；发布 / 导出时自动带上语言标记，作者不用管。',
    plain: true,
    code: ['#include <iostream>', '', 'int main() {', '    std::cout << "hello";', '    return 0;', '}'].join('\n'),
  },
]

const rendered = computed(() =>
  v2Sections.map((s) => (s.plain ? s : { ...s, html: typesetCells(s.code).html }))
)

const emit = defineEmits(['close'])

async function openInNotebook() {
  const { cells, codeLang } = importNotebookV2(v2Sections.map((s) => s.code).join('\n\\cellbreak\n'))
  store.applyDraft({ cells, codeLang })
  emit('close')
}

function goBack() {
  emit('close')
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
</script>

<template>
  <div id="help">
    <header id="help-head">
      <button type="button" class="back" title="回到单元格正文（Esc 也可以）" @click="goBack">← 返回正文</button>
      <span class="brand">laup</span><span class="brand-sub">使用手册</span>
      <button type="button" class="load" @click="openInNotebook">▶ 把示例载入 Notebook</button>
    </header>

    <p id="help-intro">
      本页每一段「源码」都是真实的 laup 语法，「输出」由页面内嵌的 laup 渲染器实时生成 ——
      手册本身就是 laup 能力的演示。
    </p>

    <section v-for="s in rendered" :key="s.title" class="doc-item">
      <h2>{{ s.title }}</h2>
      <p class="doc-desc">{{ s.desc }}</p>
      <pre class="doc-code">{{ s.code }}</pre>
      <template v-if="!s.plain">
        <div class="doc-label">输出</div>
        <div class="output doc-out" v-html="s.html"></div>
      </template>
    </section>

    <section class="doc-item">
      <h2>5. 工程资源文件：写在左侧资源管理器里</h2>
      <p class="doc-desc">
        这四份文件按工程生效，不属于任何一格，也不用 \cellbreak。在左侧「资源管理器」里点开就能写，
        停手 400ms 自动保存到本机工程，并立即参与重排。
        theme.css 只应用安全的排版子集：@import、外链字体、position 定位与外链 url() 会被忽略，
        避免主题盖住界面或偷偷加载外部资源。
      </p>
      <pre class="doc-code" v-pre>var.txt        # 全局变量：一行一条 key = value，正文里写 {{version}} 取用
version = 1.0
author = 徐凌

reference.txt  # 参考文献库：一行一条，自动编号 1..N，正文用 \cite{1} / \cite{1-3}
作者. 标题. 期刊, 2024.
作者. 书名. 出版社, 2023.

include.txt    # 依赖包：一行一条 \include&lt;包名&gt; 或 \include"本地路径"
\include&lt;std/plotly-vue&gt;

theme.css      # 样式覆写：CSS，作用到正文的 .laup-* 元素（只影响本工程）
.laup-doc { --laup-border: #d8dee4; }
.laup-h1 { letter-spacing: .04em; }</pre>
    </section>

    <footer id="help-foot">Laup v2 · Laup / Code</footer>
  </div>
</template>

<style scoped>
#help { width: 100%; max-width: 900px; margin: 0 auto; padding: 16px 20px 140px; }
/* 返回按钮跟着页面吸顶：手册再长，也永远看得见出口 */
#help-head {
  position: sticky;
  top: var(--nb-head, 128px);
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  border-bottom: 1px solid #e3e3e3;
  padding: 8px 0 10px;
  background: #fff;
}
#help-head .brand { font-weight: bold; color: #e25303; font-size: 17px; }
#help-head .brand-sub { color: #666; margin-right: 14px; }
#help-head button {
  border: 1px solid #ccc; background: #f7f7f7; border-radius: 3px;
  padding: 4px 12px; font-size: 13px; cursor: pointer; color: #333;
}
#help-head button:hover { background: #ececec; }
#help-head .back { border-color: #b9d2fb; background: #f3f8ff; color: #1a56c4; font-weight: 600; }
#help-head .back:hover { background: #e8f0fe; }
#help-head .load { margin-left: auto; }
#help-intro { color: #666; font-size: 13.5px; background: #f6f9fc; border: 1px solid #dce8f2; border-radius: 4px; padding: 10px 14px; margin: 16px 0; }

.doc-item { margin: 34px 0; }
.doc-item h2 { font-size: 19px; margin: 0 0 6px; }
.doc-desc { color: #555; font-size: 13.5px; line-height: 1.65; margin: 0 0 10px; }

.doc-code {
  background: #f7f7f7; border: 1px solid #e5e5e5; border-left: 3px solid #c9d8e6;
  border-radius: 3px; padding: 10px 12px; font-family: Consolas, Menlo, monospace;
  font-size: 12.8px; line-height: 1.55; overflow-x: auto; margin: 0 0 8px; white-space: pre-wrap;
}
.doc-label { font-size: 11.5px; color: #999; letter-spacing: 2px; margin-bottom: 2px; }
.doc-out { border: 1px dashed #e0e6ec; border-radius: 3px; padding: 10px 14px; background: #fff; }

#help-foot { color: #999; font-size: 12.5px; border-top: 1px solid #e3e3e3; padding-top: 14px; margin-top: 40px; }
#help-foot code { background: #f4f4f4; padding: 1px 5px; border-radius: 2px; }
</style>
