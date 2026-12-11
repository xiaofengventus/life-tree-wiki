// Notebook → 站点文章的提交链路。
//
// ── 与旧版 /laup 写作页同一条发布管道
//   服务端（server/laup.js + functions/api/posts）只收 **Laup 源码**
//   （contentFormat: 'laup'），由站内置的 Laup 渲染器在服务端重渲 + 白名单自检，
//   入库 HTML 100% 由 Laup 产出；展示走 WikiPostDetail（wiki-detail 样式）。
//
// ── 图片：格附件 → 站点媒体库
//   Notebook 的粘贴/上传图片以 data URL 存在格附件里；站点的发布通道不允许 data:
//   图（server/laup.js 的 assertSafeUrls 会 400）。所以提交前把每个 data URL
//   上传到 POST /api/media（requireUser），换成 /media/<hash> 的站内 URL。
//   复用站点的 prepareImageBlob（压缩到 ≤1.8MB / 最长边 1920）与 uploadPreparedImage。

import { createPost, updatePost } from '@/services/posts'
import { prepareImageBlob, uploadPreparedImage } from '@/utils/mediaImages'
import { blocksFromRuntimeHtml } from './runtime/blocks.js'
import { parseReferenceTxt, parseVarTxt } from '@/laupv2/semantic.js'

// 比 mediaImages.js 的 DATA_IMAGE_PATTERN 宽：GIF/SVG 附件也收（GIF 会被压成静态 WebP）
const DATA_URL_RE = /^data:image\/(?:png|jpe?g|gif|webp|svg\+xml);base64,/i

function dataUrlToBlob(dataUrl) {
  const value = String(dataUrl || '')
  if (!DATA_URL_RE.test(value)) throw new Error('只支持把 PNG / JPG / WebP / GIF / SVG 图片提交为文章配图')
  const comma = value.indexOf(',')
  const mimeType = value.slice(5, value.indexOf(';', 5)).toLowerCase()
  const binary = atob(value.slice(comma + 1))
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
  return new Blob([bytes], { type: mimeType })
}

function collectAttachmentUrls(cells) {
  const urls = new Set()
  for (const c of cells) {
    for (const v of Object.values(c.attachments || {})) {
      if (DATA_URL_RE.test(String(v))) urls.add(v)
    }
  }
  return [...urls]
}

/**
 * 工程资源文件只存在本机，服务器收到的是一篇 .laup。
 * 所以提交前把 var / reference / include 内联进源码，发布后与编辑器里看到的一致：
 *   · include.txt → 文档头部 \include 行
 *   · reference.txt → 文首补一个 [references] 格（编号仍从 1 开始）
 *   · var.txt → 直接把 {{key}} 换成值（服务器没有 var.txt 可读）
 * theme.css 不进源码：阅读页样式统一，不跟随工程。
 */
function composePublishedContent(content, resources) {
  if (!resources) return content
  let source = String(content || '')

  const varMap = parseVarTxt(resources.varTxt || '')
  if (varMap.size) {
    source = source.replace(/\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g, (all, name) => (
      varMap.has(name) ? String(varMap.get(name)) : all
    ))
  }

  const includes = String(resources.includeTxt || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#') && !line.startsWith('%'))
  const refs = parseReferenceTxt(resources.referenceTxt || '')

  if (!includes.length && !refs.length) return source

  const head = [...includes]
  if (refs.length) head.push(`[references]\n${refs.join('\n')}`)
  return `${head.join('\n\n')}\n\n\\cellbreak\n\n${source}`
}

/**
 * 提交 Notebook 为站内文章。
 * @param cells    Notebook 格数组（store.cells）
 * @param scope    变量作用域（store.scope）
 * @param meta     { title, author, tags, type, license, visibility, codeLang }
 * @param user     已登录用户（userStore.user），用于 creatorUid / 作者回退
 * @param onStep   (done, total, stage) 进度回调；stage: 'upload' | 'submit'
 * @param edit     编辑已发布文章时传 { id, version }（乐观锁版本号，PUT /api/posts/:id）；
 *                 null = 新建文章
 * @returns 保存后的文章对象（含 uid/title/visibility）
 */
export async function publishNotebook(cells, scope, meta, user, onStep = () => {}, edit = null) {
  // ① 附件上传（唯一化：同一张图只传一次）
  const urls = collectAttachmentUrls(cells)
  const urlMap = new Map()
  for (let i = 0; i < urls.length; i++) {
    onStep(i, urls.length, 'upload')
    const prepared = await prepareImageBlob(dataUrlToBlob(urls[i]), { allowSvg: true })
    const image = await uploadPreparedImage(prepared)
    urlMap.set(urls[i], image.url)
  }
  onStep(urls.length, urls.length, 'upload')

  // ①.5 运行输出：代码格的执行结果随文章一起存（结构化块，不是 HTML）
  //   文本 / 报错原样带走；图片必须先传媒体库，服务端只认 /media/<hash>
  const codeOutputs = []
  for (const cell of cells) {
    if (cell.type !== 'code') continue
    codeOutputs.push(blocksFromRuntimeHtml(cell.rtHtml))
  }
  const runtimeImages = codeOutputs.flat().filter((block) => block.type === 'image')
  const uploaded = new Map()
  for (let i = 0; i < runtimeImages.length; i++) {
    const block = runtimeImages[i]
    if (!DATA_URL_RE.test(block.src)) continue
    onStep(i, runtimeImages.length, 'upload')
    let url = uploaded.get(block.src)
    if (!url) {
      const prepared = await prepareImageBlob(dataUrlToBlob(block.src), { allowSvg: true })
      url = (await uploadPreparedImage(prepared)).url
      uploaded.set(block.src, url)
    }
    block.src = url
  }
  onStep(runtimeImages.length, runtimeImages.length, 'upload')

  // ② 导出 Laup 源码（附件 data URL → /media/<hash>）
  onStep(0, 1, 'submit')
  // 原生代码格在文档里写成 `%%语言`，语言取项目设置
  const exported = (await import('./kernelV2.js')).exportNotebookV2(cells, urlMap, meta.codeLang)
  // 工程资源（var / reference / include）内联进源码，发布页与编辑器看到的一致
  const content = composePublishedContent(exported, meta.resources)
  if (!content.replace(/import\s+"laup"|\s/g, '')) {
    const err = new Error('正文为空：至少写一个 laup 格再提交')
    err.code = 'EMPTY_CONTENT'
    throw err
  }

  // ③ payload 与旧版 laup 写作页逐字段对齐
  const now = new Date().toISOString()
  const payload = {
    id: edit?.id || null,
    version: edit?.version || 1,
    title: meta.title.trim(),
    author: meta.author.trim() || user?.display_name || user?.nickname || '',
    creatorUid: user?.uid || null,
    content,
    contentFormat: 'laup',
    // 内核版本显式落库：阅读端/服务端不必再猜是 v1 还是 v2
    contentKernel: 'v2',
    // 运行输出已经写进源码（[code . output] 格），不再走侧车字段；
    // 两边都存会让阅读页把同一段输出渲染两遍。
    contentRuntime: null,
    tags: meta.tags,
    type: meta.type,
    license: meta.license,
    visibility: meta.visibility,
    changeNote: meta.changeNote || (edit ? '更新文章' : '创建文章'),
    submittedAt: now,
    updatedAt: now,
    revisionCount: 1,
    isMinorChange: false,
    minorChangeNote: '',
  }
  const saved = edit
    ? await updatePost(edit.id, payload)
    : await createPost(payload)
  onStep(1, 1, 'submit')
  return saved
}
