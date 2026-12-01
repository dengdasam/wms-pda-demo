<script setup lang="ts">
import { ref, computed } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import DocCard from '../components/DocCard.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { scanLine, findLineByBarcode } from '../domain/flows'
import { skuName, skuUnit } from '../domain/seed'
import { validateTempZone, locationTemp, skuTemp, tempLabel } from '../domain/zone'
import AppIcon from '../components/AppIcon.vue'
import type { ScanResult } from '../domain/model'

const { docs, docsByType, updateDoc, updateStocks, addLog, stocks } = useWorkData()
const { activeDocId, setContext, setFeedback, pushScan } = useSession()
const doc = computed(() => {
  const hit = docs.value.find((d) => d.id === activeDocId.value)
  if (hit && hit.type === 'move') return hit
  return docsByType('move')[0]
})
const activeLineId = ref<string | null>(null)
const qty = ref<number>(0)
const targetScanned = ref(false)
const feedback = ref<{ ok: boolean; text: string } | null>(null)
const busy = ref(false)

function showFeedback(ok: boolean, text: string) {
  feedback.value = { ok, text }
  setFeedback(ok, text)
}

const activeLine = computed(() => doc.value?.lines.find((l) => l.id === activeLineId.value))

/** 温层信息：来源 → 目标，以及该物料要求的温层 */
const tempInfo = computed(() => {
  const l = activeLine.value
  if (!l) return null
  const from = locationTemp(l.location)
  const to = l.toLocation ? locationTemp(l.toLocation) : null
  const need = skuTemp(l.sku)
  return {
    from: from ? tempLabel(from) : '未知',
    to: to ? tempLabel(to) : '未知',
    need: need ? tempLabel(need) : '未知',
    mismatch: !!(need && to && need !== to)
  }
})

function onScan(scan: ScanResult) {
  feedback.value = null
  pushScan(scan)
  if (!doc.value) return
  if (scan.kind === 'doc') {
    const ok = scan.code === doc.value.refNo
    showFeedback(ok, ok ? `移库单 ${scan.code} 已打开` : `单据不匹配：${scan.code}`)
    if (ok) setContext(doc.value.id, null)
    return
  }
  if (!activeLine.value) {
    const { line, error } = findLineByBarcode(doc.value, scan.raw)
    if (error || !line) { showFeedback(false, error || '未找到明细行'); return }
    activeLineId.value = line.id
    qty.value = line.expectedQty
    targetScanned.value = false
    showFeedback(true, `已选中 ${skuName(line.sku)}，来源 ${line.location}，请扫目标库位`)
    setContext(doc.value.id, line.id)
    return
  }
  if (scan.kind === 'location') {
    const expected = activeLine.value.toLocation
    if (scan.code !== expected) {
      showFeedback(false, `目标库位不符：应为 ${expected}，实际 ${scan.code}`)
      return
    }
    const tempErr = validateTempZone(activeLine.value.sku, scan.code)
    if (tempErr) { showFeedback(false, tempErr); return }
    targetScanned.value = true
    showFeedback(true, `目标库位 ${scan.code} 校验通过`)
    return
  }
  showFeedback(false, '请扫描目标库位条码')
}

async function confirm() {
  if (!doc.value || !activeLine.value || busy.value) return
  if (!targetScanned.value) { showFeedback(false, '请先扫描目标库位'); return }
  const tempErr = validateTempZone(activeLine.value.sku, activeLine.value.toLocation ?? '')
  if (tempErr) { showFeedback(false, tempErr); return }
  busy.value = true
  const result = scanLine(doc.value, activeLine.value.id, Number(qty.value), stocks.value)
  if (!result.ok || !result.doc) showFeedback(false, result.message)
  else {
    await updateDoc(result.doc)
    if (result.stocks) await updateStocks(result.stocks)
    await addLog(result.doc.id, '移库', `${activeLine.value.location} → ${activeLine.value.toLocation} ${activeLine.value.sku} × ${qty.value}`)
    showFeedback(true, `移库完成：${activeLine.value.location} → ${activeLine.value.toLocation}`)
    activeLineId.value = null; targetScanned.value = false
    setContext(doc.value.id, null)
  }
  busy.value = false
}
</script>

<template>
  <div>
    <div class="card">
      <div class="card-title">① 扫描物料，选移库明细</div>
      <ScanBox placeholder="扫物料条码" @scan="onScan" />
    </div>

    <div class="card" v-if="activeLine">
      <div class="card-title">② 目标库位校验 <span class="sub">{{ targetScanned ? '已校验' : '待校验' }}</span></div>
      <div :class="['feedback', tempInfo?.mismatch ? 'err' : 'info']" style="margin-bottom:8px">
        {{ activeLine.location }} <b>→</b> {{ activeLine.toLocation }} · {{ skuName(activeLine.sku) }}
        <div v-if="tempInfo" class="temp-line">
          <AppIcon name="snow" />
          <span>温层 {{ tempInfo.from }} → {{ tempInfo.to }} · 该品需{{ tempInfo.need }}</span>
        </div>
      </div>
      <ScanBox placeholder="扫描目标库位条码" hint="必须扫描目标库位校验通过才能确认移库" @scan="onScan" />
      <div class="qty-row" style="margin-top:10px">
        <input type="number" min="1" v-model.number="qty" />
        <span class="unit">应移 {{ activeLine.expectedQty }} {{ skuUnit(activeLine.sku) }}</span>
      </div>
      <div class="btn-row">
        <button class="btn" @click="activeLineId = null; targetScanned = false">取消</button>
        <button class="btn ok" :disabled="busy || !targetScanned" @click="confirm">确认移库</button>
      </div>
    </div>

    <DocCard v-if="doc" :doc="doc" @pick="(id) => { activeLineId = id; qty = doc!.lines.find(l => l.id === id)?.expectedQty || 0; targetScanned = false; setContext(doc!.id, id) }" />
  </div>
</template>
