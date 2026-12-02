/**
 * 领域层自检 —— 不依赖浏览器，node 直接跑。
 * 覆盖条码解析、单据扫描、库位校验、库存增减、盘点差异、保质期、温层、FEFO。
 */
import assert from 'node:assert/strict'
import { parseBarcode, matchExpectation } from '../src/domain/barcode.ts'
import { scanLine, findLineByBarcode, adjustStock, validatePick, countDiff } from '../src/domain/flows.ts'
import { seedDocs, seedStocks } from '../src/domain/seed.ts'
import { shelfInfo, shelfSummary, fefoSuggest } from '../src/domain/shelf.ts'
import { validateTempZone } from '../src/domain/zone.ts'
import { OPERATORS, operatorById, canAccess, docTypesOf, roleScope } from '../src/domain/operator.ts'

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

// 5. 移库：来源减少 + 目标增加（目标库位可能已有其他批次，按库位合计）
const moveDoc = seedDocs()[3]
const mv = scanLine(moveDoc, 'MOV-001-L1', 20, seedStocks())
const qtyAt = (list, sku, loc) => list.filter((s) => s.sku === sku && s.location === loc).reduce((n, s) => n + s.qty, 0)
assert.equal(qtyAt(mv.stocks, '1002001', 'A-01-02-01'), 100)
assert.equal(qtyAt(mv.stocks, '1002001', 'A-01-02-02'), 60)
assert.ok(mv.stocks.some((s) => s.sku === '1002001' && s.location === 'A-01-02-02' && s.batch === '20261101'),
  '移库应保留批次，目标库位新增同批次库存行')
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

// 8. 保质期：正常 / 临期 / 过期三档（基准日固定为 2026-12-01）
const NOW = Date.UTC(2026, 11, 1)
assert.equal(shelfInfo('1002001', '20261101', NOW).state, 'ok')      // 到期 2027-04-30
assert.equal(shelfInfo('1002001', '20260620', NOW).state, 'near')    // 到期 2026-12-17，剩 16 天
assert.equal(shelfInfo('1002001', '20260620', NOW).days, 16)
assert.equal(shelfInfo('1002003', '20260215', NOW).state, 'expired') // 到期 2026-11-12
assert.equal(shelfInfo('1002003', '20260215', NOW).days, -19)
assert.equal(shelfInfo('1002001', 'UNKNOWN', NOW).state, 'unknown')
console.log('✓ 保质期三档判定')

// 9. 库存保质期汇总：种子数据里应有 1 条临期、1 条过期
const sum = shelfSummary(seedStocks(), NOW)
assert.equal(sum.near, 1); assert.equal(sum.expired, 1)
console.log('✓ 临期/过期汇总')

// 10. 温层校验：精酿白啤只能进冷藏库位
assert.equal(validateTempZone('1002002', 'C-03-05-01'), null)
assert.ok(validateTempZone('1002002', 'B-02-01-02').includes('温层不符'))
assert.equal(validateTempZone('1002001', 'A-01-02-01'), null)
console.log('✓ 温层校验')

// 11. FEFO：同物料优先最早到期批次，且必须跳过过期批次
const fefo = fefoSuggest('1002001', seedStocks(), NOW)
assert.equal(fefo.batch, '20260620')
assert.equal(fefo.location, 'A-01-02-02')
// 橙味汽水有 20261101（正常）与 20260215（已过期），应推荐前者
assert.equal(fefoSuggest('1002003', seedStocks(), NOW).batch, '20261101')
// 只有过期批次时不应推荐
const onlyExpired = seedStocks().filter((s) => !(s.sku === '1002003' && s.batch === '20261101'))
assert.equal(fefoSuggest('1002003', onlyExpired, NOW), null)
assert.equal(fefoSuggest('9999999', seedStocks(), NOW), null)
console.log('✓ FEFO 先到期先出（跳过过期批次）')

// 12. 岗位权限：入口可见性与单据范围
const receiver = OPERATORS.find((o) => o.role === 'receiver')
const picker = OPERATORS.find((o) => o.role === 'picker')
const supervisor = OPERATORS.find((o) => o.role === 'supervisor')
assert.equal(canAccess(receiver, 'receive'), true)
assert.equal(canAccess(receiver, 'pick'), false)
assert.equal(canAccess(receiver, 'stock'), true)          // 库存与日志所有岗位可看
assert.equal(canAccess(receiver, 'logs'), true)
assert.deepEqual(docTypesOf(picker), ['pick'])            // 拣货员只看拣货单
assert.equal(docTypesOf(supervisor).length, 4)            // 主管四类单据全看
assert.equal(receiver.pages.length, 4)
assert.equal(operatorById('not-exist').id, OPERATORS[0].id) // 未知 id 回退默认
assert.ok(roleScope(supervisor).includes('全部'))
console.log('✓ 岗位权限与单据范围')

console.log('\n全部领域层自检通过')
