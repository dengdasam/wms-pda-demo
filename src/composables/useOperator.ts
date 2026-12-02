import { computed, ref } from 'vue'
import { DEFAULT_OPERATOR_ID, OPERATORS, canAccess, docTypesOf, operatorById } from '../domain/operator'
import type { PageKey } from '../nav'

const STORAGE_KEY = 'wms-pda-operator'

function load(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved && OPERATORS.some((o) => o.id === saved) ? saved : DEFAULT_OPERATOR_ID
  } catch {
    return DEFAULT_OPERATOR_ID
  }
}

/** 当前登录作业员（示例用本地持久化，真实系统由登录态决定） */
const currentId = ref<string>(load())

const current = computed(() => operatorById(currentId.value))
const pages = computed(() => current.value.pages)

function allowed(key: PageKey): boolean {
  return canAccess(current.value, key)
}

/** 该岗位可处理的单据类型 */
const allowedDocTypes = computed(() => docTypesOf(current.value))

function switchTo(id: string) {
  if (!OPERATORS.some((o) => o.id === id)) return
  currentId.value = id
  try { localStorage.setItem(STORAGE_KEY, id) } catch { /* 隐私模式下忽略 */ }
}

export function useOperator() {
  return { operators: OPERATORS, currentId, current, pages, allowed, allowedDocTypes, switchTo }
}
