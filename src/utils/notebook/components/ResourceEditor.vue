<script setup>
// 工程资源文件编辑器：var.txt / reference.txt / include.txt / theme.css
// 抽屉里点开一个文件，正文区就换成它；改动 400ms 防抖后写回工程并重排。
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useNotebook } from '../store.js'
import { RESOURCE_FILES, countEntries, themeCssWarnings } from '../resources.js'

const props = defineProps({ fileKey: { type: String, required: true } })
const emit = defineEmits(['close'])
const store = useNotebook()

const key = ref(props.fileKey)
const draft = ref(store.resources[key.value] || '')
const dirty = ref(false)

const file = computed(() => RESOURCE_FILES.find((f) => f.key === key.value) || RESOURCE_FILES[0])
const lines = computed(() => draft.value.split('\n').length)
const entries = computed(() => countEntries(draft.value))
const footLeft = computed(() => (
  file.value.key === 'themeCss'
    ? `${draft.value.length} 字符 · ${lines.value} 行`
    : `${entries.value} 条有效行 · 共 ${lines.value} 行`
))
const stateText = computed(() => (dirty.value ? '未保存的改动…' : '已自动保存'))
// 主题里的不安全写法只提示、不改原文；渲染时会按安全子集过滤
const warnings = computed(() => (
  file.value.key === 'themeCss' ? themeCssWarnings(draft.value) : []
))

let timer = 0

function flush() {
  if (!timer) return
  clearTimeout(timer)
  timer = 0
  dirty.value = false
  store.setResource(key.value, draft.value)
}

function onInput() {
  dirty.value = true
  clearTimeout(timer)
  timer = setTimeout(flush, 400)
}

// 换文件：先把上一份存了，再载入新的
watch(() => props.fileKey, (next) => {
  flush()
  key.value = next
  draft.value = store.resources[next] || ''
  dirty.value = false
})

// 工程被换掉 / 导入快照：外部值同步进来
watch(() => store.resources[key.value], (next) => {
  if (!timer && next !== draft.value) draft.value = next || ''
})

onBeforeUnmount(flush)
</script>

<template>
  <section class="nb-file-editor">
    <header class="nb-fe-head">
      <button type="button" class="nb-fe-back" title="回到单元格正文" @click="emit('close')">← 正文</button>
      <div class="nb-fe-title">
        <b>{{ file.path }}</b><span>{{ file.label }}</span>
      </div>
      <span class="nb-fe-state">{{ stateText }}</span>
    </header>

    <p class="nb-fe-hint">{{ file.hint }}</p>
    <p v-if="warnings.length" class="nb-fe-warn">
      以下写法会被忽略（主题只应用安全的排版样式）：{{ warnings.join('、') }}
    </p>

    <textarea
      v-model="draft"
      class="nb-fe-text"
      spellcheck="false"
      :placeholder="file.placeholder"
      @input="onInput"
      @blur="flush"
    />

    <footer class="nb-fe-foot">
      <span>{{ footLeft }}</span>
      <span>改动自动保存到本机工程，并立即参与渲染</span>
    </footer>
  </section>
</template>
