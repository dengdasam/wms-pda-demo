/**
 * 作业员与岗位权限 —— 不同岗位能进的入口、能处理的单据类型不同。
 *
 * 这是示例级的"前端可见性控制"，只解决 PDA 上不出现无关入口的问题；
 * 真实系统必须由服务端按 token 校验，前端隐藏不能当安全边界。
 */
import type { Doc } from './model'
import type { PageKey } from '../nav'

export type Role = 'receiver' | 'picker' | 'counter' | 'supervisor'

export interface Operator {
  id: string
  name: string
  code: string
  role: Role
  roleLabel: string
  warehouse: string
  /** 该岗位可进入的功能入口 */
  pages: PageKey[]
}

/** 所有岗位都能看的两项：库存与日志（只读） */
const COMMON: PageKey[] = ['stock', 'logs']

export const OPERATORS: Operator[] = [
  {
    id: 'op-zhang',
    name: '张伟',
    code: 'EMP-0231',
    role: 'receiver',
    roleLabel: '收货员',
    warehouse: '酒类成品库',
    pages: ['receive', 'docs', ...COMMON]
  },
  {
    id: 'op-li',
    name: '李娜',
    code: 'EMP-0418',
    role: 'picker',
    roleLabel: '拣货员',
    warehouse: '饮料成品库',
    pages: ['pick', 'docs', ...COMMON]
  },
  {
    id: 'op-wang',
    name: '王强',
    code: 'EMP-0507',
    role: 'counter',
    roleLabel: '盘点员',
    warehouse: '酒类成品库',
    pages: ['count', 'docs', ...COMMON]
  },
  {
    id: 'op-chen',
    name: '陈主管',
    code: 'EMP-0002',
    role: 'supervisor',
    roleLabel: '库管主管',
    warehouse: '全库',
    pages: ['receive', 'pick', 'count', 'move', 'stock', 'docs', 'logs']
  }
]

export const DEFAULT_OPERATOR_ID = OPERATORS[0].id

/** 入口 → 对应单据类型（库存/单据/日志不对应单据） */
const PAGE_DOC_TYPE: Partial<Record<PageKey, Doc['type']>> = {
  receive: 'receive',
  pick: 'pick',
  count: 'count',
  move: 'move'
}

export function operatorById(id: string): Operator {
  return OPERATORS.find((o) => o.id === id) ?? OPERATORS[0]
}

export function canAccess(op: Operator, key: PageKey): boolean {
  return op.pages.includes(key)
}

/** 该岗位可处理的单据类型，用于单据中心过滤 */
export function docTypesOf(op: Operator): Doc['type'][] {
  return op.pages.map((p) => PAGE_DOC_TYPE[p]).filter((t): t is Doc['type'] => !!t)
}

/** 岗位职责描述，展示在"我的"页面 */
export function roleScope(op: Operator): string {
  if (op.role === 'supervisor') return '全部作业与全部单据'
  const job = op.pages.filter((p) => PAGE_DOC_TYPE[p]).length
  return `${job} 类作业 · 仅本岗位单据`
}
