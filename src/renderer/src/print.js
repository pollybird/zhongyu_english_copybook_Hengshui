import { buildPages, renderPage, ensureFont, pageSize, renderScale } from './engine/index.js'
import { createT, isZhLocale } from '../../shared/i18n.js'

// 隐藏渲染窗口无可见界面，仅同步文档标题语言；同时记录界面语言用于页码文案
let uiLang = 'zh'
window.api.getLocale().then((locale) => {
  uiLang = isZhLocale(locale) ? 'zh' : 'en'
  document.title = createT(locale)('print.title')
})

/**
 * 打印渲染窗口：
 * 接收主进程转发的 { lang, settings } -> 按对应引擎渲染所有页 -> 通知主进程（printToPDF / print）
 */

// 打印采用 192DPI（2x），保证印刷清晰
const PRINT_DPR = 2

window.api.onPrintData(async (data) => {
  try {
    const lang = data && data.lang === 'cn' ? 'cn' : 'en'
    const settings = (data && data.settings) || {}
    await ensureFont(lang, settings)
    await document.fonts.ready

    const pages = buildPages(lang, settings)
    const { width, height } = pageSize(lang)
    const container = document.getElementById('pages')
    container.innerHTML = ''

    for (let i = 0; i < pages.length; i++) {
      const pageDiv = document.createElement('div')
      pageDiv.className = 'pdf-page'
      const canvas = document.createElement('canvas')
      const scale = renderScale(lang, PRINT_DPR)
      canvas.width = width * scale
      canvas.height = height * scale
      const ctx = canvas.getContext('2d')
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      renderPage(lang, ctx, pages[i], settings, i, pages.length, uiLang)
      pageDiv.appendChild(canvas)
      container.appendChild(pageDiv)
    }

    // 等待两帧，确保布局与光栅化完成
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    )
    await document.fonts.ready

    window.api.printRendered()
  } catch (err) {
    console.error('PDF 页面渲染失败', err)
    // 上报主进程，避免其一直等待 print:rendered 直到超时
    window.api.printError(err && err.message ? err.message : String(err))
  }
})
