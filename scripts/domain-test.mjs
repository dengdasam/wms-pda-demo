/**
 * 领域层自检 —— 不依赖浏览器，node 直接跑。
 * 覆盖条码解析、单据扫描、库位校验、库存增减、盘点差异。
 */
import assert from 'node:assert/strict'
import { parseBarcode, matchExpectation } from '../src/domain/barcode.ts'
import { scanLine, findLineByBarcode, adjustStock, validatePick, countDiff } from '../src/domain/flows.ts'
import { seedDocs, seedStocks } from '../src/domain/seed.ts'

// 1. 条码解析
assert.equal(parseBarcode('SKU:1002001').kind, 'sku')
assert.equal(parseBarcode('LOC:A-01-02-01').kind, 'location')
assert.equal(parseBarcode('B20261101').kind, 'sku')
assert.equal(parseBarcode('B:20261101').kind, 'batch')
assert.equal(parseBarcode('DOC:ASN001').kind, 'doc')
assert.equal(matchExpectation(parseBarcode('LOC:X'), 'sku') !== null, true)
assert.equal(matchExpectation(parseBarcode('SKU:X'), 'sku'), null)
console.log('✓ 条码解析')

// 2. 收货：数量准确 + 库存增加
const receiveDoc = seedDocs()[0]
const r1 = scanLine(receiveDoc, 'RCV-001-L1', 50, seedStocks())
assert.equal(r1.ok, true)
assert.equal(r1.doc.lines[0].status, 'done')
assert.equal(r1.stocks.find((s) => s.sku === '1002001' && s.location === 'A-01-02-01').qty, 170)
console.log('✓ 收货扫描 + 库存回写')

// 3. 收货：数量超量标记
const r2 = scanLine(receiveDoc, 'RCV-001-L2', 35, seedStocks())
assert.equal(r2.doc.lines[1].status, 'over')
assert.ok(r2.message.includes('多扫'))
console.log('✓ 超量判定')

// 4. 拣货：库位校验
const pickDoc = seedDocs()[1]
const pickLine = pickDoc.lines[0]
assert.equal(validatePick(parseBarcode('LOC:A-01-03-01'), pickLine), null)
assert.ok(validatePick(parseBarcode('LOC:B-02-01-01'), pickLine).includes('库位不符'))
console.log('✓ 拣货库位校验')

// 5. 移库：来源减少 + 目标增加
const moveDoc = seedDocs()[3]
const mv = scanLine(moveDoc, 'MOV-001-L1', 20, seedStocks())
assert.equal(mv.stocks.find((s) => s.sku === '1002002' && s.location === 'A-01-02-02').qty, 60)
assert.equal(mv.stocks.find((s) => s.sku === '1002002' && s.location === 'C-03-05-01').qty, 20)
console.log('✓ 移库库存转移')

// 6. 盘点差异统计（用词按作业类型区分：盘亏而非少扫）
const countDoc = seedDocs()[2]
const c1 = scanLine(countDoc, 'CNT-001-L1', 120, seedStocks())
let s = c1.doc
const c2 = scanLine(s, 'CNT-001-L2', 55, seedStocks())
s = c2.doc
const d = countDiff(s)
assert.equal(d.done, 1); assert.equal(d.short, 1); assert.equal(d.over, 0)
assert.ok(c2.message.includes('盘亏'), `盘点偏差文案应为"盘亏"，实际：${c2.message}`)
console.log('✓ 盘点差异统计')

// 7. 库存增减不为负
const st = adjustStock(seedStocks(), '1002001', 'A-01-02-01', '20261101', -9999)
assert.equal(st.find((s) => s.sku === '1002001').qty, 0)
console.log('✓ 库存下限保护')

console.log('\n全部领域层自检通过')
