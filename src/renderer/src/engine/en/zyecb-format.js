/**
 * 英文字帖字段定义与校验（原 .zyecb 格式，现并入 .zycb）
 *
 * line_type / generate_mode / font_family 的中文值是工程文件的枚举令牌，
 * 不可翻译；读取旧工程时字段名沿用 2.0.x 的 .zyecb 字段。
 */

// 内置字体（工程文件中的枚举令牌，中文勿翻译）
export const FONT_FOUNTAIN_PEN = '衡水钢笔体'
export const FONT_GEL_PEN = '衡水中性笔体'

/** 英文字帖写入 .zycb 时落盘的字段（顺序即 JSON 字段顺序） */
export const EN_KEYS = [
  'text_content',
  'font_size',
  'letter_spacing',
  'position_x',
  'position_y',
  'line_type',
  'generate_mode',
  'font_family',
  'custom_headers',
  'title',
  'show_page_number',
  'line_color',
  'trace_color'
]

export const DEFAULT_SETTINGS = Object.freeze({
  text_content: '',
  font_size: 18,
  letter_spacing: 0,
  position_x: 0,
  position_y: 0,
  line_type: '四线三格',
  generate_mode: '描红',
  // 2.0.6 起支持两种字体，旧工程缺省为钢笔体
  font_family: FONT_FOUNTAIN_PEN,
  custom_headers: ['班级', '姓名', '学号'],
  title: '英文字帖',
  show_page_number: true,
  // 横线颜色与描红文字颜色（默认值与 2.0.4 及更早版本的固定配色一致）
  line_color: '#c0c0c0',
  trace_color: '#ff6464'
})

const HEX_COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i

export function normalizeSettings(raw = {}) {
  const d = DEFAULT_SETTINGS
  const headers = Array.isArray(raw.custom_headers)
    ? raw.custom_headers.map(String).slice(0, 3)
    : [...d.custom_headers]
  return {
    text_content: typeof raw.text_content === 'string' ? raw.text_content : d.text_content,
    font_size: numOr(raw.font_size, d.font_size, 10, 50),
    letter_spacing: numOr(raw.letter_spacing, d.letter_spacing, -10, 20),
    position_x: numOr(raw.position_x, d.position_x, -200, 200),
    position_y: numOr(raw.position_y, d.position_y, -200, 200),
    line_type: raw.line_type === '单横线' ? '单横线' : d.line_type,
    generate_mode: ['描红', '抄写', '描红+抄写', '字帖'].includes(raw.generate_mode)
      ? raw.generate_mode
      : d.generate_mode,
    font_family: raw.font_family === FONT_GEL_PEN ? FONT_GEL_PEN : d.font_family,
    custom_headers: headers,
    title: typeof raw.title === 'string' ? raw.title : d.title,
    // pickle 协议0 把 True/False 存成 I01/I00，读回会是整数 1/0，这里一并兼容
    show_page_number:
      typeof raw.show_page_number === 'boolean'
        ? raw.show_page_number
        : raw.show_page_number === 0 || raw.show_page_number === 1
          ? Boolean(raw.show_page_number)
          : d.show_page_number,
    line_color: colorOr(raw.line_color, d.line_color),
    trace_color: colorOr(raw.trace_color, d.trace_color)
  }
}

/** 只接受 #rgb / #rrggbb 形式的颜色值，其余回落默认；3 位简写统一展开为 6 位，
 *  因为 <input type="color"> 只接受 7 字符的 #rrggbb，非法值会被浏览器置为 #000000 */
function colorOr(v, fallback) {
  if (typeof v !== 'string' || !HEX_COLOR.test(v)) return fallback
  const hex = v.toLowerCase()
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex
}

function numOr(v, fallback, min = -Infinity, max = Infinity) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, v))
}
