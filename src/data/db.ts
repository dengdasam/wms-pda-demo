/**
 * IndexedDB 持久化 —— 单据、库存、作业日志。
 * 与象棋项目同款极简封装；Web 与 Capacitor WebView 均可用，离线作业数据不丢。
 */
import type { Doc, Stock, WorkLog } from '../domain/model'
import { seedDocs, seedStocks } from '../domain/seed'

const DB_NAME = 'wms-pda-demo'
const DB_VERSION = 1
const STORES = ['docs', 'stocks', 'logs'] as const

let dbPromise: Promise<IDBDatabase> | null = null

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('stocks')) db.createObjectStore('stocks', { keyPath: ['sku', 'location', 'batch'] })
      if (!db.objectStoreNames.contains('logs')) {
        const s = db.createObjectStore('logs', { keyPath: 'id' })
        s.createIndex('docId', 'docId', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

/**
 * 去掉 Vue 响应式 Proxy —— IndexedDB 结构化克隆不接受 Proxy 对象。
 * 所有 put 写入前统一走这里，调用方传 ref/reactive 数据也安全。
 */
function toPlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDB().then((db) => new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = fn(t.objectStore(store))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  }))
}

export const store = {
  async seedIfEmpty() {
    const docs = await this.getDocs()
    if (docs.length === 0) {
      for (const d of seedDocs()) await this.saveDoc(d)
      for (const s of seedStocks()) await this.saveStock(s)
    }
  },
  async saveDoc(d: Doc) { return tx('docs', 'readwrite', (s) => s.put(toPlain(d))) },
  async getDocs(): Promise<Doc[]> { return tx('docs', 'readonly', (s) => s.getAll()) },
  async getDoc(id: string): Promise<Doc | undefined> { return tx('docs', 'readonly', (s) => s.get(id)) },

  async saveStock(s: Stock) { return tx('stocks', 'readwrite', (o) => o.put(toPlain(s))) },
  async saveStocks(stocks: Stock[]) {
    const db = await openDB()
    return new Promise<void>((resolve, reject) => {
      const t = db.transaction('stocks', 'readwrite')
      const os = t.objectStore('stocks')
      for (const s of stocks) os.put(toPlain(s))
      t.oncomplete = () => resolve()
      t.onerror = () => reject(t.error)
    })
  },
  async getStocks(): Promise<Stock[]> { return tx('stocks', 'readonly', (s) => s.getAll()) },

  async addLog(log: WorkLog) { return tx('logs', 'readwrite', (s) => s.put(toPlain(log))) },
  async getLogs(docId?: string): Promise<WorkLog[]> {
    if (!docId) return tx('logs', 'readonly', (s) => s.getAll())
    const db = await openDB()
    return new Promise((resolve, reject) => {
      const req = db.transaction('logs', 'readonly').objectStore('logs').index('docId').getAll(docId)
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
  },

  /** 清空三张表并重新写入种子数据（演示用，设置页调用） */
  async reset(): Promise<void> {
    const db = await openDB()
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction([...STORES], 'readwrite')
      for (const name of STORES) t.objectStore(name).clear()
      t.oncomplete = () => resolve()
      t.onerror = () => reject(t.error)
    })
    for (const d of seedDocs()) await this.saveDoc(d)
    for (const s of seedStocks()) await this.saveStock(s)
  }
}
