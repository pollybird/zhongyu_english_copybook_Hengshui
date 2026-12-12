/**
 * 旧版工程文件的 pickle 读写（中英两套旧格式共用）
 *
 * 原版（PyQt6）与 2.x Electron 版均使用 Python pickle 保存一个 dict：
 *  - 写入：pickle 协议 0（纯 ASCII 操作码），仅用于测试与历史数据构造
 *  - 读取：pickle 协议 0~4 常见操作码子集；首字节为 '{' 时按 JSON 解析
 */

const MARK = Symbol('mark')

/* ----------------------- pickle 协议 0 写入 ----------------------- */

/**
 * Python pickle 协议0 UNICODE(V) 字符串编码
 * 注意：V 字符串以原始换行符分隔，控制字符与反斜杠必须写成 \\uXXXX
 * （Python 用 raw-unicode-escape 解码，该编码不识别 \\n 等简写）
 */
function rawUnicodeEscape(str) {
  const bytes = []
  for (const ch of str) {
    const c = ch.codePointAt(0)
    if (c < 0x20 || c === 0x5c) {
      bytes.push(0x5c, 0x75, ...hexBytes(c, 4))
    } else if (c < 0x7f) {
      bytes.push(c)
    } else if (c < 0x100) {
      bytes.push(c) // Latin-1 原字节
    } else if (c < 0x10000) {
      bytes.push(0x5c, 0x75, ...hexBytes(c, 4))
    } else {
      bytes.push(0x5c, 0x55, ...hexBytes(c, 8))
    }
  }
  return bytes
}

function hexBytes(num, len) {
  return num
    .toString(16)
    .padStart(len, '0')
    .split('')
    .map((c) => c.charCodeAt(0))
}

function asciiBytes(str) {
  return [...str].map((c) => c.charCodeAt(0) & 0xff)
}

/** 序列化为 Python pickle 协议 0（Uint8Array） */
export function serializePickle(settings) {
  const out = []
  const emit = (value) => {
    if (typeof value === 'string') {
      out.push(0x56) // V = UNICODE
      out.push(...rawUnicodeEscape(value))
      out.push(0x0a)
    } else if (typeof value === 'boolean') {
      out.push(...asciiBytes(value ? 'I01\n' : 'I00\n'))
    } else if (Number.isInteger(value)) {
      out.push(...asciiBytes(`I${value}\n`))
    } else if (Array.isArray(value)) {
      out.push(0x28, 0x6c) // ( l ：空 list
      for (const item of value) {
        emit(item)
        out.push(0x61) // a = APPEND
      }
    } else if (value === null || value === undefined) {
      out.push(0x4e) // N = NONE
    } else {
      throw new Error('pickle 序列化不支持的类型: ' + typeof value)
    }
  }

  out.push(0x28, 0x64) // ( d ：空 dict
  for (const [key, value] of Object.entries(settings)) {
    emit(key)
    emit(value)
    out.push(0x73) // s = SETITEM
  }
  out.push(0x2e) // . = STOP
  return new Uint8Array(out)
}

/* ----------------------- pickle 读取（协议 0~4 子集） ----------------------- */

class Reader {
  constructor(bytes) {
    this.buf = bytes
    this.i = 0
  }
  u8() {
    return this.buf[this.i++]
  }
  take(n) {
    const s = this.buf.subarray(this.i, this.i + n)
    this.i += n
    return s
  }
  line() {
    const start = this.i
    while (this.i < this.buf.length && this.buf[this.i] !== 0x0a) this.i++
    const s = this.buf.subarray(start, this.i)
    this.i++ // 跳过换行
    return s
  }
  u16() {
    const v = this.buf[this.i] | (this.buf[this.i + 1] << 8)
    this.i += 2
    return v
  }
  i32() {
    const v =
      this.buf[this.i] |
      (this.buf[this.i + 1] << 8) |
      (this.buf[this.i + 2] << 16) |
      (this.buf[this.i + 3] << 24)
    this.i += 4
    return v
  }
  u32() {
    return this.i32() >>> 0
  }
  f64be() {
    const view = new DataView(this.buf.buffer, this.buf.byteOffset + this.i, 8)
    this.i += 8
    return view.getFloat64(0, false)
  }
}

function utf8(bytes) {
  return new TextDecoder('utf-8').decode(bytes)
}

/** Python raw_unicode_escape 解码 */
function decodeRawUnicodeEscape(bytes) {
  let s = ''
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i]
    if (b === 0x5c && i + 1 < bytes.length) {
      const e = bytes[i + 1]
      if (e === 0x75 && i + 5 < bytes.length) {
        s += String.fromCharCode(parseInt(utf8(bytes.subarray(i + 2, i + 6)), 16))
        i += 5
      } else if (e === 0x55 && i + 9 < bytes.length) {
        s += String.fromCodePoint(parseInt(utf8(bytes.subarray(i + 2, i + 10)), 16))
        i += 9
      } else if (e === 0x78 && i + 3 < bytes.length) {
        s += String.fromCharCode(parseInt(utf8(bytes.subarray(i + 2, i + 4)), 16))
        i += 3
      } else {
        const map = { 0x6e: '\n', 0x72: '\r', 0x74: '\t', 0x5c: '\\' }
        s += map[e] !== undefined ? map[e] : String.fromCharCode(e)
        i += 1
      }
    } else if (b >= 0x80) {
      s += String.fromCharCode(b) // Latin-1
    } else {
      s += String.fromCharCode(b)
    }
  }
  return s
}

/** 解析协议 0 的整数文本行（可能带尾缀 L，超大整数保真为字符串） */
function parseIntLine(text) {
  const s = text.trim().replace(/L$/, '')
  if (!/^-?\d+$/.test(s)) return 0
  const v = BigInt(s)
  const max = 9007199254740991n
  return v >= -max && v <= max ? Number(v) : v.toString()
}

/** 读取 n 字节小端补码整数（Python LONG1 / LONG4 的载荷） */
function readLittleEndianInt(r, n) {
  const bytes = r.take(n)
  let v = 0n
  for (let i = n - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[i])
  if (n > 0 && bytes[n - 1] & 0x80) v -= 1n << BigInt(8 * n)
  const max = 9007199254740991n
  return v >= -max && v <= max ? Number(v) : v.toString()
}

/** 解析 pickle（协议 0~4 常见操作码子集） */
export function parsePickle(bytes) {
  const r = new Reader(bytes)
  const stack = []
  const memo = []

  const popToMark = () => {
    const idx = stack.lastIndexOf(MARK)
    if (idx === -1) throw new Error('pickle 解析错误：缺少 mark')
    const items = stack.splice(idx + 1)
    stack.pop() // 移除 MARK
    return items
  }

  const memoGet = (idx) => {
    if (!(idx in memo)) throw new Error(`pickle 解析错误：memo 索引 ${idx} 不存在`)
    return memo[idx]
  }

  while (r.i < bytes.length) {
    const op = r.u8()
    switch (op) {
      case 0x28: // ( MARK
        stack.push(MARK)
        break
      case 0x2e: // . STOP
        return stack.length ? stack[stack.length - 1] : null
      case 0x64: {
        // d DICT
        popToMark()
        stack.push({})
        break
      }
      case 0x7d: // } EMPTY_DICT
        stack.push({})
        break
      case 0x73: {
        // s SETITEM
        const v = stack.pop()
        const k = stack.pop()
        stack[stack.length - 1][k] = v
        break
      }
      case 0x75: {
        // u SETITEMS
        const items = popToMark()
        const dict = stack[stack.length - 1]
        for (let i = 0; i + 1 < items.length; i += 2) dict[items[i]] = items[i + 1]
        break
      }
      case 0x6c: // l LIST
        stack.push(popToMark())
        break
      case 0x5d: // ] EMPTY_LIST
        stack.push([])
        break
      case 0x61: {
        // a APPEND
        const v = stack.pop()
        stack[stack.length - 1].push(v)
        break
      }
      case 0x65: {
        // e APPENDS
        const items = popToMark()
        stack[stack.length - 1].push(...items)
        break
      }
      case 0x56: // V UNICODE (协议0)
        stack.push(decodeRawUnicodeEscape(r.line()))
        break
      case 0x49: // I INT
        stack.push(parseIntLine(utf8(r.line())))
        break
      case 0x4c: // L LONG（协议 0 文本形式，带尾缀 L）
        stack.push(parseIntLine(utf8(r.line())))
        break
      case 0x46: // F FLOAT
        stack.push(parseFloat(utf8(r.line())))
        break
      case 0x4e: // N NONE
        stack.push(null)
        break
      case 0x70: // p PUT
        memo[parseInt(utf8(r.line()), 10)] = stack[stack.length - 1]
        break
      case 0x71: // q BINPUT
        memo[r.u8()] = stack[stack.length - 1]
        break
      case 0x67: {
        // g GET
        stack.push(memoGet(parseInt(utf8(r.line()), 10)))
        break
      }
      case 0x68: // h BINGET
        stack.push(memoGet(r.u8()))
        break
      case 0x6a: // j LONG_BINGET
        stack.push(memoGet(r.u32()))
        break
      case 0x72: // r LONG_BINPUT
        memo[r.u32()] = stack[stack.length - 1]
        break
      case 0x29: // ) EMPTY_TUPLE
        stack.push([])
        break
      case 0x74: // t TUPLE
        stack.push(popToMark())
        break
      case 0x85: // \x85 TUPLE1
      case 0x86: // \x86 TUPLE2
      case 0x87: {
        // \x87 TUPLE3
        const n = op - 0x84
        stack.push(stack.splice(stack.length - n, n))
        break
      }
      case 0x47: // G BINFLOAT（大端 IEEE754 双精度）
        stack.push(r.f64be())
        break
      case 0x80: // PROTO
        r.u8()
        break
      case 0x95: // FRAME
        r.take(8)
        break
      case 0x94: // MEMOIZE
        memo.push(stack[stack.length - 1])
        break
      case 0x8c: // SHORT_BINUNICODE
        stack.push(utf8(r.take(r.u8())))
        break
      case 0x58: {
        // X BINUNICODE
        const len = r.i32()
        stack.push(utf8(r.take(len >>> 0)))
        break
      }
      case 0x4b: // K BININT1
        stack.push(r.u8())
        break
      case 0x4d: // M BININT2
        stack.push(r.u16())
        break
      case 0x4a: // J BININT4
        stack.push(r.i32())
        break
      case 0x8a: // \x8a LONG1：1 字节长度 + 小端补码
        stack.push(readLittleEndianInt(r, r.u8()))
        break
      case 0x8b: // \x8b LONG4：4 字节长度 + 小端补码
        stack.push(readLittleEndianInt(r, r.u32()))
        break
      case 0x88: // NEWTRUE
        stack.push(true)
        break
      case 0x89: // NEWFALSE
        stack.push(false)
        break
      default:
        throw new Error(`不支持的 pickle 操作码: 0x${op.toString(16)}`)
    }
  }
  throw new Error('pickle 解析错误：未遇到 STOP')
}

/** 把工程文件字节解析为原始对象：JSON（首字节 '{'）或 pickle */
export function parseLegacyPayload(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  if (u8[0] === 0x7b) {
    return JSON.parse(new TextDecoder('utf-8').decode(u8))
  }
  return parsePickle(u8)
}
