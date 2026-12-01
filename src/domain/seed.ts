/**
 * 模拟主数据 —— 替代真实 WMS/MES 接口，让示例开箱可跑。
 * 接真实系统时，把这组 seed 换成 API 拉取即可，领域层与 UI 不用改。
 */
import type { Sku, Location, Stock, Doc, DocLine } from './model'

export const SKUS: Sku[] = [
  { code: '1002001', name: '热轧线材', spec: 'Φ5.5mm', unit: '件', barcode: 'SKU:1002001' },
  { code: '1002002', name: '热轧螺纹钢', spec: 'HRB400E Φ12mm', unit: '件', barcode: 'SKU:1002002' },
  { code: '1002003', name: '冷轧板卷', spec: 'SPCC 1.0×1250mm', unit: '卷', barcode: 'SKU:1002003' },
  { code: '1002004', name: '镀锌钢管', spec: 'DN25×3.2mm', unit: '根', barcode: 'SKU:1002004' },
  { code: '1002005', name: '型钢槽钢', spec: 'Q235B 10#', unit: '根', barcode: 'SKU:1002005' }
]

export const LOCATIONS: Location[] = [
  { code: 'A-01-02-01', zone: 'A区', aisle: '01', rack: '02', level: '01', barcode: 'LOC:A-01-02-01' },
  { code: 'A-01-02-02', zone: 'A区', aisle: '01', rack: '02', level: '02', barcode: 'LOC:A-01-02-02' },
  { code: 'A-01-03-01', zone: 'A区', aisle: '01', rack: '03', level: '01', barcode: 'LOC:A-01-03-01' },
  { code: 'B-02-01-01', zone: 'B区', aisle: '02', rack: '01', level: '01', barcode: 'LOC:B-02-01-01' },
  { code: 'B-02-01-02', zone: 'B区', aisle: '02', rack: '01', level: '02', barcode: 'LOC:B-02-01-02' },
  { code: 'C-03-05-01', zone: 'C区', aisle: '03', rack: '05', level: '01', barcode: 'LOC:C-03-05-01' }
]

export const BATCHES = ['B260101', 'B260102', 'B260103']

function line(id: string, sku: string, location: string, expected: number, batch = BATCHES[0], toLocation?: string): DocLine {
  return { id, sku, batch, location, toLocation, expectedQty: expected, actualQty: 0, scanned: false, status: 'pending' }
}

export function seedStocks(): Stock[] {
  const now = Date.now()
  return [
    { sku: '1002001', location: 'A-01-02-01', batch: BATCHES[0], qty: 120, locked: 20, updatedAt: now },
    { sku: '1002002', location: 'A-01-02-02', batch: BATCHES[1], qty: 80, locked: 0, updatedAt: now },
    { sku: '1002003', location: 'A-01-03-01', batch: BATCHES[0], qty: 45, locked: 10, updatedAt: now },
    { sku: '1002004', location: 'B-02-01-01', batch: BATCHES[2], qty: 200, locked: 0, updatedAt: now },
    { sku: '1002005', location: 'B-02-01-02', batch: BATCHES[1], qty: 60, locked: 15, updatedAt: now }
  ]
}

export function seedDocs(): Doc[] {
  const now = Date.now()
  return [
    {
      id: 'RCV-001', type: 'receive', refNo: 'ASN20261201001', status: 'pending',
      warehouse: '主原料库', createdAt: now, updatedAt: now,
      lines: [
        line('RCV-001-L1', '1002001', 'A-01-02-01', 50),
        line('RCV-001-L2', '1002002', 'A-01-02-02', 30, BATCHES[1]),
        line('RCV-001-L3', '1002004', 'B-02-01-01', 100, BATCHES[2])
      ]
    },
    {
      id: 'PCK-001', type: 'pick', refNo: 'OUT20261201005', status: 'pending',
      warehouse: '成品库', createdAt: now, updatedAt: now,
      lines: [
        line('PCK-001-L1', '1002003', 'A-01-03-01', 12),
        line('PCK-001-L2', '1002004', 'B-02-01-01', 25, BATCHES[2])
      ]
    },
    {
      id: 'CNT-001', type: 'count', refNo: 'PD20261201-A', status: 'pending',
      warehouse: '主原料库', createdAt: now, updatedAt: now,
      lines: [
        line('CNT-001-L1', '1002001', 'A-01-02-01', 120),
        line('CNT-001-L2', '1002005', 'B-02-01-02', 60, BATCHES[1])
      ]
    },
    {
      id: 'MOV-001', type: 'move', refNo: 'MV20261201002', status: 'pending',
      warehouse: '主原料库', createdAt: now, updatedAt: now,
      lines: [
        line('MOV-001-L1', '1002002', 'A-01-02-02', 20, BATCHES[1], 'C-03-05-01')
      ]
    }
  ]
}

export function skuName(code: string): string {
  return SKUS.find((s) => s.code === code)?.name ?? code
}

export function locationLabel(code: string): string {
  return LOCATIONS.find((l) => l.code === code)?.code ?? code
}
