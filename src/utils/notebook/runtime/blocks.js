// 运行输出在「发布 / 阅读」两侧的公共形态。
//
// 编辑器里的 rtHtml 是一段 HTML（`.rt-out` 里塞 pre/img）；发布时把它拆成结构化块
// （纯文本 + 图片 URL），服务端只存这种块，不开 HTML 通道；阅读时再按同一套模板拼回
// 同样的 class，这样读者看到的样式和作者格子里的一模一样。
//
// 这里的函数不 import renderer，避免 renderer ↔ runtime 循环依赖。

const esc = (text) => String(text ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escAttr = (text) => esc(text).replace(/"/g, '&quot;')

/** 结构化块 → 输出 HTML（与 runtime/render.js 的 OutputCollector 同款结构）。 */
export function runtimeBlocksHtml(blocks) {
  const body = (Array.isArray(blocks) ? blocks : []).map((block) => {
    if (!block || typeof block !== 'object') return ''
    if (block.type === 'stream') {
      const cls = block.name === 'stderr' ? ' is-stderr' : ''
      return `<pre class="rt-stream${cls}">${esc(block.text)}</pre>`
    }
    if (block.type === 'error') return `<pre class="error-out rt-error">${esc(block.text)}</pre>`
    if (block.type === 'text') return `<pre class="rt-text">${esc(block.text)}</pre>`
    if (block.type === 'image' && block.src) {
      return `<img class="rt-img" src="${escAttr(block.src)}" alt="内核输出图片">`
    }
    return ''
  }).join('')
  return body ? `<div class="rt-out">${body}</div>` : ''
}

/**
 * 编辑器里的输出 HTML → 结构化块（发布用）。
 * 富 HTML 输出（DataFrame 表格等）降级成纯文本：服务端不接受任意 HTML。
 */
export function blocksFromRuntimeHtml(html) {
  if (typeof document === 'undefined') return []
  const holder = document.createElement('div')
  holder.innerHTML = String(html || '')
  const blocks = []
  for (const el of holder.querySelectorAll('.rt-out > *')) {
    if (el.matches('pre.rt-stream')) {
      blocks.push({
        type: 'stream',
        name: el.classList.contains('is-stderr') ? 'stderr' : 'stdout',
        text: el.textContent || '',
      })
    } else if (el.matches('pre.rt-error, pre.error-out')) {
      blocks.push({ type: 'error', text: el.textContent || '' })
    } else if (el.tagName === 'IMG') {
      const src = el.getAttribute('src') || ''
      if (src) blocks.push({ type: 'image', src })
    } else if (el.matches('pre.rt-text') || el.matches('.rt-html')) {
      blocks.push({ type: 'text', text: el.textContent || '' })
    } else {
      const text = (el.textContent || '').trim()
      if (text) blocks.push({ type: 'text', text })
    }
  }
  return blocks.filter((block) => block.type !== 'text' || block.text.trim())
}
