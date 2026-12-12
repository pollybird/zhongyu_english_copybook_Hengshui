import './styles.css'
import { buildPages, drawPageToCanvas, ensureBuiltinFonts, ensureFont } from './engine/index.js'
import { defaultSettings, parseProject, serializeProject } from './engine/project-format.js'
import { showAlert, showQuestion, showPrompt, showTextPage, setModalI18n } from './modals.js'
import { initUpdateUI, setUpdateI18n } from './update-ui.js'
import { createT, getLang, getDefaultDocs } from '../../shared/i18n.js'
import agreementZh from './assets/agreement.txt?raw'
import agreementEn from './assets/agreement.en.txt?raw'

// 界面语言：启动时从主进程取系统 locale（zh* 中文，其余英文兜底）
let lang = 'zh'
let t = (key) => key
// 两种字帖的文档默认内容（标题、头部字段），随界面语言
let docDefaults = { en: {}, cn: {} }

// ---------------- DOM ----------------
const $ = (id) => document.getElementById(id)
const els = {
  tabs: $('tabs'),
  newTab: $('btn-new-tab'),
  langSwitch: $('lang-switch'),
  text: $('inp-text'),
  // 英文
  fontSize: $('inp-font-size'),
  spacing: $('inp-spacing'),
  posX: $('inp-x'),
  posY: $('inp-y'),
  lineColor: $('inp-line-color'),
  traceColor: $('inp-trace-color'),
  fontFamily: $('inp-font-family'),
  lineType: $('inp-line-type'),
  mode: $('inp-mode'),
  pageNumber: $('inp-page-number'),
  addHeader: $('btn-add-header'),
  removeHeader: $('btn-remove-header'),
  headerList: $('header-list'),
  // 中文
  cnFontName: $('cn-font-name'),
  cnFontSize: $('cn-font-size'),
  cnOffsetX: $('cn-offset-x'),
  cnOffsetY: $('cn-offset-y'),
  cnLineColor: $('cn-line-color'),
  cnTraceColor: $('cn-trace-color'),
  cnGridType: $('cn-grid-type'),
  cnMode: $('cn-mode'),
  cnFields: [$('cn-field-0'), $('cn-field-1'), $('cn-field-2')],
  cnPageFormat: $('cn-page-format'),
  cnPagePosition: $('cn-page-position'),
  // 公共
  title: $('inp-title'),
  ocr: $('btn-ocr'),
  ocrLang: $('ocr-lang'),
  ocrStatus: $('ocr-status'),
  prev: $('btn-prev'),
  next: $('btn-next'),
  pageLabel: $('page-label'),
  exportPdf: $('btn-export'),
  canvas: $('preview-canvas')
}

// ---------------- 标签页状态 ----------------
let tabs = []
let activeTab = null
let tabSeq = 0
let syncing = false
let previewQueued = false

// 新工程默认值：枚举字段始终为文件格式中文令牌；
// title/custom_headers/fields 是打印在纸上的文档内容，随界面语言给默认值
function cloneDefaults(copybookLang) {
  return { ...defaultSettings(copybookLang), ...docDefaults[copybookLang] }
}

function createTab(copybookLang = 'en') {
  const tab = {
    id: ++tabSeq,
    // 字帖类型：'en' 英文 / 'cn' 中文，中英两套参数各自独立保留
    lang: copybookLang,
    state: { en: cloneDefaults('en'), cn: cloneDefaults('cn') },
    currentPage: 0,
    filePath: null,
    modified: false,
    selectedHeader: -1,
    // 已排版页缓存：状态变化时置空，翻页/重绘直接复用
    pages: null
  }
  tabs.push(tab)
  return tab
}

/** 当前标签页正在编辑的那套参数 */
function curState() {
  return activeTab ? activeTab.state[activeTab.lang] : null
}

function basename(p) {
  return p.split(/[\\/]/).pop()
}

function untitledName() {
  let name = t('ui.untitled')
  let counter = 1
  while (tabs.some((tab) => tabDisplayName(tab) === name)) {
    name = `${t('ui.untitled')}${counter++}`
  }
  return name
}

function tabDisplayName(tab) {
  const name = tab.filePath ? basename(tab.filePath) : untitledNameFor(tab)
  return tab.modified ? name + '*' : name
}

// 未保存标签的固定名称（创建时确定，与原版递增逻辑一致）
function untitledNameFor(tab) {
  return tab.untitled || t('ui.untitled')
}

// ---------------- 标签栏渲染 ----------------
function renderTabs() {
  els.tabs.innerHTML = ''
  for (const tab of tabs) {
    const tabEl = document.createElement('div')
    tabEl.className = 'tab' + (tab === activeTab ? ' active' : '')

    const label = document.createElement('span')
    label.className = 'tab-label'
    label.textContent = tabDisplayName(tab)
    tabEl.appendChild(label)

    const close = document.createElement('button')
    close.className = 'tab-close'
    close.textContent = '×'
    close.title = t('ui.closeTab')
    close.onclick = (e) => {
      e.stopPropagation()
      closeTab(tab)
    }
    tabEl.appendChild(close)

    tabEl.onclick = () => activateTab(tab)
    els.tabs.appendChild(tabEl)
  }
  updateLangControls()
  syncWindowTitle()
}

/** 中英切换控件与侧栏面板显隐（无标签页时按英文面板展示） */
function updateLangControls() {
  const current = activeTab ? activeTab.lang : 'en'
  document.querySelectorAll('[data-lang]').forEach((el) => {
    el.hidden = el.dataset.lang !== current
  })
  document.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.langBtn === current)
    btn.disabled = !activeTab
  })
}

function activateTab(tab) {
  if (tab === activeTab) return
  activeTab = tab
  fillForm(tab)
  renderHeaders()
  renderTabs()
  refreshFontThenPreview(tab)
}

/** 切换当前标签页的字帖类型：两套参数各自保留，不重置 */
function setTabLang(copybookLang) {
  if (!activeTab || activeTab.lang === copybookLang) return
  activeTab.lang = copybookLang
  activeTab.pages = null
  activeTab.currentPage = 0
  activeTab.selectedHeader = -1
  activeTab.modified = true
  fillForm(activeTab)
  renderHeaders()
  renderTabs()
  schedulePreview()
  refreshFontThenPreview(activeTab)
}

/** 字体就绪后重排并重绘，避免用回退字体度量导致换行/格子偏移 */
function refreshFontThenPreview(tab) {
  ensureFont(tab.lang, tab.state[tab.lang]).then(() => {
    if (activeTab !== tab) return
    tab.pages = null
    schedulePreview()
  })
}

async function closeTab(tab) {
  if (tab.modified) {
    const answer = await showQuestion(t('msg.saveQuestionTitle'), t('msg.saveQuestion'))
    if (answer === 'cancel') return
    if (answer === 'save') {
      if (!(await saveTab(tab))) return
    }
  }
  const idx = tabs.indexOf(tab)
  tabs.splice(idx, 1)
  if (activeTab === tab) {
    activeTab = tabs[Math.min(idx, tabs.length - 1)] || null
    if (activeTab) {
      fillForm(activeTab)
      renderHeaders()
    }
  }
  renderTabs()
  schedulePreview()
}

function syncWindowTitle() {
  if (!activeTab) {
    window.api.setTitle(t('appName'))
    return
  }
  window.api.setTitle(`${t('appName')} - ${tabDisplayName(activeTab)}`)
}

// ---------------- 表单同步 ----------------
/** 下拉框赋值：值不在选项里（如旧工程的系统字体）时补一个选项，避免显示为空 */
function setSelectValue(select, value) {
  if (!value) return
  const exists = Array.from(select.options).some((opt) => opt.value === value)
  if (!exists) {
    const opt = document.createElement('option')
    opt.value = value
    opt.textContent = value
    select.appendChild(opt)
  }
  select.value = value
}

function fillForm(tab) {
  const s = tab.state[tab.lang]
  syncing = true
  if (tab.lang === 'cn') {
    els.text.value = s.text
    setSelectValue(els.cnFontName, s.font_name)
    els.cnFontSize.value = s.font_size
    els.cnOffsetX.value = s.offset_x
    els.cnOffsetY.value = s.offset_y
    els.cnLineColor.value = s.line_color
    els.cnTraceColor.value = s.trace_color
    setSelectValue(els.cnGridType, s.grid_type)
    setSelectValue(els.cnMode, s.mode)
    els.cnFields.forEach((input, i) => {
      input.value = s.fields[i] || ''
    })
    setSelectValue(els.cnPageFormat, s.page_format)
    setSelectValue(els.cnPagePosition, s.page_position)
  } else {
    els.text.value = s.text_content
    els.fontSize.value = s.font_size
    els.spacing.value = s.letter_spacing
    els.posX.value = s.position_x
    els.posY.value = s.position_y
    els.lineColor.value = s.line_color
    els.traceColor.value = s.trace_color
    setSelectValue(els.fontFamily, s.font_family)
    setSelectValue(els.lineType, s.line_type)
    setSelectValue(els.mode, s.generate_mode)
    els.pageNumber.checked = s.show_page_number
  }
  els.title.value = s.title
  els.text.placeholder = t(tab.lang === 'cn' ? 'ui.textPlaceholderCn' : 'ui.textPlaceholder')
  // OCR 识别语言跟随字帖类型（中文工程默认中文简体，英文工程默认英文）
  els.ocrLang.value = tab.lang === 'cn' ? 'chi_sim' : 'eng'
  updateLangControls()
  syncing = false
}

function clampInt(input, min, max) {
  let v = parseInt(input.value, 10)
  if (!Number.isFinite(v)) v = min
  v = Math.min(max, Math.max(min, v))
  input.value = v
  return v
}

function bindInputs() {
  els.text.addEventListener('input', () => {
    const s = curState()
    if (!s) return
    if (activeTab.lang === 'cn') s.text = els.text.value
    else s.text_content = els.text.value
    markModified()
  })

  const bindNumber = (input, key, min, max) => {
    // 输入过程中允许空值 / 负号等中间态，不回写输入框；失焦时再归一
    input.addEventListener('input', () => {
      const s = curState()
      if (syncing || !s) return
      const raw = parseInt(input.value, 10)
      if (!Number.isFinite(raw)) return
      s[key] = Math.min(max, Math.max(min, raw))
      markModified()
    })
    input.addEventListener('blur', () => {
      const s = curState()
      if (syncing || !s) return
      const next = clampInt(input, min, max)
      if (next !== s[key]) {
        s[key] = next
        markModified()
      }
    })
  }
  // 英文
  bindNumber(els.fontSize, 'font_size', 10, 50)
  bindNumber(els.spacing, 'letter_spacing', -10, 20)
  bindNumber(els.posX, 'position_x', -50, 50)
  bindNumber(els.posY, 'position_y', -50, 50)
  // 中文
  bindNumber(els.cnFontSize, 'font_size', 10, 100)
  bindNumber(els.cnOffsetX, 'offset_x', -50, 50)
  bindNumber(els.cnOffsetY, 'offset_y', -50, 50)

  // 取色器：拖动时实时预览，松开后即写入工程
  const bindColor = (input, key) => {
    input.addEventListener('input', () => {
      const s = curState()
      if (syncing || !s) return
      s[key] = input.value
      markModified()
    })
  }
  bindColor(els.lineColor, 'line_color')
  bindColor(els.traceColor, 'trace_color')
  bindColor(els.cnLineColor, 'line_color')
  bindColor(els.cnTraceColor, 'trace_color')

  els.fontFamily.addEventListener('change', async () => {
    const s = curState()
    if (syncing || !s) return
    s.font_family = els.fontFamily.value
    // 切换字体后先等字体就绪再重排，避免用回退字体度量导致换行错位
    await ensureFont('en', s)
    markModified()
  })

  els.cnFontName.addEventListener('change', async () => {
    const s = curState()
    if (syncing || !s) return
    s.font_name = els.cnFontName.value
    await ensureFont('cn', s)
    markModified()
  })

  els.lineType.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.line_type = els.lineType.value
    markModified()
  })
  els.mode.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.generate_mode = els.mode.value
    markModified()
  })
  els.pageNumber.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.show_page_number = els.pageNumber.checked
    markModified()
  })

  els.cnGridType.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.grid_type = els.cnGridType.value
    // 作文纸格子更小，自动调整字体大小（与中文字帖 2.0.x 行为一致）
    if (els.cnGridType.value === '作文纸') {
      els.cnFontSize.value = 20
      s.font_size = 20
    } else if (s.font_size === 20) {
      els.cnFontSize.value = 32
      s.font_size = 32
    }
    markModified()
  })
  els.cnMode.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.mode = els.cnMode.value
    markModified()
  })
  els.cnFields.forEach((input, i) => {
    input.addEventListener('input', () => {
      const s = curState()
      if (!s) return
      s.fields[i] = input.value
      markModified()
    })
  })
  els.cnPageFormat.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.page_format = els.cnPageFormat.value
    markModified()
  })
  els.cnPagePosition.addEventListener('change', () => {
    const s = curState()
    if (!s) return
    s.page_position = els.cnPagePosition.value
    markModified()
  })

  els.title.addEventListener('input', () => {
    const s = curState()
    if (!s) return
    s.title = els.title.value
    markModified()
  })
}

function markModified() {
  if (syncing || !activeTab) return
  activeTab.modified = true
  activeTab.pages = null // 内容变化，失效排版缓存
  renderTabs()
  schedulePreview()
}

// ---------------- 头部字段（英文可增删） ----------------
function renderHeaders() {
  els.headerList.innerHTML = ''
  const s = curState()
  if (!s || activeTab.lang !== 'en') return
  s.custom_headers.forEach((name, i) => {
    const li = document.createElement('li')
    li.textContent = name
    if (i === activeTab.selectedHeader) li.classList.add('selected')
    li.onclick = () => {
      activeTab.selectedHeader = i
      renderHeaders()
    }
    els.headerList.appendChild(li)
  })
}

async function addHeader() {
  const s = curState()
  if (!s) return
  if (s.custom_headers.length >= 3) {
    await showAlert(t('msg.addFieldFailTitle'), t('msg.addFieldMax'))
    return
  }
  const name = await showPrompt(t('msg.addFieldTitle'), t('msg.addFieldLabel'))
  if (name) {
    s.custom_headers.push(name)
    markModified()
    renderHeaders()
  }
}

function removeHeader() {
  const s = curState()
  if (!s) return
  const idx = activeTab.selectedHeader
  if (idx < 0) return
  s.custom_headers.splice(idx, 1)
  activeTab.selectedHeader = -1
  markModified()
  renderHeaders()
}

// ---------------- 预览 ----------------
function dpr() {
  return Math.min(window.devicePixelRatio || 1, 2)
}

// 当前标签页的排版结果（按需构建，markModified 时失效）
function pagesFor(tab) {
  if (!tab.pages) tab.pages = buildPages(tab.lang, tab.state[tab.lang])
  return tab.pages
}

function renderPreview() {
  previewQueued = false
  if (!activeTab) {
    const ctx = els.canvas.getContext('2d')
    els.canvas.width = 800
    els.canvas.height = 1131
    ctx.clearRect(0, 0, 800, 1131)
    els.pageLabel.textContent = t('ui.pageOf', { current: 0, total: 0 })
    els.prev.disabled = true
    els.next.disabled = true
    return
  }
  const pages = pagesFor(activeTab)
  const totalPages = pages.length
  if (activeTab.currentPage > totalPages - 1) {
    activeTab.currentPage = totalPages - 1
  }
  drawPageToCanvas(
    activeTab.lang,
    els.canvas,
    activeTab.state[activeTab.lang],
    activeTab.currentPage,
    dpr(),
    pages,
    lang
  )
  els.pageLabel.textContent = t('ui.pageOf', {
    current: activeTab.currentPage + 1,
    total: totalPages
  })
  els.prev.disabled = activeTab.currentPage <= 0
  els.next.disabled = activeTab.currentPage >= totalPages - 1
}

function schedulePreview() {
  if (previewQueued) return
  previewQueued = true
  requestAnimationFrame(renderPreview)
}

function prevPage() {
  if (activeTab && activeTab.currentPage > 0) {
    activeTab.currentPage--
    renderPreview()
  }
}

function nextPage() {
  if (!activeTab) return
  const totalPages = pagesFor(activeTab).length
  if (activeTab.currentPage < totalPages - 1) {
    activeTab.currentPage++
    renderPreview()
  }
}

// ---------------- 工程文件 ----------------
function newProject(copybookLang = 'en') {
  const tab = createTab(copybookLang)
  tab.untitled = untitledName()
  activeTab = tab
  fillForm(tab)
  renderHeaders()
  renderTabs()
  refreshFontThenPreview(tab)
}

async function openProject() {
  const filePath = await window.api.openProjectDialog()
  if (filePath) await loadFromPath(filePath)
}

async function loadFromPath(filePath) {
  try {
    const bytes = await window.api.readFile(filePath)
    const { lang: copybookLang, settings } = parseProject(bytes, filePath)

    // 与原版一致：若当前仅有一个空白标签，则在其中打开
    let target
    if (tabs.length === 1 && !tabs[0].filePath && !tabs[0].modified) {
      target = tabs[0]
    } else {
      target = createTab(copybookLang)
    }
    target.lang = copybookLang
    target.state = { en: cloneDefaults('en'), cn: cloneDefaults('cn') }
    target.state[copybookLang] = settings
    target.filePath = filePath
    target.modified = false
    target.currentPage = 0
    target.selectedHeader = -1
    target.pages = null
    activeTab = target
    fillForm(target)
    renderHeaders()
    renderTabs()
    refreshFontThenPreview(target)
  } catch (err) {
    await showAlert(t('msg.loadFailTitle'), t('msg.loadFail', { detail: err.message || err }))
  }
}

/** 另存为对话框的建议路径：旧格式扩展名替换为 .zycb，避免出现 foo.zyecb.zycb */
function saveSuggestion(tab) {
  if (!tab.filePath) return undefined
  return tab.filePath.replace(/\.(zyecb|zyzcb)$/i, '.zycb')
}

async function saveTab(tab, saveAs = false) {
  let filePath = saveAs ? null : tab.filePath
  // 旧格式工程（.zyecb / .zyzcb）打开后一律另存为 .zycb，避免把 JSON 写回旧扩展名文件
  if (filePath && !filePath.toLowerCase().endsWith('.zycb')) filePath = null
  if (!filePath) {
    filePath = await window.api.saveProjectDialog(saveSuggestion(tab))
    if (!filePath) return false
  }
  try {
    await window.api.writeFile(filePath, serializeProject(tab.lang, tab.state[tab.lang]))
    tab.filePath = filePath
    tab.modified = false
    if (tab === activeTab) renderTabs()
    else syncWindowTitle()
    return true
  } catch (err) {
    await showAlert(t('msg.saveFailTitle'), t('msg.saveFail', { detail: err.message || err }))
    return false
  }
}

async function exportPdf() {
  const tab = activeTab
  if (!tab) return
  let defaultName = ''
  if (tab.filePath) {
    defaultName = basename(tab.filePath).replace(/\.(zycb|zyecb|zyzcb)$/i, '')
  }
  const filePath = await window.api.savePdfDialog(defaultName || undefined)
  if (!filePath) return
  try {
    await document.fonts.ready
    await window.api.exportPdf(filePath, {
      lang: tab.lang,
      settings: tab.state[tab.lang]
    })
    await showAlert(t('msg.exportOkTitle'), t('msg.exportOk'))
  } catch (err) {
    await showAlert(t('msg.exportFailTitle'), t('msg.exportFail', { detail: err.message || err }))
  }
}

// 直接打印 / 打印预览（无需先导出 PDF，与导出共用同一渲染管线）
async function printJob(preview) {
  const tab = activeTab
  if (!tab) return
  const data = { lang: tab.lang, settings: tab.state[tab.lang] }
  try {
    await document.fonts.ready
    if (preview) {
      await window.api.printJob(data, 'preview')
      return
    }
    const { ok, reason } = await window.api.printJob(data, 'direct')
    // 用户在打印对话框取消时静默返回
    if (!ok && !/cancel/i.test(reason)) {
      await showAlert(
        t('msg.printFailTitle'),
        t('msg.printIncomplete', { detail: reason || t('msg.printUnknown') })
      )
    }
  } catch (err) {
    await showAlert(
      preview ? t('msg.previewFailTitle') : t('msg.printFailTitle'),
      `${err.message || err}`
    )
  }
}

// ---------------- 关闭确认 ----------------
async function canCloseAll() {
  const modified = tabs.filter((tab) => tab.modified)
  for (let i = modified.length - 1; i >= 0; i--) {
    const tab = modified[i]
    const answer = await showQuestion(t('msg.saveQuestionTitle'), t('msg.saveQuestion'))
    if (answer === 'cancel') return false
    if (answer === 'save') {
      if (!(await saveTab(tab))) return false
    }
  }
  return true
}

// ---------------- 菜单与快捷键 ----------------
function bindMenu() {
  window.api.onMenuAction((id) => {
    switch (id) {
      case 'new':
        newProject(activeTab ? activeTab.lang : 'en')
        break
      case 'open':
        openProject()
        break
      case 'save':
        if (activeTab) saveTab(activeTab)
        break
      case 'saveAs':
        if (activeTab) saveTab(activeTab, true)
        break
      case 'exportPdf':
        exportPdf()
        break
      case 'print':
        printJob(false)
        break
      case 'printPreview':
        printJob(true)
        break
      case 'help':
        showTextPage(t('msg.helpTitle'), t('help'))
        break
      case 'agreement':
        showTextPage(t('msg.agreementTitle'), lang === 'zh' ? agreementZh : agreementEn, true)
        break
      case 'about':
        showTextPage(t('msg.aboutTitle'), t('about'))
        break
    }
  })

  window.api.onOpenFile((filePath) => loadFromPath(filePath))

  document.addEventListener('keydown', (e) => {
    if (e.key === 'PageUp') {
      e.preventDefault()
      prevPage()
    } else if (e.key === 'PageDown') {
      e.preventDefault()
      nextPage()
    }
  })
}

function bindLangSwitch() {
  els.langSwitch.querySelectorAll('[data-lang-btn]').forEach((btn) => {
    btn.onclick = () => setTabLang(btn.dataset.langBtn)
  })
}

// ---------------- 截图 OCR ----------------
function bindOcr() {
  els.ocr.onclick = () => {
    els.ocr.disabled = true
    els.ocrStatus.hidden = false
    els.ocrStatus.textContent = t('msg.ocrSelecting')
    window.api.startOcrCapture()
  }

  window.api.onOcrCaptured(async (dataUrl) => {
    els.ocr.disabled = false
    if (!dataUrl) {
      els.ocrStatus.hidden = true
      return
    }
    els.ocrStatus.textContent = t('msg.ocrRecognizing')
    try {
      const text = await window.api.ocrRecognize(dataUrl, els.ocrLang.value)
      const clean = (text || '')
        .replace(/\n{3,}/g, '\n\n')
        .replace(/[ \t]+\n/g, '\n')
        .trim()
      if (!clean) {
        els.ocrStatus.hidden = true
        await showAlert(t('msg.ocrEmptyTitle'), t('msg.ocrEmpty'))
        return
      }
      // 用 setRangeText 替换全文（替代已废弃的 execCommand），并手动派发 input 事件同步状态与预览
      els.text.focus()
      els.text.select()
      els.text.setRangeText(clean, 0, els.text.value.length, 'end')
      els.text.dispatchEvent(new Event('input', { bubbles: true }))
      els.ocrStatus.textContent = t('msg.ocrDone', { n: clean.length })
      setTimeout(() => {
        els.ocrStatus.hidden = true
      }, 2500)
    } catch (err) {
      els.ocrStatus.hidden = true
      await showAlert(t('msg.ocrFailTitle'), t('msg.ocrFail', { detail: err.message || err }))
    }
  })
}

// ---------------- 中文字帖系统字体 ----------------
let cnFontsPromise = null

/** 填充中文字帖的字体下拉：优先系统字体，取不到时用常见中文字体兜底 */
function loadCnFonts() {
  if (cnFontsPromise) return cnFontsPromise
  cnFontsPromise = (async () => {
    let families = []
    if ('queryLocalFonts' in window) {
      try {
        const fonts = await window.queryLocalFonts()
        families = [...new Set(fonts.map((f) => f.family))].sort()
      } catch (err) {
        console.warn('queryLocalFonts failed:', err)
      }
    }
    if (families.length === 0) {
      families = [
        '楷体',
        'KaiTi',
        '宋体',
        'SimSun',
        '黑体',
        'SimHei',
        '微软雅黑',
        'Microsoft YaHei',
        '等线',
        'DengXian',
        '方正硬笔楷书简体',
        '方正楷体简体',
        '方正宋体简体',
        '仿宋',
        'FangSong',
        '隶书',
        'LiSu',
        '幼圆',
        'YouYuan',
        '华文楷体',
        'STKaiti',
        '华文宋体',
        'STSong',
        '华文黑体',
        'STHeiti'
      ]
    }
    els.cnFontName.innerHTML = ''
    for (const family of families) {
      const option = document.createElement('option')
      option.value = family
      option.textContent = family
      els.cnFontName.appendChild(option)
    }
    // 默认选择：优先楷体类
    const preferred = ['楷体', 'KaiTi', '方正硬笔楷书简体', '华文楷体', 'STKaiti']
    const hit = preferred.find((name) => families.includes(name))
    els.cnFontName.value = hit || families[0]
    // 当前标签页若已是中文，重新填充表单以显示实际字体
    if (activeTab && activeTab.lang === 'cn') {
      setSelectValue(els.cnFontName, activeTab.state.cn.font_name)
    }
  })()
  return cnFontsPromise
}

// ---------------- 静态文案应用 ----------------
function applyStaticI18n() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n)
  })
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.title = t(el.dataset.i18nTitle)
  })
  document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPlaceholder)
  })
}

// ---------------- 启动 ----------------
async function init() {
  // 先确定界面语言（zh* 中文，其余英文兜底）
  const locale = await window.api.getLocale()
  lang = getLang(locale)
  t = createT(locale)
  docDefaults = getDefaultDocs(locale)
  setModalI18n(t)
  setUpdateI18n(t)
  initUpdateUI()
  applyStaticI18n()

  bindInputs()
  bindOcr()
  bindLangSwitch()
  els.newTab.onclick = () => newProject(activeTab ? activeTab.lang : 'en')
  els.addHeader.onclick = addHeader
  els.removeHeader.onclick = removeHeader
  els.prev.onclick = prevPage
  els.next.onclick = nextPage
  els.exportPdf.onclick = exportPdf
  bindMenu()

  // 主进程请求关闭窗口：确认未保存的标签页后回复结果
  window.api.onCloseCheckRequest(async () => {
    let allowed = false
    try {
      allowed = await canCloseAll()
    } catch (err) {
      console.error('关闭确认失败', err)
    }
    window.api.sendCloseCheckResult(allowed)
  })

  // 确保内置字体加载完成后再首次渲染；中文系统字体列表同时准备好
  await Promise.all([ensureBuiltinFonts(), loadCnFonts(), document.fonts.ready])

  const firstName = untitledName()
  const first = createTab('en')
  first.untitled = firstName
  activeTab = first
  fillForm(first)
  renderHeaders()
  renderTabs()
  renderPreview()

  const initialFiles = await window.api.getInitialFiles()
  if (initialFiles && initialFiles.length > 0) {
    loadFromPath(initialFiles[0])
  }
}

init()
