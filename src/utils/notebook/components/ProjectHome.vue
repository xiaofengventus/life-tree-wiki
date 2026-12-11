<script setup>
// 工程首页（/laup-v2 的落地页）。
// 一个工程 = 一份独立的 Laup 文档；进编辑器之前先在这里选工程，
// 不再一进来就接着上次那篇文章。
import { onMounted, ref } from 'vue'
import { useNotebook } from '../store.js'
import { deleteProject, listProjects, renameProject } from '../projects.js'
import { languageOptions } from '@/utils/codeLang.js'
import { ipynbToCells } from '../ipynb.js'
import { importNotebookV2 } from '../kernelV2.js'

const emit = defineEmits(['open', 'create'])
const store = useNotebook()

const projects = ref([])
const error = ref('')
const fileInput = ref(null)
const editingId = ref('')
const editingName = ref('')

const langLabel = (name) =>
  languageOptions().find((o) => o.name === name)?.label || name || 'text'

function refresh() {
  projects.value = listProjects()
}

onMounted(refresh)

function open(id) {
  if (editingId.value) return
  emit('open', id)
}

function remove(project) {
  if (!window.confirm(`删除工程「${project.name}」？本机上的内容会一起删除。`)) return
  deleteProject(project.id)
  refresh()
}

function startRename(project) {
  editingId.value = project.id
  editingName.value = project.name
}

function commitRename() {
  const id = editingId.value
  const name = editingName.value.trim()
  editingId.value = ''
  if (!id || !name) return
  renameProject(id, name)
  refresh()
}

function fmtTime(ts) {
  if (!ts) return '—'
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function onFile(ev) {
  const file = ev.target.files?.[0]
  ev.target.value = ''
  if (!file) return
  error.value = ''
  const reader = new FileReader()
  reader.onload = () => {
    try {
      const baseName = file.name.replace(/\.[^.]+$/, '')
      if (/\.ipynb$/i.test(file.name)) {
        const { cells, lang } = ipynbToCells(reader.result)
        store.newProject({ name: baseName, codeLang: lang || 'python', cells })
      } else if (/\.lanb$/i.test(file.name)) {
        store.importLanb(reader.result)
        if (!store.projectName) store.setProjectName(baseName)
      } else {
        const { cells, codeLang } = importNotebookV2(String(reader.result))
        store.newProject({ name: baseName, codeLang: codeLang || 'python', cells })
      }
      refresh()
      if (store.projectId) emit('open', store.projectId)
    } catch (e) {
      error.value = `导入失败：${e?.message || e}`
    }
  }
  reader.readAsText(file)
}
</script>

<template>
  <section class="project-home">
    <header class="ph-head">
      <div class="ph-title">
        <h1>工程</h1>
        <p>每份工程是一篇独立的 Laup 文档：正文格、代码格与运行输出都在里面。</p>
      </div>
      <div class="ph-actions">
        <button type="button" class="primary" @click="emit('create')">＋ 新建工程</button>
        <button type="button" @click="fileInput.click()">导入文件</button>
        <RouterLink class="ph-link" to="/drafts">📂 草稿箱</RouterLink>
      </div>
      <input
        ref="fileInput"
        type="file"
        accept=".laup,.lanb,.ipynb,application/json"
        style="display: none"
        @change="onFile"
      />
    </header>

    <p v-if="error" class="ph-error">{{ error }}</p>

    <div v-if="projects.length" class="ph-grid">
      <article
        v-for="p in projects"
        :key="p.id"
        class="ph-card"
        :class="{ 'is-editing': editingId === p.id }"
        @click="open(p.id)"
      >
        <div class="ph-card-top">
          <input
            v-if="editingId === p.id"
            v-model="editingName"
            class="ph-rename"
            maxlength="120"
            @click.stop
            @keydown.enter.prevent="commitRename"
            @keydown.esc.prevent="editingId = ''"
            @blur="commitRename"
          />
          <h2 v-else class="ph-name" :title="p.name">{{ p.name }}</h2>
          <span class="ph-lang">{{ langLabel(p.codeLang) }}</span>
        </div>
        <p class="ph-meta">{{ p.cellCount }} 格 · 更新于 {{ fmtTime(p.updatedAt) }}</p>
        <div class="ph-card-actions" @click.stop>
          <button type="button" @click="startRename(p)">重命名</button>
          <button type="button" class="danger" @click="remove(p)">删除</button>
        </div>
      </article>
    </div>

    <div v-else class="ph-empty">
      <p class="ph-empty-title">还没有工程</p>
      <p>新建一份工程，或把 .laup / .lanb / .ipynb 文件导进来。</p>
      <button type="button" class="primary" @click="emit('create')">＋ 新建工程</button>
    </div>
  </section>
</template>

<style scoped>
.project-home {
  flex: 0 0 100%;
  width: 100%;
  max-width: 1040px;
  margin: 0 auto;
  padding: 26px 22px 64px;
  box-sizing: border-box;
  font: 13.5px/1.6 system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
  color: #1f2328;
}
.ph-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding-bottom: 14px;
  border-bottom: 1px solid #e6e8eb;
}
.ph-title h1 {
  margin: 0 0 4px;
  font-size: 22px;
  font-weight: 600;
  letter-spacing: .5px;
}
.ph-title p { margin: 0; color: #6b7280; font-size: 12.5px; }
.ph-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.ph-actions button {
  border: 1px solid #d5d8dc; background: #fff; color: #333;
  border-radius: 6px; padding: 6px 14px; font-size: 13px; cursor: pointer;
}
.ph-actions button:hover { border-color: #1f6feb; color: #1f6feb; }
.ph-actions button.primary { border-color: #1f6feb; background: #1f6feb; color: #fff; font-weight: 600; }
.ph-actions button.primary:hover { background: #1a5fd0; color: #fff; }
.ph-link {
  color: #555; text-decoration: none; font-size: 12.5px;
  border: 1px solid #d5d8dc; border-radius: 6px; padding: 6px 12px;
}
.ph-link:hover { border-color: #1f6feb; color: #1f6feb; }
.ph-error {
  margin: 14px 0 0; padding: 6px 10px; border-radius: 5px;
  background: #fdf3f3; border: 1px solid #eec7c7; color: #b42424; font-size: 12.5px;
}
.ph-grid {
  margin-top: 18px;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(248px, 1fr));
  gap: 14px;
}
.ph-card {
  position: relative;
  display: flex; flex-direction: column; gap: 8px;
  padding: 14px 16px 12px;
  border: 1px solid #e3e6ea; border-radius: 10px; background: #fff;
  cursor: pointer; transition: border-color .15s, box-shadow .15s, transform .15s;
}
.ph-card:hover {
  border-color: #b9d2fb;
  box-shadow: 0 4px 14px rgba(31, 111, 235, .10);
  transform: translateY(-1px);
}
.ph-card.is-editing { cursor: default; }
.ph-card-top { display: flex; align-items: center; gap: 8px; min-height: 24px; }
.ph-name {
  margin: 0; font-size: 14.5px; font-weight: 600; line-height: 1.45;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ph-lang {
  flex: none; margin-left: auto;
  padding: 0 8px; border-radius: 999px;
  background: #f1f4f8; color: #57606a; font-size: 11.5px; line-height: 1.8;
}
.ph-rename {
  flex: 1; min-width: 0;
  border: 1px solid #1f6feb; border-radius: 4px;
  padding: 2px 6px; font-size: 14px;
}
.ph-rename:focus { outline: none; }
.ph-meta { margin: 0; color: #8a919a; font-size: 12px; }
.ph-card-actions {
  display: flex; gap: 8px; margin-top: 2px;
  opacity: 0; transition: opacity .15s;
}
.ph-card:hover .ph-card-actions { opacity: 1; }
.ph-card-actions button {
  border: none; background: none; padding: 0;
  color: #6b7280; font-size: 12px; cursor: pointer;
}
.ph-card-actions button:hover { color: #1f6feb; }
.ph-card-actions button.danger:hover { color: #c62828; }
.ph-empty {
  margin-top: 48px; text-align: center; color: #6b7280;
}
.ph-empty-title { font-size: 15px; font-weight: 600; color: #1f2328; margin: 0 0 6px; }
.ph-empty p { margin: 0 0 14px; font-size: 12.5px; }
.ph-empty button {
  border: 1px solid #1f6feb; background: #1f6feb; color: #fff;
  border-radius: 6px; padding: 7px 18px; font-size: 13px; font-weight: 600; cursor: pointer;
}
</style>
