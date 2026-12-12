import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseLegacyPayload, parsePickle } from '../src/renderer/src/engine/legacy-pickle.js'

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url))
const parse = (name) => parseLegacyPayload(fixture(name))

// fixtures 由 Python pickle 生成：p0 / p2 / p3 为英文工程，p4 为中文工程
test('pickle 协议 0：完整解析英文工程', () => {
  const s = parse('en-p0.zyecb')
  assert.equal(s.title, '英文字帖')
  assert.equal(s.font_size, 18)
  assert.equal(s.letter_spacing, -2)
  assert.equal(s.position_y, -8)
  assert.equal(s.line_type, '四线三格')
  assert.equal(s.font_family, '衡水钢笔体')
  assert.equal(s.show_page_number, 1) // 协议 0 将 True 写成 I01，由格式层归一为布尔
  assert.deepEqual(s.custom_headers, ['班级', '姓名', '学号'])
  assert.ok(s.text_content.includes('读书使人充实'))
  assert.equal(s.ratio, 0.75)
  // 协议 0 用 L 文本形式表示大整数，超出安全整数范围时同样保真为字符串
  assert.equal(s.big_int, '100000000000000000000')
})

test('pickle 协议 2：memo 引用与 LONG1 大整数', () => {
  const s = parse('en-p2.zyecb')
  assert.equal(s.title, '英文字帖')
  assert.deepEqual(s.custom_headers, ['班级', '姓名', '学号'])
  // 同一 list 在协议 2 中通过 memo（BINGET）复引用，解析后应为两个等价数组
  assert.deepEqual(s.dup, ['a', 'b'])
  assert.deepEqual(s.dup2, ['a', 'b'])
  // 超出安全整数范围时保真为字符串，避免精度丢失
  assert.equal(s.big_int, '100000000000000000000')
})

test('pickle 协议 3：与协议 2 结果一致', () => {
  const a = parse('en-p2.zyecb')
  const b = parse('en-p3.zyecb')
  assert.deepEqual(b, a)
})

test('pickle 协议 4：中文工程含负数 LONG1 与长字符串', () => {
  const s = parse('cn-p4.zyzcb')
  assert.equal(s.mode, '描红+抄写')
  assert.equal(s.grid_type, '米字格')
  assert.equal(s.current_page, 2)
  assert.equal(s.total_pages, 128)
  assert.equal(
    s.text.length,
    '永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭，修禊事也。'.length * 4
  )
  assert.equal(s.big_int, '-1000000000000000000')
})

test('BINFLOAT / TUPLE1-3 / BINGET / LONG_BINPUT 合成样例', () => {
  const float = Buffer.concat([
    Buffer.from([0x80, 0x02, 0x47]),
    Buffer.from(new Float64Array([1.5]).buffer).swap64(),
    Buffer.from([0x2e])
  ])
  assert.equal(parsePickle(float), 1.5)

  assert.deepEqual(
    parsePickle(Buffer.from([0x80, 2, 0x4b, 1, 0x4b, 2, 0x4b, 3, 0x87, 0x2e])),
    [1, 2, 3]
  )
  assert.deepEqual(parsePickle(Buffer.from([0x80, 2, 0x29, 0x85, 0x2e])), [[]])

  // BINPUT 0 -> BINGET 0；LONG_BINPUT 300 -> LONG_BINGET 300
  assert.equal(parsePickle(Buffer.from([0x80, 2, 0x4b, 7, 0x71, 0, 0x68, 0, 0x2e])), 7)
  const longMemo = Buffer.from([
    0x80, 2, 0x4b, 9, 0x72, 0x2c, 0x01, 0x00, 0x00, 0x6a, 0x2c, 0x01, 0x00, 0x00, 0x2e
  ])
  assert.equal(parsePickle(longMemo), 9)
})

test('异常输入给出明确错误', () => {
  // memo 索引不存在
  assert.throws(() => parsePickle(Buffer.from([0x80, 2, 0x68, 5, 0x2e])), /memo 索引/)
  // 不支持的操作码（0x63 GLOBAL）
  assert.throws(() => parsePickle(Buffer.from([0x80, 2, 0x63])), /操作码/)
  // 缺少 STOP
  assert.throws(() => parsePickle(Buffer.from([0x80, 2, 0x4b, 1])), /未遇到 STOP/)
})
