import test from 'node:test'
import assert from 'node:assert/strict'

import {
  defaultSettings,
  normalizeSettings,
  parseProject,
  serializeProject
} from '../src/renderer/src/engine/project-format.js'
import { serializePickle } from '../src/renderer/src/engine/legacy-pickle.js'

const encode = (obj) => new TextEncoder().encode(JSON.stringify(obj))

test('.zycb 英文字帖保存后可原样读回', () => {
  const settings = {
    ...defaultSettings('en'),
    text_content: 'Hello world\n第二行 \\ 反斜杠',
    font_size: 20,
    letter_spacing: 2,
    position_x: -5,
    position_y: 3,
    line_type: '单横线',
    generate_mode: '抄写',
    custom_headers: ['班级', '姓名'],
    title: '测试字帖',
    show_page_number: false,
    line_color: '#3366cc',
    trace_color: '#FFCC00'
  }
  const bytes = serializeProject('en', settings)
  const json = JSON.parse(new TextDecoder().decode(bytes))
  assert.equal(json.format, 'zycb')
  assert.equal(json.version, 3)
  assert.equal(json.copybook_lang, 'en')
  // 另一语言字段不落盘
  assert.equal(json.text, undefined)
  assert.equal(json.grid_type, undefined)

  const parsed = parseProject(bytes, 'demo.zycb')
  assert.equal(parsed.lang, 'en')
  // 颜色在读入时统一转小写
  assert.deepEqual(parsed.settings, { ...settings, trace_color: '#ffcc00' })
})

test('.zycb 中文字帖保存后可原样读回', () => {
  const settings = {
    ...defaultSettings('cn'),
    text: '春眠不觉晓\n处处闻啼鸟',
    font_name: '华文楷体',
    font_size: 36,
    offset_x: 2,
    offset_y: -3,
    grid_type: '作文纸',
    mode: '纯字帖',
    title: '汉字字帖',
    fields: ['班级', '姓名', ''],
    page_format: '第1页 共x页',
    page_position: '底部靠右',
    line_color: '#008000',
    trace_color: '#ffc0c0'
  }
  const bytes = serializeProject('cn', settings)
  const json = JSON.parse(new TextDecoder().decode(bytes))
  assert.equal(json.copybook_lang, 'cn')
  assert.equal(json.text_content, undefined)
  assert.equal(json.line_type, undefined)

  const parsed = parseProject(bytes, 'demo.zycb')
  assert.equal(parsed.lang, 'cn')
  assert.deepEqual(parsed.settings, settings)
})

test('copybook_lang 非法时按扩展名或字段名推断', () => {
  // 非法值 + 旧英文扩展名 → 英文
  const bad = encode({ copybook_lang: 'fr', text_content: 'abc' })
  assert.equal(parseProject(bad, 'old.zyecb').lang, 'en')
  // 非法值 + 旧中文扩展名 → 中文
  assert.equal(parseProject(bad, 'old.zyzcb').lang, 'cn')
  // 无扩展名时按字段名推断
  assert.equal(parseProject(encode({ text_content: 'a', line_type: '单横线' })).lang, 'en')
  assert.equal(parseProject(encode({ text: '字', grid_type: '米字格' })).lang, 'cn')
})

test('旧版 .zyecb（pickle）按英文载入，字段与 2.0.x 一致', () => {
  const legacy = {
    text_content: 'Hello',
    font_size: 18,
    letter_spacing: 0,
    position_x: 0,
    position_y: 0,
    line_type: '四线三格',
    generate_mode: '描红',
    font_family: '衡水中性笔体',
    custom_headers: ['班级', '姓名', '学号'],
    title: '英文字帖',
    show_page_number: true,
    line_color: '#c0c0c0',
    trace_color: '#ff6464'
  }
  const parsed = parseProject(serializePickle(legacy), 'old.zyecb')
  assert.equal(parsed.lang, 'en')
  assert.deepEqual(parsed.settings, legacy)
})

test('旧版 .zyzcb（pickle）按中文载入，旧字段不丢失', () => {
  const legacy = {
    text: '汉字',
    font_name: '楷体',
    font_size: 32,
    offset_x: 0,
    offset_y: 0,
    grid_type: '田字格',
    mode: '抄写',
    title: '汉字字帖',
    fields: ['班级', '姓名'],
    page_format: '第一页',
    page_position: '底部靠左',
    line_color: '#008000',
    trace_color: '#ffc0c0'
  }
  // 旧文件可能带有运行期字段，读取后应被忽略而不影响归一化结果
  const parsed = parseProject(
    serializePickle({ ...legacy, current_page: 3, total_pages: 9 }),
    'old.zyzcb'
  )
  assert.equal(parsed.lang, 'cn')
  assert.deepEqual(parsed.settings, legacy)
})

test('旧 JSON 工程文件同样可读取', () => {
  const parsed = parseProject(encode({ text_content: 'abc', title: 'JSON 标题' }), 'a.json')
  assert.equal(parsed.lang, 'en')
  assert.equal(parsed.settings.text_content, 'abc')
  assert.equal(parsed.settings.line_type, defaultSettings('en').line_type)
})

test('中文非法枚举与颜色简写归一', () => {
  const parsed = normalizeSettings('cn', {
    grid_type: '未知格子',
    page_format: '未知格式',
    mode: '未知模式',
    trace_color: '#ABC'
  })
  const defaults = defaultSettings('cn')
  assert.equal(parsed.grid_type, defaults.grid_type)
  assert.equal(parsed.page_format, defaults.page_format)
  assert.equal(parsed.mode, defaults.mode)
  assert.equal(parsed.trace_color, '#aabbcc')
})

test('无效文件内容抛出错误', () => {
  // JSON 数组不是合法工程（也不会被当成 pickle 解析成功）
  assert.throws(() => parseProject(encode([1, 2, 3])))
  assert.throws(() => parseProject(new Uint8Array([0x00, 0x01])))
})
