#!/usr/bin/env node
/**
 * Laup v2 → LaTeX → PDF（命令行）
 *
 * 用法：
 *   node scripts/laup-latex.mjs <input.laup> [输出目录] [选项]
 *
 * 选项：
 *   --title <文字>      文档标题（缺省取第一个一级标题）
 *   --author <文字>     作者
 *   --no-title          不输出标题页
 *   --main <字体名>     正文中文字体（默认 Source Han Serif SC）
 *   --sans <字体名>     无衬线字体（默认 Source Han Sans SC）
 *   --mono <字体名>     等宽字体（默认 JetBrains Mono）
 *   --tex-only          只生成 main.tex 和图片，不调用 xelatex
 *
 * 产物：
 *   <输出目录>/main.tex
 *   <输出目录>/figures/*        文档里的图片
 *   <输出目录>/main.pdf         xelatex 编译结果（有 xelatex 时）
 *
 * 需要的环境（编译 PDF 时）：
 *   - xelatex（TeX Live 或 MiKTeX，需包含 ctex / xecjk / fontspec 等宏包）
 *   - 已安装上面指定的字体（Windows 下装上思源宋体 / 思源黑体即可）
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { typesetLatex } from '../src/laup2/plugins/latex/index.js'

function parseArgs(argv) {
  const opts = { positional: [], fonts: {}, texOnly: false, titlePage: true }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    if (arg === '--title') opts.title = argv[++i]
    else if (arg === '--author') opts.author = argv[++i]
    else if (arg === '--no-title') opts.titlePage = false
    else if (arg === '--main') opts.fonts.main = argv[++i]
    else if (arg === '--sans') opts.fonts.sans = argv[++i]
    else if (arg === '--mono') opts.fonts.mono = argv[++i]
    else if (arg === '--tex-only') opts.texOnly = true
    else if (arg.startsWith('--')) throw new Error(`未知选项：${arg}`)
    else opts.positional.push(arg)
  }
  return opts
}

function hasCommand(cmd) {
  const probe = spawnSync(cmd, ['--version'], { encoding: 'utf8' })
  return probe.status === 0
}

async function writeAssets(assets, outDir) {
  for (const asset of assets) {
    const target = path.join(outDir, asset.path)
    await mkdir(path.dirname(target), { recursive: true })
    if (asset.base64) {
      await writeFile(target, Buffer.from(asset.base64, 'base64'))
    } else if (asset.url) {
      const res = await fetch(asset.url)
      if (!res.ok) throw new Error(`图片下载失败：${asset.url} (${res.status})`)
      await writeFile(target, Buffer.from(await res.arrayBuffer()))
    }
  }
}

function runXelatex(outDir) {
  // 目录、交叉引用需要至少跑两遍
  for (let pass = 1; pass <= 2; pass += 1) {
    const result = spawnSync(
      'xelatex',
      ['-interaction=nonstopmode', '-halt-on-error', 'main.tex'],
      { cwd: outDir, encoding: 'utf8' },
    )
    if (result.status !== 0) {
      const tail = (result.stdout || '').split('\n').slice(-40).join('\n')
      throw new Error(`xelatex 第 ${pass} 遍失败，日志末尾：\n${tail}\n完整日志见 ${path.join(outDir, 'main.log')}`)
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2))
  const input = opts.positional[0]
  if (!input) {
    console.error('用法：node scripts/laup-latex.mjs <input.laup> [输出目录] [选项]')
    process.exit(2)
  }
  const outDir = opts.positional[1] || input.replace(/\.laup$/i, '') + '-latex'

  const source = await readFile(input, 'utf8')
  const { tex, assets, diagnostics } = typesetLatex(source, {
    title: opts.title,
    author: opts.author,
    titlePage: opts.titlePage,
    fonts: opts.fonts,
  })

  await mkdir(outDir, { recursive: true })
  await writeFile(path.join(outDir, 'main.tex'), tex, 'utf8')
  await writeAssets(assets, outDir)

  console.log(`已生成 ${path.resolve(outDir, 'main.tex')}`)
  console.log(`  图片：${assets.length} 张`)
  for (const d of diagnostics) {
    console.log(`  [${d.level || 'warning'}] ${d.message || String(d)}`)
  }

  if (opts.texOnly) return

  if (!hasCommand('xelatex')) {
    console.log('未找到 xelatex，已停在 .tex 这一步。安装 TeX Live / MiKTeX 后重跑，或加 --tex-only 忽略此提示。')
    return
  }

  runXelatex(outDir)
  const pdfPath = path.join(outDir, 'main.pdf')
  console.log(`已生成 ${path.resolve(pdfPath)}`)
}

main().catch((error) => {
  console.error(error.message || error)
  process.exit(1)
})
