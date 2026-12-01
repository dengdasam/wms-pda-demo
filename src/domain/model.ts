/**
 * WMS PDA 领域模型
 * 单据、库位、库存、条码 —— 五个作业流程共用的数据结构。
 * 纯类型定义，无框架依赖。
 */

export type DocType = 'receive' | 'pick' | 'count' | 'move'
export type DocStatus = 'pending' | 'processing' | 'done' | 'cancelled'

/** 温层：饮料/酒类分常温与冷藏，错温层存放会破坏品质 */
export type TempZone = 'ambient' | 'chilled'

/** 物料 / SKU */
export interface Sku {
  code: string       // 物料编码（条码主体）
  name: string
  spec: string
  unit: string
  barcode: string    // 完整条码
  shelfLifeDays: number  // 保质期天数，配合生产日期批次算临期
  tempZone: TempZone     // 要求存放温层
}

/** 库位 */
export interface Location {
  code: string       // 库位编码，如 A-01-02-03
  zone: string       // 库区
  aisle: string      // 巷道
  rack: string       // 货架
  level: string      // 层
  barcode: string
  tempZone: TempZone // 该库位所属温层
}

/** 库存（某物料在某库位的数量） */
export interface Stock {
  sku: string
  location: string
  batch: string
  qty: number
  locked: number     // 锁定量（已分配未出库）
  updatedAt: number
}

/** 单据明细行 */
export interface DocLine {
  id: string
  sku: string
  batch: string
  location: string       // 收货=目标库位；拣货=来源库位；盘点=盘点库位；移库=来源库位
  toLocation?: string    // 移库目标库位
  expectedQty: number
  actualQty: number
  scanned: boolean
  status: 'pending' | 'done' | 'short' | 'over'
  note?: string
}

/** 作业单据 */
export interface Doc {
  id: string
  type: DocType
  refNo: string          // 外部单号（ASN / 出库单号 / 盘点单号）
  status: DocStatus
  warehouse: string
  lines: DocLine[]
  createdAt: number
  updatedAt: number
  finishedAt?: number
  operator?: string
}

/** 扫码事件 */
export interface ScanResult {
  raw: string
  kind: 'sku' | 'location' | 'batch' | 'doc' | 'unknown'
  code: string
  source: 'camera' | 'keyboard' | 'simulation'
  at: number
}

/** 作业日志（每一步操作留痕，PDA 场景审计刚需） */
export interface WorkLog {
  id: string
  docId: string
  action: string
  detail: string
  at: number
}
