/**
 * 中文字帖字段定义与校验（原 .zyzcb 格式，现并入 .zycb）
 *
 * grid_type / mode / page_format / page_position 的中文值是工程文件的枚举令牌，
 * 不可翻译；读取旧工程时字段名沿用 2.0.x 的 .zyzcb 字段。
 */

/** 中文字帖写入 .zycb 时落盘的字段（顺序即 JSON 字段顺序） */
export const CN_KEYS = [
  'text',
  'font_name',
  'font_size',
  'offset_x',
  'offset_y',
  'grid_type',
  'mode',
  'title',
  'fields',
  'page_format',
  'page_position',
  'line_color',
  'trace_color'
]

export const DEFAULT_SETTINGS = Object.freeze({
  text: '',
  font_name: '楷体',
  font_size: 32,
  offset_x: 0,
  offset_y: 0,
  grid_type: '米字格',
  mode: '描红',
  title: '汉字字帖',
  fields: ['班级', '姓名', '学号'],
  page_format: '不显示',
  page_position: '底部居中',
  // 格子线条颜色与描红文字颜色（默认值与 2.0.2 及更早版本的固定配色一致）
  line_color: '#008000',
  trace_color: '#ffc0c0'
})

export function normalizeSettings(raw = {}) {
  const d = DEFAULT_SETTINGS
  const fields = Array.isArray(raw.fields) ? raw.fields.map(String).slice(0, 3) : [...d.fields]
  return {
    text: typeof raw.text === 'string' ? raw.text : d.text,
    font_name: typeof raw.font_name === 'string' ? raw.font_name : d.font_name,
    font_size: numOr(raw.font_size, d.font_size, 8, 72),
    offset_x: numOr(raw.offset_x, d.offset_x, -200, 200),
    offset_y: numOr(raw.offset_y, d.offset_y, -200, 200),
    grid_type: GRID_TYPES.includes(raw.grid_type) ? raw.grid_type : d.grid_type,
    mode: MODES.includes(raw.mode) ? raw.mode : d.mode,
    title: typeof raw.title === 'string' ? raw.title : d.title,
    fields,
    page_format: PAGE_FORMATS.includes(raw.page_format) ? raw.page_format : d.page_format,
    page_position: PAGE_POSITIONS.includes(raw.page_position) ? raw.page_position : d.page_position,
    line_color: colorOr(raw.line_color, d.line_color),
    trace_color: colorOr(raw.trace_color, d.trace_color)
  }
}

const HEX_COLOR = /^#[0-9a-f]{3}([0-9a-f]{3})?$/i

/** 只接受 #rgb / #rrggbb 形式的颜色值，其余回落默认；3 位简写统一展开为 6 位，
 *  因为 <input type="color"> 只接受 7 字符的 #rrggbb，非法值会被浏览器置为 #000000 */
function colorOr(v, fallback) {
  if (typeof v !== 'string' || !HEX_COLOR.test(v)) return fallback
  const hex = v.toLowerCase()
  return hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex
}

const GRID_TYPES = ['米字格', '田字格', '回宫格', '作文纸']
const MODES = ['描红', '抄写', '描红+抄写', '纯字帖']
const PAGE_FORMATS = ['不显示', '第1页', '第一页', '第1页 共x页', '第一页 共X页']
const PAGE_POSITIONS = ['底部居中', '底部靠左', '底部靠右']

function numOr(v, fallback, min = -Infinity, max = Infinity) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback
  return Math.min(max, Math.max(min, v))
}
