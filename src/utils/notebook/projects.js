/**
 * 工程的本地登记表（localStorage）。
 *
 * 一个「工程」= 名称 + 代码语言 + 全部单元格。Notebook 打开时先看工程列表，
 * 不再自动接着上一篇 —— 这样进来的是工作台，而不是上次那篇文章。
 */

const KEY = 'laup2-projects'

/** v2.1 单文档时代的老键：只在新登记表为空时迁移一次 */
const LEGACY_KEY = 'laup2-beta-notebook'

const DEFAULT_NAME = '未命名工程'

function readAll() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(data) ? data.filter((item) => item && item.id) : []
  } catch {
    return []
  }
}

function writeAll(list) {
  localStorage.setItem(KEY, JSON.stringify(list))
}

export function newProjectId() {
  return `proj-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
}

/** 列表卡片只要轻量信息，不把整份单元格（含 base64 图片）带进视图层 */
export function toSummary(record) {
  return {
    id: record.id,
    name: record.name || DEFAULT_NAME,
    codeLang: record.codeLang || 'python',
    cellCount: Array.isArray(record.cells) ? record.cells.length : 0,
    createdAt: record.createdAt || 0,
    updatedAt: record.updatedAt || 0,
  }
}

/**
 * 把 v2.1 单文档时代存下的那一份快照迁成工程。
 * 只在新登记表为空时执行，老键本身保留不动。
 */
export function migrateLegacyProject() {
  if (readAll().length) return false
  let legacy = null
  try {
    legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) || 'null')
  } catch {
    legacy = null
  }
  if (!Array.isArray(legacy?.cells) || !legacy.cells.length) return false

  const now = Date.now()
  writeAll([{
    id: newProjectId(),
    name: String(legacy.projectName || '').trim() || '我的 Laup 工程',
    codeLang: legacy.codeLang || 'python',
    cells: legacy.cells,
    execCounter: legacy.execCounter || 0,
    createdAt: now,
    updatedAt: now,
  }])
  return true
}

/** 工程列表：最近改过的排在前面 */
export function listProjects() {
  migrateLegacyProject()
  return readAll()
    .map(toSummary)
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
}

export function getProject(id) {
  if (!id) return null
  return readAll().find((item) => item.id === id) || null
}

/**
 * 写入（覆盖或新增）一份工程。
 * @param {{ id: string, name?: string, codeLang?: string, cells?: object[], execCounter?: number }} record
 * @returns {boolean} 是否写入成功（配额爆了返回 false，由调用方降级）
 */
export function saveProject(record) {
  if (!record?.id) return false
  const list = readAll()
  const idx = list.findIndex((item) => item.id === record.id)
  const prev = idx >= 0 ? list[idx] : {}
  const now = Date.now()
  const next = {
    ...prev,
    ...record,
    name: String(record.name ?? prev.name ?? '').trim() || DEFAULT_NAME,
    resources: record.resources ?? prev.resources ?? {},
    createdAt: prev.createdAt || now,
    updatedAt: now,
  }
  if (idx >= 0) list[idx] = next
  else list.unshift(next)
  try {
    writeAll(list)
    return true
  } catch {
    return false
  }
}

export function deleteProject(id) {
  writeAll(readAll().filter((item) => item.id !== id))
}

export function renameProject(id, name) {
  const record = getProject(id)
  if (!record) return
  saveProject({ ...record, name })
}
