/**
 * 保质期与临期判定 —— 饮料/酒类的核心管理维度。
 *
 * 批次按生产日期编码（YYYYMMDD），临期天数 = 保质期 - 已存放天数。
 * 状态分三档：ok（正常）/ near（临期，剩余 ≤ 30 天）/ expired（已过期）。
 */
import type { Stock } from './model'
import { SKUS } from './seed'

export type ShelfState = 'ok' | 'near' | 'expired' | 'unknown'

export interface ShelfInfo {
  state: ShelfState
  /** 剩余天数，负数表示已过期天数 */
  days: number
  /** 到期时间戳 */
  expireAt: number | null
}

const DAY = 86400000
/** 临期阈值：剩余天数 ≤ 此值视为临期 */
export const NEAR_DAYS = 30

/** 从批次号解析生产日期（支持 YYYYMMDD，其他格式返回 null） */
export function batchDate(batch: string): number | null {
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec((batch ?? '').trim())
  if (!m) return null
  const y = Number(m[1]); const mo = Number(m[2]); const d = Number(m[3])
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  const t = Date.UTC(y, mo - 1, d)
  return Number.isFinite(t) ? t : null
}

/** 计算某物料某批次的保质期状态 */
export function shelfInfo(sku: string, batch: string, now = Date.now()): ShelfInfo {
  const s = SKUS.find((x) => x.code === sku)
  const prod = batchDate(batch)
  if (!s || prod === null) return { state: 'unknown', days: 0, expireAt: null }
  const expireAt = prod + s.shelfLifeDays * DAY
  const days = Math.ceil((expireAt - now) / DAY)
  const state: ShelfState = days < 0 ? 'expired' : days <= NEAR_DAYS ? 'near' : 'ok'
  return { state, days, expireAt }
}

/** 状态文案，用于界面徽章 */
export function shelfText(info: ShelfInfo): string {
  if (info.state === 'unknown') return '无保质期'
  if (info.state === 'expired') return `已过期 ${-info.days} 天`
  if (info.state === 'near') return `临期 ${info.days} 天`
  return `剩 ${info.days} 天`
}

/**
 * FEFO（先到期先出）建议：同物料中**未过期**且有余量的最早到期批次。
 * 过期批次不参与推荐（应走报废/隔离流程），全部过期时返回 null。
 */
export function fefoSuggest(sku: string, stocks: Stock[], now = Date.now()): Stock | null {
  const candidates = stocks
    .filter((s) => s.sku === sku && s.qty - s.locked > 0)
    .map((s) => ({ s, info: shelfInfo(sku, s.batch, now) }))
    .filter((x) => x.info.state === 'ok' || x.info.state === 'near')
    .sort((a, b) => (a.info.expireAt ?? Number.MAX_SAFE_INTEGER) - (b.info.expireAt ?? Number.MAX_SAFE_INTEGER))
  return candidates.length ? candidates[0].s : null
}

/** 汇总某组库存里临期 / 过期各多少条（同一批次可能分布在多个库位） */
export function shelfSummary(stocks: Stock[], now = Date.now()): { near: number; expired: number } {
  let near = 0; let expired = 0
  for (const s of stocks) {
    const { state } = shelfInfo(s.sku, s.batch, now)
    if (state === 'near') near++
    else if (state === 'expired') expired++
  }
  return { near, expired }
}
