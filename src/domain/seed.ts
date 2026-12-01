/**
 * 模拟主数据 —— 替代真实 WMS/MES 接口，让示例开箱可跑。
 * 接真实系统时，把这组 seed 换成 API 拉取即可，领域层与 UI 不用改。
 *
 * 业务设定：饮料/酒类整箱作业，按生产日期批次管理保质期，分常温与冷藏两个温层。
 */
import type { Sku, Location, Stock, Doc, DocLine } from './model'

export const SKUS: Sku[] = [
  { code: '1002001', name: '淡爽啤酒', spec: '500ml×12罐/箱', unit: '箱', barcode: 'SKU:1002001', shelfLifeDays: 180, tempZone: 'ambient' },
  { code: '1002002', name: '精酿白啤', spec: '330ml×24瓶/箱', unit: '箱', barcode: 'SKU:1002002', shelfLifeDays: 120, tempZone: 'chilled' },
  { code: '1002003', name: '橙味汽水', spec: '1L×12瓶/箱', unit: '箱', barcode: 'SKU:1002003', shelfLifeDays: 270, tempZone: 'ambient' },
  { code: '1002004', name: '包装饮用水', spec: '550ml×24瓶/箱', unit: '箱', barcode: 'SKU:1002004', shelfLifeDays: 365, tempZone: 'ambient' },
  { code: '1002005', name: '干红葡萄酒', spec: '750ml×6瓶/箱', unit: '箱', barcode: 'SKU:1002005', shelfLifeDays: 3650, tempZone: 'ambient' }
]

export const LOCATIONS: Location[] = [
  { code: 'A-01-02-01', zone: 'A区', aisle: '01', rack: '02', level: '01', barcode: 'LOC:A-01-02-01', tempZone: 'ambient' },
  { code: 'A-01-02-02', zone: 'A区', aisle: '01', rack: '02', level: '02', barcode: 'LOC:A-01-02-02', tempZone: 'ambient' },
  { code: 'A-01-03-01', zone: 'A区', aisle: '01', rack: '03', level: '01', barcode: 'LOC:A-01-03-01', tempZone: 'ambient' },
  { code: 'A-01-03-02', zone: 'A区', aisle: '01', rack: '03', level: '02', barcode: 'LOC:A-01-03-02', tempZone: 'ambient' },
  { code: 'B-02-01-01', zone: 'B区', aisle: '02', rack: '01', level: '01', barcode: 'LOC:B-02-01-01', tempZone: 'ambient' },
  { code: 'B-02-01-02', zone: 'B区', aisle: '02', rack: '01', level: '02', barcode: 'LOC:B-02-01-02', tempZone: 'ambient' },
  { code: 'C-03-05-01', zone: 'C区', aisle: '03', rack: '05', level: '01', barcode: 'LOC:C-03-05-01', tempZone: 'chilled' },
  { code: 'C-03-05-02', zone: 'C区', aisle: '03', rack: '05', level: '02', barcode: 'LOC:C-03-05-02', tempZone: 'chilled' }
]

/** 批次按生产日期编码：饮料/酒类按班次灌装批次管理，先进先出 */
export const BATCHES = ['20261101', '20261115', '20261201']

function line(id: string, sku: string, location: string, expected: number, batch = BATCHES[0], toLocation?: string): DocLine {
  return { id, sku, batch, location, toLocation, expectedQty: expected, actualQty: 0, scanned: false, status: 'pending' }
}

/**
 * 库存样本，特意埋了两条预警数据：
 * - 淡爽啤酒 批次 20260620（保质期 180 天）→ 临期
 * - 橙味汽水 批次 20260215（保质期 270 天）→ 已过期
 */
export function seedStocks(): Stock[] {
  const now = Date.now()
  return [
    { sku: '1002001', location: 'A-01-02-01', batch: '20261101', qty: 120, locked: 20, updatedAt: now },
    { sku: '1002001', location: 'A-01-02-02', batch: '20260620', qty: 40, locked: 0, updatedAt: now },
    { sku: '1002002', location: 'C-03-05-01', batch: '20261115', qty: 80, locked: 0, updatedAt: now },
    { sku: '1002003', location: 'A-01-03-01', batch: '20261101', qty: 45, locked: 10, updatedAt: now },
    { sku: '1002003', location: 'A-01-03-02', batch: '20260215', qty: 12, locked: 0, updatedAt: now },
    { sku: '1002004', location: 'B-02-01-01', batch: '20261201', qty: 200, locked: 0, updatedAt: now },
    { sku: '1002005', location: 'B-02-01-02', batch: '20261115', qty: 60, locked: 15, updatedAt: now }
  ]
}

export function seedDocs(): Doc[] {
  const now = Date.now()
  return [
    {
      id: 'RCV-001', type: 'receive', refNo: 'ASN20261201001', status: 'pending',
      warehouse: '酒类成品库', createdAt: now, updatedAt: now,
      lines: [
        line('RCV-001-L1', '1002001', 'A-01-02-01', 50),
        line('RCV-001-L2', '1002002', 'C-03-05-01', 30, BATCHES[1]),
        line('RCV-001-L3', '1002004', 'B-02-01-01', 100, BATCHES[2])
      ]
    },
    {
      id: 'PCK-001', type: 'pick', refNo: 'OUT20261201005', status: 'pending',
      warehouse: '饮料成品库', createdAt: now, updatedAt: now,
      lines: [
        line('PCK-001-L1', '1002003', 'A-01-03-01', 12),
        line('PCK-001-L2', '1002004', 'B-02-01-01', 25, BATCHES[2])
      ]
    },
    {
      id: 'CNT-001', type: 'count', refNo: 'PD20261201-A', status: 'pending',
      warehouse: '酒类成品库', createdAt: now, updatedAt: now,
      lines: [
        line('CNT-001-L1', '1002001', 'A-01-02-01', 120),
        line('CNT-001-L2', '1002005', 'B-02-01-02', 60, BATCHES[1])
      ]
    },
    {
      id: 'MOV-001', type: 'move', refNo: 'MV20261201002', status: 'pending',
      warehouse: '酒类成品库', createdAt: now, updatedAt: now,
      lines: [
        // 常温 → 常温，正常
        line('MOV-001-L1', '1002001', 'A-01-02-01', 20, BATCHES[0], 'A-01-02-02'),
        // 冷藏 → 常温，温层不符，用于演示拦截
        line('MOV-001-L2', '1002002', 'C-03-05-01', 10, BATCHES[1], 'B-02-01-02')
      ]
    }
  ]
}

export function skuName(code: string): string {
  return SKUS.find((s) => s.code === code)?.name ?? code
}

/** 计量单位：饮料/酒类按箱作业，界面上"应扫 50 箱"比"应扫 50"清楚 */
export function skuUnit(code: string): string {
  return SKUS.find((s) => s.code === code)?.unit ?? ''
}

export function locationLabel(code: string): string {
  return LOCATIONS.find((l) => l.code === code)?.code ?? code
}
