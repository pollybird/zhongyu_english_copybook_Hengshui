import { buildPages, renderPage, ensureFont, pageSize } from './engine/index.js'
import { createT } from '../../shared/i18n.js'

// 隐藏渲染窗口无可见界面，仅同步文档标题语言
window.api.getLocale().then((locale) => {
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
      canvas.width = width * PRINT_DPR
      canvas.height = height * PRINT_DPR
      const ctx = canvas.getContext('2d')
      ctx.setTransform(PRINT_DPR, 0, 0, PRINT_DPR, 0, 0)
      renderPage(lang, ctx, pages[i], settings, i, pages.length)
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
