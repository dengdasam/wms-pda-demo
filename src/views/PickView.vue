<script setup lang="ts">
import { ref, computed } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import DocCard from '../components/DocCard.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { scanLine, validatePick, findLineByBarcode } from '../domain/flows'
import { skuName } from '../domain/seed'
import type { ScanResult } from '../domain/model'

const { docsByType, updateDoc, addLog } = useWorkData()
const { setContext, setFeedback, pushScan } = useSession()
const doc = computed(() => docsByType('pick')[0])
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
    <div v-if="feedback" :class="['feedback', feedback.ok ? 'ok' : 'err']">{{ feedback.text }}</div>

    <div class="card">
      <div class="card-title">① 扫描出库单 / 物料，选明细</div>
      <ScanBox placeholder="扫出库单或物料条码" @scan="onScan" />
    </div>

    <div class="card" v-if="activeLine">
      <div class="card-title">② 库位校验 <span class="sub">{{ verified ? '已校验' : '待校验' }}</span></div>
      <div class="feedback info" style="margin-bottom:8px">
        应拣库位：<b>{{ activeLine.location }}</b> · 物料：<b>{{ skuName(activeLine.sku) }}</b>
      </div>
      <ScanBox placeholder="扫描库位条码校验" hint="扫库位或物料，系统自动比对是否相符" @scan="onScan" />
      <div class="qty-row" style="margin-top:10px">
        <input type="number" min="1" v-model.number="qty" />
        <span class="unit">应拣 {{ activeLine.expectedQty }}</span>
      </div>
      <div class="btn-row">
        <button class="btn" @click="activeLineId = null; verified = false">取消</button>
        <button class="btn ok" :disabled="busy || !verified" @click="confirm">确认拣货</button>
      </div>
    </div>

    <DocCard v-if="doc" :doc="doc" @pick="(id) => { activeLineId = id; qty = doc!.lines.find(l => l.id === id)?.expectedQty || 0; verified = false; setContext(doc!.id, id) }" />
  </div>
</template>
