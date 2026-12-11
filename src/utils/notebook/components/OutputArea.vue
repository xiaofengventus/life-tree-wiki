<script setup>
import { watch, nextTick, ref, computed } from 'vue'
import { renderMathIn } from '../mathRender.js'
import { RUNTIME_MARK } from '../runtime/render.js'

const props = defineProps({ cell: { type: Object, required: true } })
const root = ref(null)

// 代码预览和运行输出分开两块：代码在上面、输出在下面，
// 各占各的位置，输出不再被塞进代码块那一坨里。
const parts = computed(() => {
  const html = String(props.cell.outputHtml || '')
  const at = html.indexOf(RUNTIME_MARK)
  if (at < 0) return { preview: html, runtime: '' }
  return {
    preview: html.slice(0, at),
    runtime: html.slice(at + RUNTIME_MARK.length),
  }
})

// 公式与纸面走同一个排版入口（mathRender.js），保证左右两边排出来一致
watch(() => props.cell.outputHtml, () => nextTick(() => renderMathIn(root.value)), { immediate: true, flush: 'post' })
</script>

<template>
  <!-- laup-doc：让 v2.1 样式表里的作用域变量（字体 / 颜色 / 行高）落到结果上。
       nb-theme：工程 theme.css 的作用域锚点（只命中正文，不影响页面其它部分）。
       kernelV2 会把 <article class="laup-doc"> 外壳剥掉，所以这里补回这个类。 -->
  <div ref="root" class="output laup-doc nb-theme">
    <div v-if="parts.preview" class="output-preview" v-html="parts.preview"></div>
    <div v-if="parts.runtime" class="output-runtime" v-html="parts.runtime"></div>
  </div>
</template>
