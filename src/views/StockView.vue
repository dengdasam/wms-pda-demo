<script setup lang="ts">
import { ref, computed } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { skuName } from '../domain/seed'
import { parseBarcode } from '../domain/barcode'
import type { ScanResult } from '../domain/model'

const { stocks } = useWorkData()
const { setFeedback, pushScan } = useSession()
const keyword = ref('')
const filterKind = ref<'all' | 'sku' | 'location'>('all')
const feedback = ref('')

function setFb(text: string) {
  feedback.value = text
  setFeedback(true, text)
}

const rows = computed(() => {
  const kw = keyword.value.trim().toUpperCase()
  return stocks.value.filter((s) => {
    if (!kw) return true
    if (filterKind.value === 'sku') return s.sku.toUpperCase().includes(kw)
    if (filterKind.value === 'location') return s.location.toUpperCase().includes(kw)
    return s.sku.toUpperCase().includes(kw) || s.location.toUpperCase().includes(kw) || s.batch.toUpperCase().includes(kw)
  })
})

function onScan(scan: ScanResult) {
  pushScan(scan)
  if (scan.kind === 'sku' || scan.kind === 'location') {
    keyword.value = scan.code
    filterKind.value = scan.kind
    setFb(`已按${scan.kind === 'sku' ? '物料' : '库位'} ${scan.code} 过滤`)
  } else if (scan.kind === 'batch') {
    keyword.value = scan.code
    filterKind.value = 'all'
    setFb(`已按批次 ${scan.code} 过滤`)
  } else {
    keyword.value = scan.raw
    filterKind.value = 'all'
    setFb(`按关键字 ${scan.raw} 查询`)
  }
}

function reset() { keyword.value = ''; filterKind.value = 'all'; feedback.value = '' }
</script>

<template>
  <div>
    <div class="card">
      <div class="card-title">库存查询 <span class="sub">可用 = 在库 - 锁定</span></div>
      <ScanBox placeholder="扫描物料/库位/批次条码" @scan="onScan" />
      <div class="btn-row" style="margin-top:8px">
        <button :class="['btn', filterKind === 'all' ? 'primary' : '']" @click="filterKind = 'all'">全部</button>
        <button :class="['btn', filterKind === 'sku' ? 'primary' : '']" @click="filterKind = 'sku'">按物料</button>
        <button :class="['btn', filterKind === 'location' ? 'primary' : '']" @click="filterKind = 'location'">按库位</button>
      </div>
      <div class="qty-row" style="margin-top:10px">
        <input v-model="keyword" placeholder="或手动输入编码" style="flex:1;min-width:0;text-align:left;font-size:14px" />
        <button class="btn" style="flex:0 0 auto;white-space:nowrap" @click="reset">清除</button>
      </div>
      <div class="scan-hint" v-if="feedback">{{ feedback }}</div>
    </div>

    <div class="card">
      <div class="card-title">查询结果 <span class="sub">共 {{ rows.length }} 条</span></div>
      <div v-if="rows.length === 0" class="empty">无匹配库存</div>
      <div class="list-row" v-for="(s, i) in rows" :key="`${s.sku}-${s.location}-${s.batch}-${i}`">
        <div class="main">
          <div class="t">{{ skuName(s.sku) }} <span style="color:var(--dim);font-size:11px">{{ s.sku }}</span></div>
          <div class="s">{{ s.location }} · 批次 {{ s.batch }}</div>
        </div>
        <div class="right">
          <div style="font-weight:600">{{ s.qty - s.locked }}</div>
          <div style="font-size:11px;color:var(--dim)">在库 {{ s.qty }} / 锁定 {{ s.locked }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
