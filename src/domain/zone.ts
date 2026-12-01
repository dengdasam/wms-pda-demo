/**
 * 温层管理 —— 常温 / 冷藏。
 * 酒类与饮料有各自的存放要求，错温层上架会让品质受损，PDA 必须在扫库位时就拦住。
 */
import type { TempZone } from './model'
import { LOCATIONS, SKUS, skuName } from './seed'

export function tempLabel(zone: TempZone): string {
  return zone === 'chilled' ? '冷藏' : '常温'
}

/** 物料要求的温层 */
export function skuTemp(code: string): TempZone | null {
  return SKUS.find((s) => s.code === code)?.tempZone ?? null
}

/** 库位所属温层 */
export function locationTemp(code: string): TempZone | null {
  return LOCATIONS.find((l) => l.code === code)?.tempZone ?? null
}

/**
 * 校验物料能否放到该库位。
 * 返回 null 表示通过，否则返回给作业员看的错误文案。
 */
export function validateTempZone(sku: string, location: string): string | null {
  const need = skuTemp(sku)
  const has = locationTemp(location)
  if (!need || !has || need === has) return null
  return `温层不符：${skuName(sku)} 需${tempLabel(need)}存放，${location} 为${tempLabel(has)}库位`
}
