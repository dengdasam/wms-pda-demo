/**
 * 五个作业流程的纯函数 —— 可单测、与 UI 解耦。
 * 每个流程都做三件事：校验 → 更新单据行 → 更新库存。
 */
import type { Doc, DocLine, Stock, ScanResult } from './model'
import { parseBarcode } from './barcode'

export interface FlowResult {
  ok: boolean
  message: string
  doc?: Doc
  stocks?: Stock[]
  line?: DocLine
}

function cloneDoc(doc: Doc): Doc {
  return { ...doc, lines: doc.lines.map((l) => ({ ...l })) }
}

function gradeLine(line: DocLine): DocLine['status'] {
  const diff = line.actualQty - line.expectedQty
  if (diff === 0) return 'done'
  return diff < 0 ? 'short' : 'over'
}

function finishIfComplete(doc: Doc): Doc {
  const allScanned = doc.lines.every((l) => l.scanned)
  if (allScanned && doc.status === 'processing') {
    doc.status = 'done'
    doc.finishedAt = Date.now()
  }
  return doc
}

/** 各作业类型的数量偏差用词：盘点说盘盈/盘亏，其余说多扫/少扫等 */
const qtyWords: Record<Doc['type'], { over: string; short: string }> = {
  receive: { over: '多扫', short: '少扫' },
  pick: { over: '多拣', short: '少拣' },
  count: { over: '盘盈', short: '盘亏' },
  move: { over: '多移', short: '少移' }
}

/** 通用：按行 id 更新实扫数量 */
export function scanLine(doc: Doc, lineId: string, qty: number, stocks: Stock[]): FlowResult {
  const next = cloneDoc(doc)
  const line = next.lines.find((l) => l.id === lineId)
  if (!line) return { ok: false, message: '明细行不存在' }
  if (qty <= 0) return { ok: false, message: '数量必须大于 0' }
  if (line.status === 'done') return { ok: false, message: '该行已完成，不能重复扫描' }

  line.actualQty = qty
  line.scanned = true
  line.status = gradeLine(line)
  next.status = 'processing'
  next.updatedAt = Date.now()
  finishIfComplete(next)

  let nextStocks = stocks
  // 收货 / 盘点 / 移库入库：增加目标库位库存
  if (doc.type === 'receive') {
    nextStocks = adjustStock(stocks, line.sku, line.location, line.batch, qty)
  } else if (doc.type === 'move' && line.toLocation) {
    nextStocks = adjustStock(stocks, line.sku, line.location, line.batch, -qty)
    nextStocks = adjustStock(nextStocks, line.sku, line.toLocation, line.batch, qty)
  }

  const diff = qty - line.expectedQty
  const words = qtyWords[doc.type]
  const msg = diff === 0
    ? `扫描成功：${line.sku} × ${qty}，数量准确`
    : `扫描成功：${line.sku} × ${qty}，${diff > 0 ? `${words.over} ${diff}` : `${words.short} ${-diff}`}`
  return { ok: true, message: msg, doc: next, stocks: nextStocks, line }
}

/** 通用：按物料条码找当前单据的明细行 */
export function findLineByBarcode(doc: Doc, raw: string): { line?: DocLine; error?: string } {
  const scan = parseBarcode(raw)
  if (scan.kind !== 'sku') return { error: `期望物料条码，实际是 ${scan.kind}` }
  const line = doc.lines.find((l) => l.sku === scan.code)
  if (!line) return { error: `物料 ${scan.code} 不在本单明细中` }
  return { line }
}

/** 库存增减（无记录则新建）；数量不允许为负 */
export function adjustStock(stocks: Stock[], sku: string, location: string, batch: string, delta: number): Stock[] {
  const idx = stocks.findIndex((s) => s.sku === sku && s.location === location && s.batch === batch)
  if (idx < 0) {
    if (delta <= 0) return stocks
    return [...stocks, { sku, location, batch, qty: delta, locked: 0, updatedAt: Date.now() }]
  }
  return stocks.map((s, i) => i === idx
    ? { ...s, qty: Math.max(0, s.qty + delta), updatedAt: Date.now() }
    : s)
}

/** 拣货：扫码校验库位 + 物料，匹配后才允许确认 */
export function validatePick(scan: ScanResult, line: DocLine): string | null {
  if (scan.kind === 'location') {
    return scan.code === line.location ? null : `库位不符：应为 ${line.location}，实际 ${scan.code}`
  }
  if (scan.kind === 'sku') {
    return scan.code === line.sku ? null : `物料不符：应为 ${line.sku}，实际 ${scan.code}`
  }
  return '请扫描库位或物料条码'
}

/** 盘点差异汇总 */
export function countDiff(doc: Doc): { total: number; done: number; over: number; short: number } {
  const out = { total: doc.lines.length, done: 0, over: 0, short: 0 }
  for (const l of doc.lines) {
    if (l.status === 'done') out.done++
    else if (l.status === 'over') out.over++
    else if (l.status === 'short') out.short++
  }
  return out
}
