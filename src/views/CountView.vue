<script setup lang="ts">
import { ref, computed } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import DocCard from '../components/DocCard.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { scanLine, findLineByBarcode, countDiff } from '../domain/flows'
import { skuName, skuUnit } from '../domain/seed'
import type { ScanResult } from '../domain/model'

const { docs, docsByType, updateDoc, updateStocks, addLog, stocks } = useWorkData()
const { activeDocId, setContext, setFeedback, pushScan } = useSession()
const doc = computed(() => {
  const hit = docs.value.find((d) => d.id === activeDocId.value)
  if (hit && hit.type === 'count') return hit
  return docsByType('count')[0]
})
const mode = ref<'blind' | 'open'>('blind')
const activeLineId = ref<string | null>(null)
const qty = ref<number>(0)
const feedback = ref<{ ok: boolean; text: string } | null>(null)
const busy = ref(false)

function showFeedback(ok: boolean, text: string) {
  feedback.value = { ok, text }
  setFeedback(ok, text)
}

const activeLine = computed(() => doc.value?.lines.find((l) => l.id === activeLineId.value))
const diff = computed(() => doc.value ? countDiff(doc.value) : null)

function onScan(scan: ScanResult) {
  feedback.value = null
  pushScan(scan)
  if (!doc.value) return
  if (scan.kind === 'doc') {
    const ok = scan.code === doc.value.refNo
    showFeedback(ok, ok ? `盘点单 ${scan.code} 已打开` : `单据不匹配：${scan.code}`)
    if (ok) setContext(doc.value.id, null)
    return
  }
  if (scan.kind === 'location') {
    const line = doc.value.lines.find((l) => l.location === scan.code)
    if (!line) { showFeedback(false, `库位 ${scan.code} 不在盘点范围`); return }
    activeLineId.value = line.id
    qty.value = 0
    showFeedback(true, `已定位库位 ${scan.code}，请扫物料并填实盘数`)
    setContext(doc.value.id, line.id)
    return
  }
  const { line, error } = findLineByBarcode(doc.value, scan.raw)
  if (error || !line) { showFeedback(false, error || '未找到明细行'); return }
  activeLineId.value = line.id
  qty.value = mode.value === 'blind' ? 0 : line.expectedQty
  showFeedback(true, mode.value === 'blind'
    ? `已选中 ${skuName(line.sku)}，盲盘请输入实盘数量`
    : `已选中 ${skuName(line.sku)}，账面 ${line.expectedQty}`)
  setContext(doc.value.id, line.id)
}

async function confirm() {
  if (!doc.value || !activeLine.value || busy.value) return
  busy.value = true
  const result = scanLine(doc.value, activeLine.value.id, Number(qty.value), stocks.value)
  if (!result.ok || !result.doc) showFeedback(false, result.message)
  else {
    await updateDoc(result.doc)
    if (result.stocks) await updateStocks(result.stocks)
    await addLog(result.doc.id, '盘点', `${activeLine.value.location} ${activeLine.value.sku} 实盘 ${qty.value}`)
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
      <div class="card-title">盘点模式</div>
      <div class="btn-row" style="margin:0">
        <button :class="['btn', mode === 'blind' ? 'primary' : '']" @click="mode = 'blind'">盲盘（不显示账面）</button>
        <button :class="['btn', mode === 'open' ? 'primary' : '']" @click="mode = 'open'">明盘（显示账面）</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">① 扫描库位 / 物料</div>
      <ScanBox placeholder="扫库位或物料条码" @scan="onScan" />
    </div>

    <div class="card" v-if="activeLine">
      <div class="card-title">② 录入实盘数 <span class="sub">{{ skuName(activeLine.sku) }}</span></div>
      <div class="qty-row">
        <input type="number" min="0" v-model.number="qty" />
        <span class="unit">账面 {{ mode === 'blind' ? '***' : `${activeLine.expectedQty} ${skuUnit(activeLine.sku)}` }}</span>
      </div>
      <div class="btn-row">
        <button class="btn" @click="activeLineId = null">取消</button>
        <button class="btn primary" :disabled="busy" @click="confirm">确认盘点</button>
      </div>
    </div>

    <div class="card" v-if="diff">
      <div class="card-title">盘点进度 <span class="sub">共 {{ diff.total }} 行</span></div>
      <div class="stats">
        <div class="stat"><div class="n">{{ diff.done }}</div><div class="l">准确</div></div>
        <div class="stat"><div class="n">{{ diff.over }}</div><div class="l">盘盈</div></div>
        <div class="stat"><div class="n">{{ diff.short }}</div><div class="l">盘亏</div></div>
        <div class="stat"><div class="n">{{ diff.total - diff.done - diff.over - diff.short }}</div><div class="l">未盘</div></div>
      </div>
    </div>

    <DocCard v-if="doc" :doc="doc" @pick="(id) => { activeLineId = id; qty = 0; setContext(doc!.id, id) }" />
  </div>
</template>
