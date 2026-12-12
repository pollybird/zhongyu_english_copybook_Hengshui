/**
 * .zycb 工程文件格式（3.0.0 起的中英合版格式）
 *
 * 扁平 JSON，用 copybook_lang 区分字帖类型：
 *   { format: 'zycb', version: 3, app: 'zhongyu-copybook', copybook_lang: 'cn' | 'en', ...字段 }
 * 只写入当前字帖语言对应的字段；另一语言的参数不落盘，打开后取默认值。
 *
 * 兼容读取：
 *  - .zyecb（英文 2.0.x，pickle 或 JSON）→ 按英文载入
 *  - .zyzcb（中文 2.0.x，pickle 或 JSON）→ 按中文载入
 *  - 无 copybook_lang 的 .zycb → 扩展名优先，其次按字段名推断
 */

import { parseLegacyPayload } from './legacy-pickle.js'
import * as en from './en/zyecb-format.js'
import * as cn from './cn/zyzcb-format.js'

export const FORMAT_TAG = 'zycb'
export const FORMAT_VERSION = 3
export const APP_TAG = 'zhongyu-copybook'

export const LANG_EN = 'en'
export const LANG_CN = 'cn'

const MODULES = { en, cn }
const KEYS = { en: en.EN_KEYS, cn: cn.CN_KEYS }

/** 只接受 'en' / 'cn'，其余返回 null */
export function normalizeLang(value) {
  return value === LANG_CN || value === LANG_EN ? value : null
}

/** 指定字帖语言的默认参数（深拷贝，可安全修改） */
export function defaultSettings(lang) {
  const mod = MODULES[normalizeLang(lang) || LANG_EN]
  return structuredClone(mod.DEFAULT_SETTINGS)
}

/** 按字帖语言归一化原始字段（兼容旧字段、非法值回落默认） */
export function normalizeSettings(lang, raw = {}) {
  const mod = MODULES[normalizeLang(lang) || LANG_EN]
  return mod.normalizeSettings(raw)
}

/** 序列化为 .zycb（UTF-8 JSON，2 空格缩进，末尾换行） */
export function serializeProject(lang, settings) {
  const normalized = normalizeSettings(lang, settings)
  const payload = {
    format: FORMAT_TAG,
    version: FORMAT_VERSION,
    app: APP_TAG,
    copybook_lang: normalizeLang(lang) || LANG_EN
  }
  for (const key of KEYS[payload.copybook_lang]) {
    payload[key] = normalized[key]
  }
  return new TextEncoder().encode(JSON.stringify(payload, null, 2) + '\n')
}

/** 旧版英文 / 中文字段名特征，用于无 copybook_lang 时推断字帖类型 */
const CN_MARKERS = ['text', 'font_name', 'grid_type', 'fields', 'page_format', 'mode']
const EN_MARKERS = [
  'text_content',
  'font_family',
  'line_type',
  'generate_mode',
  'letter_spacing',
  'show_page_number',
  'custom_headers'
]

function detectLang(raw, filePath) {
  const declared = normalizeLang(raw.copybook_lang)
  if (declared) return declared

  const path = String(filePath || '').toLowerCase()
  if (path.endsWith('.zyzcb')) return LANG_CN
  if (path.endsWith('.zyecb')) return LANG_EN

  const hasCn = CN_MARKERS.some((key) => key in raw)
  const hasEn = EN_MARKERS.some((key) => key in raw)
  if (hasCn && !hasEn) return LANG_CN
  if (hasEn && !hasCn) return LANG_EN
  return LANG_EN
}

/**
 * 读取工程文件
 * @param {Uint8Array} bytes 文件内容
 * @param {string} [filePath] 文件路径（用于按旧扩展名判断字帖类型）
 * @returns {{ lang: 'en'|'cn', settings: object }}
 */
export function parseProject(bytes, filePath = '') {
  const raw = parseLegacyPayload(bytes)
  if (!raw || typeof raw !== 'object') throw new Error('工程文件内容无效')
  const lang = detectLang(raw, filePath)
  return { lang, settings: normalizeSettings(lang, raw) }
}
