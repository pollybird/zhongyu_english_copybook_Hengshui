import test from 'node:test'
import assert from 'node:assert/strict'

import {
  calculatePages,
  getGridParams,
  buildPages,
  layoutPage,
  numToChinese
} from '../src/renderer/src/engine/cn/copybook.js'
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/renderer/src/engine/cn/zyzcb-format.js'

const charsOf = (pages) =>
  pages.flatMap((rows) => rows.flatMap((row) => row.cells.map((cell) => cell.char)))

test('格子参数：作文纸为 24px 小格，其余为 40px 标准格', () => {
  assert.deepEqual(getGridParams('米字格'), {
    gridSize: 40,
    rowsPerPage: 12,
    colsPerPage: 12,
    lineSpacing: 22
  })
  assert.deepEqual(getGridParams('作文纸'), {
    gridSize: 24,
    rowsPerPage: 20,
    colsPerPage: 20,
    lineSpacing: 13
  })
})

test('页数计算：空文本至少一页，超长文本按行折分', () => {
  assert.equal(calculatePages('', '米字格', '描红'), 1)
  // 12 列 x 12 行：13 个字占两行文字，仍是 1 页
  assert.equal(calculatePages('字'.repeat(13), '米字格', '描红'), 1)
  // 抄写模式每行文本后跟一行空白练习行，行数翻倍
  assert.equal(calculatePages('字'.repeat(13), '米字格', '抄写'), 1)
  assert.equal(calculatePages('字'.repeat(13), '米字格', '描红+抄写'), 1)
  assert.equal(calculatePages('字'.repeat(12 * 12 + 1), '米字格', '描红'), 2)
})

test('排版结果包含全部字符且顺序不变', () => {
  const text = '春眠不觉晓\n处处闻啼鸟\n夜来风雨声'
  const settings = { ...DEFAULT_SETTINGS, text, grid_type: '米字格', mode: '描红' }
  const pages = buildPages(settings)
  assert.equal(charsOf(pages).join(''), text.replace(/\n/g, ''))
})

test('抄写模式：偶数行留空，奇数行与原文交替', () => {
  const text = '一二三四五六七八九十一二'
  const { rows } = layoutPage(text, '米字格', '抄写', 0, 0, 0, 32, '楷体')
  const filled = rows.filter((row) => row.cells.length > 0)
  const blank = rows.filter((row) => row.cells.length === 0)
  assert.equal(filled.length, 1)
  assert.equal(blank.length, 11)
  assert.equal(filled[0].cells[0].char, '一')
})

test('纯字帖模式与描红一致地排满每行', () => {
  const text = '一'.repeat(25)
  const pages = buildPages({ ...DEFAULT_SETTINGS, text, mode: '纯字帖' })
  const rows = pages[0]
  assert.equal(rows[0].cells.length, 12)
  assert.equal(rows[1].cells.length, 12)
  assert.equal(rows[2].cells.length, 1)
})

test('中文页码数字覆盖百位以上，超大页码回落阿拉伯数字', () => {
  const cases = {
    1: '一',
    10: '十',
    11: '十一',
    20: '二十',
    99: '九十九',
    100: '一百',
    101: '一百零一',
    110: '一百一十',
    999: '九百九十九',
    1000: '一千',
    1001: '一千零一',
    1010: '一千零一十',
    9999: '九千九百九十九',
    10000: '10000'
  }
  for (const [num, text] of Object.entries(cases)) {
    assert.equal(numToChinese(Number(num)), text, `numToChinese(${num})`)
  }
})

test('中文字号与偏移按边界夹取', () => {
  const s = normalizeSettings({ font_size: 200, offset_x: -1e6, offset_y: 1e6 })
  assert.equal(s.font_size, 72)
  assert.equal(s.offset_x, -200)
  assert.equal(s.offset_y, 200)
})
