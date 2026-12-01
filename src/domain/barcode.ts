/**
 * 条码解析 —— 支持常见 WMS 条码格式，Web 模拟扫码与原生扫码共用。
 *
 * 支持的格式：
 *   SKU:<code>      物料条码
 *   LOC:<code>      库位条码
 *   B:<batch>       批次条码
 *   DOC:<refNo>     单据条码
 *   纯数字/字母      默认按 SKU 处理
 */
import type { ScanResult } from './model'

const PREFIX_MAP: Record<string, ScanResult['kind']> = {
  SKU: 'sku',
  LOC: 'location',
  B: 'batch',
  DOC: 'doc'
}

export function parseBarcode(raw: string, source: ScanResult['source'] = 'simulation'): ScanResult {
  const text = (raw ?? '').trim()
  const at = Date.now()
  if (!text) return { raw: text, kind: 'unknown', code: '', source, at }

  const colon = text.indexOf(':')
  if (colon > 0) {
    const prefix = text.slice(0, colon).toUpperCase()
    const code = text.slice(colon + 1).trim()
    const kind = PREFIX_MAP[prefix] ?? 'unknown'
    return { raw: text, kind, code, source, at }
  }

  // 库位格式 A-01-02-03 直接识别为库位
  if (/^[A-Z]-\d{2}-\d{2}-\d{2}$/i.test(text)) {
    return { raw: text, kind: 'location', code: text.toUpperCase(), source, at }
  }

  return { raw: text, kind: 'sku', code: text, source, at }
}

/** 判断扫码是否符合预期类型，返回错误提示（可为空） */
export function matchExpectation(scan: ScanResult, expected: ScanResult['kind'] | 'any'): string | null {
  if (scan.kind === 'unknown') return `无法识别的条码：${scan.raw}`
  if (expected !== 'any' && scan.kind !== expected) {
    const names: Record<string, string> = { sku: '物料', location: '库位', batch: '批次', doc: '单据' }
    return `期望扫描${names[expected] ?? expected}，实际是${names[scan.kind] ?? scan.kind}`
  }
  return null
}
