import { ref } from 'vue'
import type { Doc, Stock, WorkLog } from '../domain/model'
import { store } from '../data/db'

/** 全局作业数据：单据、库存、日志。所有页面共享同一份响应式状态。 */
const docs = ref<Doc[]>([])
const stocks = ref<Stock[]>([])
const logs = ref<WorkLog[]>([])
const ready = ref(false)

async function init() {
  if (ready.value) return
  await store.seedIfEmpty()
  docs.value = await store.getDocs()
  stocks.value = await store.getStocks()
  logs.value = (await store.getLogs()).sort((a, b) => a.at - b.at)
  ready.value = true
}

async function updateDoc(doc: Doc) {
  await store.saveDoc(doc)
  const i = docs.value.findIndex((d) => d.id === doc.id)
  if (i >= 0) docs.value[i] = doc
  else docs.value.push(doc)
}

async function updateStocks(next: Stock[]) {
  await store.saveStocks(next)
  stocks.value = next
}

async function addLog(docId: string, action: string, detail: string) {
  const log: WorkLog = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, docId, action, detail, at: Date.now() }
  await store.addLog(log)
  logs.value.push(log)
}

/** 重置演示数据：清库表 → 重新种子，用于反复演示同一套流程 */
async function resetData() {
  ready.value = false
  await store.reset()
  docs.value = await store.getDocs()
  stocks.value = await store.getStocks()
  logs.value = []
  ready.value = true
}

function docById(id: string) { return docs.value.find((d) => d.id === id) }
function docsByType(type: Doc['type']) { return docs.value.filter((d) => d.type === type) }

export function useWorkData() {
  return { docs, stocks, logs, ready, init, updateDoc, updateStocks, addLog, resetData, docById, docsByType }
}
