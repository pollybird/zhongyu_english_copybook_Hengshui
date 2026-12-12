/**
 * 渲染引擎调度：按字帖语言（'en' / 'cn'）选择英文或中文引擎
 *
 * 两套引擎的排版/渲染接口一致（buildPages / renderPage / drawPageToCanvas），
 * 只有页面坐标系与字体来源不同：
 *  - 英文：800 x 1131，内置两款 woff2 字体
 *  - 中文：595 x 842，系统字体（font_name 为字体族名）
 */

import * as enEngine from './en/copybook.js'
import * as cnEngine from './cn/copybook.js'
import { FONT_FOUNTAIN_PEN, FONT_GEL_PEN } from './en/zyecb-format.js'

const ENGINES = { en: enEngine, cn: cnEngine }

export function engineFor(lang) {
  return ENGINES[lang === 'cn' ? 'cn' : 'en']
}

/** 页面像素尺寸（未乘 dpr） */
export function pageSize(lang) {
  const engine = engineFor(lang)
  return { width: engine.PAGE_W, height: engine.PAGE_H }
}

export function buildPages(lang, settings) {
  return engineFor(lang).buildPages(settings)
}

export function renderPage(lang, ctx, rows, settings, pageIndex, totalPages) {
  engineFor(lang).renderPage(ctx, rows, settings, pageIndex, totalPages)
}

/** 排版 + 渲染某一页到 canvas（传入 pages 可复用已排版结果） */
export function drawPageToCanvas(lang, canvas, settings, pageIndex, dpr = 1, pages = null) {
  const engine = engineFor(lang)
  const allPages = pages || engine.buildPages(settings)
  const total = allPages.length
  const safeIndex = Math.min(Math.max(0, pageIndex), total - 1)
  canvas.width = engine.PAGE_W * dpr
  canvas.height = engine.PAGE_H * dpr
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  engine.renderPage(ctx, allPages[safeIndex], settings, safeIndex, total)
  return { totalPages: total, pageIndex: safeIndex }
}

/** 预加载内置字体（英文模式），保证排版度量使用字体本身而非回退字体 */
export async function ensureBuiltinFonts() {
  await Promise.all(
    [FONT_FOUNTAIN_PEN, FONT_GEL_PEN].flatMap((token) => {
      const family = enEngine.fontFamilyName({ font_family: token })
      return [document.fonts.load(`24px "${family}"`), document.fonts.load(`bold 24px "${family}"`)]
    })
  )
}

/**
 * 预加载当前页面实际使用的字体。
 * 中文工程使用系统字体族名，字体不存在时 document.fonts.load 返回空数组，不会抛错，
 * 绘制时交由浏览器回退，不阻塞排版。
 */
export async function ensureFont(lang, settings) {
  if (lang !== 'cn') {
    const family = enEngine.fontFamilyName(settings)
    await Promise.all([
      document.fonts.load(`24px "${family}"`),
      document.fonts.load(`bold 24px "${family}"`)
    ])
    return
  }
  const family = String(settings.font_name || '').replace(/"/g, '')
  if (!family) return
  const size = Math.max(1, Number(settings.font_size) || 24)
  try {
    await document.fonts.load(`${size}px "${family}"`)
  } catch {
    // 字体名非法或系统不支持：忽略，绘制时回退
  }
}
