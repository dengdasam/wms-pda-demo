<script setup lang="ts">
import { ref, computed } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import DocCard from '../components/DocCard.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { scanLine, validatePick, findLineByBarcode } from '../domain/flows'
import { skuName, skuUnit } from '../domain/seed'
import { fefoSuggest, shelfInfo, shelfText } from '../domain/shelf'
import AppIcon from '../components/AppIcon.vue'
import type { ScanResult } from '../domain/model'

const { docs, docsByType, updateDoc, addLog, stocks } = useWorkData()
const { activeDocId, setContext, setFeedback, pushScan } = useSession()
const doc = computed(() => {
  const hit = docs.value.find((d) => d.id === activeDocId.value)
  if (hit && hit.type === 'pick') return hit
  return docsByType('pick')[0]
})
const activeLineId = ref<string | null>(null)
const qty = ref<number>(0)
const feedback = ref<{ ok: boolean; text: string } | null>(null)
const verified = ref(false)
const busy = ref(false)

function showFeedback(ok: boolean, text: string) {
  feedback.value = { ok, text }
  setFeedback(ok, text)
}

const activeLine = computed(() => doc.value?.lines.find((l) => l.id === activeLineId.value))

/** FEFO 建议：同物料最早到期批次，判断当前单据批次是否就是它 */
const fefoHint = computed(() => {
  const l = activeLine.value
  if (!l) return null
  const best = fefoSuggest(l.sku, stocks.value)
  if (!best) {
    return {
      ok: false,
      text: `无可发批次：${skuName(l.sku)} 现有库存均已过期，本单批次 ${l.batch}（${shelfText(shelfInfo(l.sku, l.batch))}），应走报废流程`
    }
  }
  const bestShelf = shelfText(shelfInfo(best.sku, best.batch))
  if (best.batch === l.batch) {
    return { ok: true, text: `FEFO 校验通过：本单批次就是最早可发批次（${bestShelf}）` }
  }
  const mine = shelfText(shelfInfo(l.sku, l.batch))
  return { ok: false, text: `FEFO 建议改拣批次 ${best.batch}（${bestShelf}），本单批次 ${l.batch}（${mine}）` }
})

function onScan(scan: ScanResult) {
  feedback.value = null
  pushScan(scan)
  if (!doc.value) return

  if (scan.kind === 'doc') {
    showFeedback(scan.code === doc.value.refNo, scan.code === doc.value.refNo ? `出库单 ${scan.code} 已打开` : `单据不匹配：${scan.code}`)
    if (scan.code === doc.value.refNo) setContext(doc.value.id, null)
    return
  }

  if (!activeLine.value) {
    const { line, error } = findLineByBarcode(doc.value, scan.raw)
    if (error || !line) { showFeedback(false, error || '未找到明细行'); return }
    activeLineId.value = line.id
    qty.value = line.expectedQty
    verified.value = false
    showFeedback(true, `已选中 ${skuName(line.sku)}，请扫库位 ${line.location} 校验`)
    setContext(doc.value.id, line.id)
    return
  }

  const err = validatePick(scan, activeLine.value)
  if (err) { showFeedback(false, err); return }
  verified.value = true
  showFeedback(true, `校验通过：${scan.kind === 'location' ? '库位' : '物料'}一致，可确认拣货`)
}

async function confirm() {
  if (!doc.value || !activeLine.value || busy.value) return
  if (!verified.value) { showFeedback(false, '请先扫描库位或物料校验'); return }
  busy.value = true
  const result = scanLine(doc.value, activeLine.value.id, Number(qty.value), [])
  if (!result.ok || !result.doc) showFeedback(false, result.message)
  else {
    await updateDoc(result.doc)
    await addLog(result.doc.id, '拣货校验', `${activeLine.value.sku} @ ${activeLine.value.location} × ${qty.value}`)
    showFeedback(true, result.message)
    activeLineId.value = null; verified.value = false
    setContext(doc.value.id, null)
  }
  busy.value = false
}
</script>

<template>
  <div>
    <div class="card">
      <div class="card-title">① 扫描出库单 / 物料，选明细</div>
      <ScanBox placeholder="扫出库单或物料条码" @scan="onScan" />
    </div>

    <div class="card" v-if="activeLine">
      <div class="card-title">② 库位校验 <span class="sub">{{ verified ? '已校验' : '待校验' }}</span></div>
      <div class="feedback info" style="margin-bottom:8px">
        应拣库位：<b>{{ activeLine.location }}</b> · 物料：<b>{{ skuName(activeLine.sku) }}</b> · 批次：<b>{{ activeLine.batch }}</b>
      </div>
      <div v-if="fefoHint" :class="['fefo', fefoHint.ok ? 'ok' : 'warn']">
        <AppIcon name="shelf" />
        <span>{{ fefoHint.text }}</span>
      </div>
      <ScanBox placeholder="扫描库位条码校验" hint="扫库位或物料，系统自动比对是否相符" @scan="onScan" />
      <div class="qty-row" style="margin-top:10px">
        <input type="number" min="1" v-model.number="qty" />
        <span class="unit">应拣 {{ activeLine.expectedQty }} {{ skuUnit(activeLine.sku) }}</span>
      </div>
      <div class="btn-row">
        <button class="btn" @click="activeLineId = null; verified = false">取消</button>
        <button class="btn ok" :disabled="busy || !verified" @click="confirm">确认拣货</button>
      </div>
    </div>

    <DocCard v-if="doc" :doc="doc" @pick="(id) => { activeLineId = id; qty = doc!.lines.find(l => l.id === id)?.expectedQty || 0; verified = false; setContext(doc!.id, id) }" />
  </div>
</template>
