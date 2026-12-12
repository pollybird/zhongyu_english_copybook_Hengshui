import test from 'node:test'
import assert from 'node:assert/strict'

import { DEFAULT_SETTINGS, normalizeSettings } from '../src/renderer/src/engine/en/zyecb-format.js'

test('英文字帖颜色字段：缺省回落默认，非法值回落默认，大小写归一', () => {
  const parsed = normalizeSettings({ line_color: 'red', trace_color: '#ABC', title: 'x' })
  assert.equal(parsed.line_color, DEFAULT_SETTINGS.line_color)
  // 3 位简写必须展开为 6 位：<input type="color"> 不认 #abc，会被浏览器改成 #000000
  assert.equal(parsed.trace_color, '#aabbcc')
  assert.equal(normalizeSettings({ line_color: '#8F8' }).line_color, '#88ff88')
  assert.equal(normalizeSettings({ line_color: '#112233' }).line_color, '#112233')
  const legacy = normalizeSettings({ text_content: 'abc' })
  assert.equal(legacy.line_color, '#c0c0c0')
  assert.equal(legacy.trace_color, '#ff6464')
})

test('英文字帖缺失或非法字段回落到默认值', () => {
  const parsed = normalizeSettings({ line_type: '未知线格', font_size: '20' })
  assert.equal(parsed.line_type, DEFAULT_SETTINGS.line_type)
  assert.equal(parsed.font_size, DEFAULT_SETTINGS.font_size)
  assert.equal(parsed.generate_mode, DEFAULT_SETTINGS.generate_mode)
  assert.deepEqual(parsed.custom_headers, DEFAULT_SETTINGS.custom_headers)
})

test('英文字帖字体字段：旧工程缺省钢笔体，中性笔体保留', () => {
  assert.equal(normalizeSettings({ text_content: 'a' }).font_family, '衡水钢笔体')
  assert.equal(normalizeSettings({ font_family: '未知字体' }).font_family, '衡水钢笔体')
  assert.equal(normalizeSettings({ font_family: '衡水中性笔体' }).font_family, '衡水中性笔体')
})

test('英文字帖 show_page_number 兼容 pickle 的 1/0', () => {
  assert.equal(normalizeSettings({ show_page_number: 0 }).show_page_number, false)
  assert.equal(normalizeSettings({ show_page_number: 1 }).show_page_number, true)
  assert.equal(normalizeSettings({}).show_page_number, DEFAULT_SETTINGS.show_page_number)
})
