/**
 * 国际化（中 / 英）
 *
 * 语言检测：主进程 app.getLocale()，zh* 用中文，其余一律英文兜底。
 * 主进程与渲染进程共用本模块（electron-vite 分别打包，纯数据/函数无副作用）。
 *
 * 注意：line_type / generate_mode / grid_type / mode 等中文值是
 * .zycb 工程文件的枚举令牌，不可翻译，界面 option 只翻译显示文本；
 * title / custom_headers / fields 属于用户文档内容，默认值随界面语言走（见 defaultDoc）。
 */

import { APP_VERSION } from './version.js'

export function isZhLocale(locale) {
  return /^zh([-_]|$)/i.test(String(locale || ''))
}

const messages = {
  zh: {
    appName: '钟毓字帖生成器',

    menu: {
      file: '文件',
      edit: '编辑',
      help: '帮助',
      new: '新建',
      open: '打开',
      save: '保存',
      saveAs: '另存为',
      print: '打印',
      printPreview: '打印预览',
      exportPdf: '导出PDF',
      close: '关闭',
      cut: '剪切',
      copy: '复制',
      paste: '粘贴',
      selectAll: '全选',
      helpItem: '帮助',
      checkUpdates: '检查更新',
      agreement: '用户协议',
      website: '官网',
      about: '关于'
    },

    dlg: {
      openTitle: '加载工程',
      saveTitle: '保存工程',
      pdfTitle: '导出PDF',
      projectFilter: '字帖工程文件',
      pdfFilter: 'PDF文件',
      defaultPdfName: '字帖',
      defaultProjectName: '未命名'
    },

    preview: {
      title: '打印预览',
      print: '打印',
      zoomOut: '缩小',
      zoomIn: '放大',
      fitWidth: '适应页宽',
      page: '第 {current} / {total} 页',
      preparing: '正在排版…',
      rendering: '正在渲染 {current} / {total} 页…'
    },

    sel: {
      title: '截图识别',
      hint: '拖拽框选要识别的文字区域，Enter / 双击确认，Esc 取消'
    },

    print: { title: 'PDF 导出' },

    ui: {
      untitled: '未命名',
      newTabTip: '新建工程 (Ctrl+N)',
      langEn: '英文字帖',
      langCn: '中文字帖',
      inputContent: '输入内容',
      textPlaceholder: '请输入要生成字帖的英文内容...',
      textPlaceholderCn: '请输入要生成字帖的汉字...',
      ocrBtn: '截图识别',
      ocrBtnTip: '截取屏幕区域并识别其中的文字',
      ocrLangTip: 'OCR 识别语言',
      ocrLangEng: '英文',
      ocrLangChi: '中文简体',
      ocrLangBoth: '英文+中文',
      settings: '调整设置',
      fontSize: '字体大小:',
      letterSpacing: '字间距:',
      offsetX: 'X轴偏移:',
      offsetY: 'Y轴偏移:',
      lineColor: '横线颜色:',
      gridColor: '格子颜色:',
      traceColor: '描红颜色:',
      fontFamily: '字体',
      fontName: '字体:',
      fontFountainPen: '衡水钢笔体',
      fontGelPen: '衡水中性笔体',
      lineType: '线格类型',
      lineFour: '四线三格',
      lineSingle: '单横线',
      gridType: '线格类型',
      gridMi: '米字格',
      gridTian: '田字格',
      gridHui: '回宫格',
      gridZuowen: '作文纸',
      mode: '生成模式',
      modeTrace: '描红',
      modeCopy: '抄写',
      modeTraceCopy: '描红+抄写',
      modeCopybook: '字帖',
      modePure: '纯字帖',
      titleSettings: '标题设置',
      titleLabel: '字帖标题:',
      showPageNumber: '显示页码',
      customHeader: '自定义头部',
      addField: '添加字段',
      removeField: '删除字段',
      field1: '字段1:',
      field2: '字段2:',
      field3: '字段3:',
      pageSettings: '页码设置',
      pageFormat: '页码格式:',
      pageFormatNone: '不显示',
      pageFormatNum: '第1页',
      pageFormatCnNum: '第一页',
      pageFormatNumTotal: '第1页 共x页',
      pageFormatCnNumTotal: '第一页 共X页',
      pagePosition: '页码位置:',
      pagePosBottomCenter: '底部居中',
      pagePosBottomLeft: '底部靠左',
      pagePosBottomRight: '底部靠右',
      preview: '预览效果',
      prevTip: '上一页 (PageUp)',
      nextTip: '下一页 (PageDown)',
      pageOf: '第 {current} 页 / 共 {total} 页',
      exportPdf: '导出PDF',
      closeTab: '关闭标签'
    },

    btn: {
      ok: '确定',
      cancel: '取消',
      save: '保存',
      discard: '不保存'
    },

    msg: {
      saveQuestionTitle: '保存提示',
      saveQuestion: '当前工程未保存，是否保存？',
      addFieldFailTitle: '添加字段失败',
      addFieldMax: '自定义字段最多只能有3个！',
      addFieldTitle: '添加字段',
      addFieldLabel: '请输入字段名称:',
      loadFailTitle: '加载失败',
      loadFail: '加载工程文件失败: {detail}',
      saveFailTitle: '保存失败',
      saveFail: '保存工程文件失败: {detail}',
      exportOkTitle: '导出成功',
      exportOk: 'PDF文件导出成功！',
      exportFailTitle: '导出失败',
      exportFail: '导出PDF失败: {detail}',
      printFailTitle: '打印失败',
      printIncomplete: '打印未完成: {detail}',
      printUnknown: '未知错误',
      previewFailTitle: '打开预览失败',
      ocrSelecting: '请拖拽框选要识别的文字区域（Esc 取消）',
      ocrRecognizing: '正在识别文字...',
      ocrEmptyTitle: '识别结果',
      ocrEmpty: '未识别到文字，请重试或调整识别区域。',
      ocrDone: '识别完成，已填入 {n} 个字符',
      ocrFailTitle: '识别失败',
      ocrFail: 'OCR识别失败: {detail}',
      rendererHungTitle: '程序无响应',
      rendererHung: '界面进程没有响应，继续关闭可能丢失未保存的修改。是否强制关闭？',
      forceClose: '强制关闭',
      helpTitle: '帮助',
      agreementTitle: '用户协议',
      aboutTitle: '关于'
    },

    update: {
      availableTitle: '发现新版本',
      available: '新版本 {version} 已发布，是否下载并安装？',
      downloading: '正在下载更新…',
      downloadProgress: '正在下载更新… {percent}%',
      downloadedTitle: '更新已就绪',
      downloaded: '新版本 {version} 已下载，重启应用后生效。',
      restartNow: '立即重启',
      downloadNow: '下载并安装',
      later: '稍后',
      skip: '不再提示此版本',
      latest: '当前已是最新版本。',
      checkFailed: '检查更新失败，请检查网络后重试。',
      downloadFailed: '更新下载失败，请稍后重试或前往发布页手动下载。',
      unsupported: '当前平台暂不支持自动更新，请前往发布页手动下载。'
    },

    err: {
      renderTimeout: '页面渲染超时',
      renderFailed: '页面渲染失败: {detail}',
      pathNotAllowed: '不允许访问该文件路径',
      captureFailed: '无法获取屏幕画面',
      invalidImage: '无效的图像数据'
    },

    help: `钟毓字帖生成器帮助

1. 主界面右上角可一键切换「英文字帖 / 中文字帖」，两种字帖的参数各自独立保留
2. 在左侧文本框中输入要生成字帖的内容
3. 英文字帖：选择内置字体（衡水钢笔体 / 衡水中性笔体）、线格类型（四线三格 / 单横线）
4. 中文字帖：选择系统字体、线格类型（米字格 / 田字格 / 回宫格 / 作文纸）
5. 设置字体大小、位置偏移、颜色等参数
6. 点击保存工程可以保存当前设置（.zycb）
7. 点击加载工程可以打开 .zycb 工程，也能打开旧版的 .zyecb / .zyzcb 工程
8. 点击导出PDF可以将字帖导出为PDF文件

快捷键：
  Ctrl+N        新建工程
  Ctrl+O        打开工程
  Ctrl+S        保存工程
  Ctrl+Shift+S  另存为
  Ctrl+P        打印
  Ctrl+F        导出PDF
  PageUp/PageDown 预览翻页`,

    about: `钟毓字帖生成器（Electron 版）

版本：{version}
作者：泰州姜堰钟毓信息技术有限公司
官网：https://www.tzzhy.cn/
功能：生成中文 / 英文字帖，支持多种字体、格子类型和生成模式`
  },

  en: {
    appName: 'Zhongyu Copybook Generator',

    menu: {
      file: 'File',
      edit: 'Edit',
      help: 'Help',
      new: 'New',
      open: 'Open',
      save: 'Save',
      saveAs: 'Save As',
      print: 'Print',
      printPreview: 'Print Preview',
      exportPdf: 'Export PDF',
      close: 'Close',
      cut: 'Cut',
      copy: 'Copy',
      paste: 'Paste',
      selectAll: 'Select All',
      helpItem: 'Help',
      checkUpdates: 'Check for Updates',
      agreement: 'User Agreement',
      website: 'Website',
      about: 'About'
    },

    dlg: {
      openTitle: 'Open Project',
      saveTitle: 'Save Project',
      pdfTitle: 'Export PDF',
      projectFilter: 'Copybook Project',
      pdfFilter: 'PDF File',
      defaultPdfName: 'Copybook',
      defaultProjectName: 'Untitled'
    },

    preview: {
      title: 'Print Preview',
      print: 'Print',
      zoomOut: 'Zoom out',
      zoomIn: 'Zoom in',
      fitWidth: 'Fit width',
      page: 'Page {current} of {total}',
      preparing: 'Laying out…',
      rendering: 'Rendering page {current} of {total}…'
    },

    sel: {
      title: 'Screen OCR',
      hint: 'Drag to select the text area. Enter / double-click to confirm, Esc to cancel'
    },

    print: { title: 'Export PDF' },

    ui: {
      untitled: 'Untitled',
      newTabTip: 'New project (Ctrl+N)',
      langEn: 'English',
      langCn: 'Chinese',
      inputContent: 'Input Content',
      textPlaceholder: 'Enter the English text to generate a copybook...',
      textPlaceholderCn: 'Enter the Chinese text to generate a copybook...',
      ocrBtn: 'Screen OCR',
      ocrBtnTip: 'Capture a screen area and recognize text in it',
      ocrLangTip: 'OCR language',
      ocrLangEng: 'English',
      ocrLangChi: 'Simplified Chinese',
      ocrLangBoth: 'English + Chinese',
      settings: 'Settings',
      fontSize: 'Font size:',
      letterSpacing: 'Letter spacing:',
      offsetX: 'X offset:',
      offsetY: 'Y offset:',
      lineColor: 'Grid color:',
      gridColor: 'Grid color:',
      traceColor: 'Tracing color:',
      fontFamily: 'Font',
      fontName: 'Font:',
      fontFountainPen: 'Hengshui Fountain Pen',
      fontGelPen: 'Hengshui Gel Pen',
      lineType: 'Line Style',
      lineFour: 'Four-line Grid',
      lineSingle: 'Single Line',
      gridType: 'Grid Style',
      gridMi: 'Mi Grid',
      gridTian: 'Tian Grid',
      gridHui: 'Hui Gong Grid',
      gridZuowen: 'Essay Paper',
      mode: 'Mode',
      modeTrace: 'Trace',
      modeCopy: 'Copy',
      modeTraceCopy: 'Trace + Copy',
      modeCopybook: 'Copybook',
      modePure: 'Blank Copybook',
      titleSettings: 'Title Settings',
      titleLabel: 'Copybook title:',
      showPageNumber: 'Show page numbers',
      customHeader: 'Custom Header Fields',
      addField: 'Add field',
      removeField: 'Remove field',
      field1: 'Field 1:',
      field2: 'Field 2:',
      field3: 'Field 3:',
      pageSettings: 'Page Number Settings',
      pageFormat: 'Page format:',
      pageFormatNone: 'Hidden',
      pageFormatNum: 'Page 1',
      pageFormatCnNum: 'Page One',
      pageFormatNumTotal: 'Page 1 of N',
      pageFormatCnNumTotal: 'Page One of N',
      pagePosition: 'Position:',
      pagePosBottomCenter: 'Bottom center',
      pagePosBottomLeft: 'Bottom left',
      pagePosBottomRight: 'Bottom right',
      preview: 'Preview',
      prevTip: 'Previous page (PageUp)',
      nextTip: 'Next page (PageDown)',
      pageOf: 'Page {current} of {total}',
      exportPdf: 'Export PDF',
      closeTab: 'Close tab'
    },

    btn: {
      ok: 'OK',
      cancel: 'Cancel',
      save: 'Save',
      discard: "Don't Save"
    },

    msg: {
      saveQuestionTitle: 'Save',
      saveQuestion: 'The current project is unsaved. Save changes?',
      addFieldFailTitle: 'Cannot Add Field',
      addFieldMax: 'You can add at most 3 custom fields.',
      addFieldTitle: 'Add Field',
      addFieldLabel: 'Field name:',
      loadFailTitle: 'Load Failed',
      loadFail: 'Failed to load project file: {detail}',
      saveFailTitle: 'Save Failed',
      saveFail: 'Failed to save project file: {detail}',
      exportOkTitle: 'Export Complete',
      exportOk: 'The PDF file was exported successfully.',
      exportFailTitle: 'Export Failed',
      exportFail: 'Failed to export PDF: {detail}',
      printFailTitle: 'Print Failed',
      printIncomplete: 'Printing did not complete: {detail}',
      printUnknown: 'Unknown error',
      previewFailTitle: 'Preview Failed',
      ocrSelecting: 'Drag to select the text area (Esc to cancel)',
      ocrRecognizing: 'Recognizing text...',
      ocrEmptyTitle: 'Recognition Result',
      ocrEmpty: 'No text recognized. Please try again or adjust the selected area.',
      ocrDone: 'Recognition complete. {n} characters inserted',
      ocrFailTitle: 'Recognition Failed',
      ocrFail: 'OCR failed: {detail}',
      rendererHungTitle: 'Application Not Responding',
      rendererHung:
        'The interface process is not responding. Closing now may lose unsaved changes. Force close?',
      forceClose: 'Force Close',
      helpTitle: 'Help',
      agreementTitle: 'User Agreement',
      aboutTitle: 'About'
    },

    update: {
      availableTitle: 'Update Available',
      available: 'Version {version} is available. Download and install now?',
      downloading: 'Downloading update…',
      downloadProgress: 'Downloading update… {percent}%',
      downloadedTitle: 'Update Ready',
      downloaded: 'Version {version} has been downloaded. Restart to apply the update.',
      restartNow: 'Restart Now',
      downloadNow: 'Download and Install',
      later: 'Later',
      skip: 'Skip This Version',
      latest: 'You are already using the latest version.',
      checkFailed: 'Failed to check for updates. Check your network and try again.',
      downloadFailed:
        'Failed to download the update. Try again later or download it manually from the release page.',
      unsupported:
        'Auto-update is not supported on this platform. Please download the installer manually.'
    },

    err: {
      renderTimeout: 'Page render timed out',
      renderFailed: 'Page render failed: {detail}',
      pathNotAllowed: 'Access to this file path is not allowed',
      captureFailed: 'Failed to capture the screen',
      invalidImage: 'Invalid image data'
    },

    help: `Zhongyu Copybook Generator Help

1. Switch between English and Chinese copybooks at the top right; each type keeps its own settings
2. Enter the text for the copybook in the text box on the left
3. English: choose a built-in font (Hengshui Fountain Pen / Hengshui Gel Pen) and line style (four-line grid or single line)
4. Chinese: choose a system font and grid style (Mi / Tian / Hui Gong grid, essay paper)
5. Adjust font size, position offsets and colors
6. Use Save to store the current project (.zycb)
7. Use Open to load a .zycb project, or an older .zyecb / .zyzcb project
8. Use Export PDF to save the copybook as a PDF file

Shortcuts:
  Ctrl+N          New project
  Ctrl+O          Open project
  Ctrl+S          Save project
  Ctrl+Shift+S    Save As
  Ctrl+P          Print
  Ctrl+F          Export PDF
  PageUp/PageDown Preview paging`,

    about: `Zhongyu Copybook Generator (Electron Edition)

Version: {version}
Author: Taizhou Jiangyan Zhongyu Information Technology Co., Ltd.
Website: https://www.tzzhy.cn/
Features: Generate Chinese / English copybooks with multiple fonts, grids and modes`
  }
}

/**
 * 新工程的文档默认内容（用户可见、会被画到字帖上，随界面语言走）
 * 注意：line_type / generate_mode / grid_type / mode 等不在这里，
 * 始终使用各语言格式模块中的中文枚举
 */
const defaultDoc = {
  zh: {
    en: { title: '英文字帖', custom_headers: ['班级', '姓名', '学号'] },
    cn: { title: '汉字字帖', fields: ['班级', '姓名', '学号'] }
  },
  en: {
    en: { title: 'English Copybook', custom_headers: ['Class', 'Name', 'No.'] },
    cn: { title: 'Chinese Copybook', fields: ['Class', 'Name', 'No.'] }
  }
}

function lookup(lang, key) {
  const table = messages[lang] || messages.en
  const val = key.split('.').reduce((obj, k) => (obj == null ? undefined : obj[k]), table)
  if (val !== undefined) return val
  // 兜底：英文 → key 本身，避免界面出现 undefined
  return (messages.en && lookupRaw(messages.en, key)) ?? key
}

function lookupRaw(table, key) {
  return key.split('.').reduce((obj, k) => (obj == null ? undefined : obj[k]), table)
}

/**
 * 创建翻译函数：const t = createT(app.getLocale()); t('ui.mode') / t('msg.ocrDone', { n: 3 })
 */
export function createT(locale) {
  const lang = isZhLocale(locale) ? 'zh' : 'en'
  return (key, vars) => {
    let str = lookup(lang, key)
    str = str.replace(/\{(\w+)\}/g, (m, name) => {
      if (vars && vars[name] !== undefined) return String(vars[name])
      // {version} 由打包时的 package.json 提供，无需调用方传入
      if (name === 'version') return APP_VERSION
      return m
    })
    return str
  }
}

export function getLang(locale) {
  return isZhLocale(locale) ? 'zh' : 'en'
}

/** 两种字帖的文档默认内容：getDefaultDocs(locale) → { en: {...}, cn: {...} } */
export function getDefaultDocs(locale) {
  const lang = isZhLocale(locale) ? 'zh' : 'en'
  const docs = defaultDoc[lang]
  return {
    en: { ...docs.en, custom_headers: [...docs.en.custom_headers] },
    cn: { ...docs.cn, fields: [...docs.cn.fields] }
  }
}
