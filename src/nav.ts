/**
 * 导航定义 —— 首页功能入口与页面元信息集中在这里，
 * App 只负责渲染，HomeView 直接读 PAGES 生成入口网格。
 */
export type PageKey = 'receive' | 'pick' | 'count' | 'move' | 'stock' | 'docs' | 'logs'

export interface PageMeta {
  key: PageKey
  title: string
  /** 入口卡片上的一句话说明 */
  desc: string
  icon: string
  /** 是否属于带着单据作业的页面（决定是否显示作业信息卡与指导条） */
  job: boolean
}

export const PAGES: PageMeta[] = [
  { key: 'receive', title: '收货入库', desc: '扫单收货 · 数量校验 · 回写库存', icon: 'receive', job: true },
  { key: 'pick', title: '拣货出库', desc: '库位校验 · 不符拦截 · FEFO 建议', icon: 'pick', job: true },
  { key: 'count', title: '盘点', desc: '盲盘 / 明盘 · 差异统计', icon: 'count', job: true },
  { key: 'move', title: '移库上架', desc: '目标库位校验 · 温层管控', icon: 'move', job: true },
  { key: 'stock', title: '库存查询', desc: '按物料 / 库位 / 批次 · 保质期', icon: 'stock', job: false },
  { key: 'docs', title: '单据中心', desc: '全部单据 · 切换作业', icon: 'docs', job: false },
  { key: 'logs', title: '作业日志', desc: '操作留痕 · 审计追溯', icon: 'logs', job: false }
]

export function pageMeta(key: PageKey): PageMeta {
  return PAGES.find((p) => p.key === key) ?? PAGES[0]
}
