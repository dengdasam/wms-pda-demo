<script setup lang="ts">
import { ref, computed } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import DocCard from '../components/DocCard.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { scanLine, findLineByBarcode } from '../domain/flows'
import { skuName, skuUnit } from '../domain/seed'
import type { Doc, ScanResult } from '../domain/model'

const { docs, docsByType, updateDoc, updateStocks, addLog, stocks } = useWorkData()
const { activeDocId, setContext, setFeedback, pushScan } = useSession()
const doc = computed(() => {
  const hit = docs.value.find((d) => d.id === activeDocId.value)
  if (hit && hit.type === 'receive') return hit
  return docsByType('receive')[0]
})
const activeLineId = ref<string | null>(null)
const qty = ref<number>(0)
const feedback = ref<{ ok: boolean; text: string } | null>(null)
const busy = ref(false)

function showFeedback(ok: boolean, text: string) {
  feedback.value = { ok, text }
  setFeedback(ok, text)
}

const activeLine = computed(() => doc.value?.lines.find((l) => l.id === activeLineId.value))

function onScan(scan: ScanResult) {
  feedback.value = null
  pushScan(scan)
  if (!doc.value) return

  if (scan.kind === 'doc') {
    if (scan.code === doc.value.refNo) { showFeedback(true, `单据 ${scan.code} 已打开`); setContext(doc.value.id, null) }
    else showFeedback(false, `单据不匹配：${scan.code}`)
    return
  }

  const { line, error } = findLineByBarcode(doc.value, scan.raw)
  if (error || !line) { showFeedback(false, error || '未找到明细行'); return }
  activeLineId.value = line.id
  qty.value = line.expectedQty
  showFeedback(true, `已选中：${skuName(line.sku)}，应扫 ${line.expectedQty}`)
  setContext(doc.value.id, line.id)
}

async function confirm() {
  if (!doc.value || !activeLine.value || busy.value) return
  busy.value = true
  const result = scanLine(doc.value, activeLine.value.id, Number(qty.value), stocks.value)
  if (!result.ok || !result.doc) {
    showFeedback(false, result.message)
  } else {
    await updateDoc(result.doc)
    if (result.stocks) await updateStocks(result.stocks)
    await addLog(result.doc.id, '收货扫描', `${activeLine.value.sku} × ${qty.value}：${result.message}`)
    showFeedback(true, result.message)
    activeLineId.value = null
    setContext(doc.value.id, null)
  }
  busy.value = false
}
</script>

<template>
  <div>
    <div class="card">
      <div class="card-title">① 扫描收货单 / 物料条码</div>
      <ScanBox placeholder="扫 ASN 单号或物料条码" @scan="onScan" />
    </div>

    <div class="card" v-if="activeLine">
      <div class="card-title">② 确认数量 <span class="sub">{{ skuName(activeLine.sku) }} · {{ activeLine.location }}</span></div>
      <div class="qty-row">
        <input type="number" min="1" v-model.number="qty" />
        <span class="unit">应扫 {{ activeLine.expectedQty }} {{ skuUnit(activeLine.sku) }}</span>
      </div>
      <div class="btn-row">
        <button class="btn" @click="activeLineId = null">取消</button>
        <button class="btn primary" :disabled="busy" @click="confirm">确认收货</button>
      </div>
    </div>

    <DocCard v-if="doc" :doc="doc" @pick="(id) => { activeLineId = id; qty = doc!.lines.find(l => l.id === id)?.expectedQty || 0; setContext(doc!.id, id) }" />
  </div>
</template>
