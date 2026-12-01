<script setup lang="ts">
import { computed, ref } from 'vue'
import ScanBox from '../components/ScanBox.vue'
import AppIcon from '../components/AppIcon.vue'
import { useWorkData } from '../composables/useWorkData'
import { useSession } from '../composables/useSession'
import { skuName, skuUnit } from '../domain/seed'
import { shelfInfo, shelfText, NEAR_DAYS } from '../domain/shelf'
import { locationTemp, tempLabel } from '../domain/zone'
import type { ScanResult } from '../domain/model'

const { stocks } = useWorkData()
const { setFeedback, pushScan } = useSession()
const keyword = ref('')
const filterKind = ref<'all' | 'sku' | 'location'>('all')
const shelfFilter = ref<'all' | 'near' | 'expired'>('all')

function setFb(text: string) {
  setFeedback(true, text)
}

const rank = { expired: 0, near: 1, ok: 2, unknown: 3 } as const

const rows = computed(() => {
  const kw = keyword.value.trim().toUpperCase()
  return stocks.value
    .map((s) => ({ s, shelf: shelfInfo(s.sku, s.batch) }))
    .filter(({ s, shelf }) => {
      if (shelfFilter.value !== 'all' && shelf.state !== shelfFilter.value) return false
      if (!kw) return true
      if (filterKind.value === 'sku') return s.sku.toUpperCase().includes(kw)
      if (filterKind.value === 'location') return s.location.toUpperCase().includes(kw)
      return s.sku.toUpperCase().includes(kw) || s.location.toUpperCase().includes(kw) || s.batch.toUpperCase().includes(kw)
    })
    .sort((a, b) => rank[a.shelf.state] - rank[b.shelf.state] || a.shelf.days - b.shelf.days)
})

const nearCount = computed(() => stocks.value.filter((s) => shelfInfo(s.sku, s.batch).state === 'near').length)
const expiredCount = computed(() => stocks.value.filter((s) => shelfInfo(s.sku, s.batch).state === 'expired').length)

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

function reset() {
  keyword.value = ''
  filterKind.value = 'all'
  shelfFilter.value = 'all'
  setFeedback(true, '已清除筛选，显示全部库存')
}
</script>

<template>
  <div>
    <div class="card">
      <div class="card-title">库存查询 <span class="sub">可用 = 在库 − 锁定 · 临期阈值 {{ NEAR_DAYS }} 天</span></div>
      <ScanBox placeholder="扫描物料/库位/批次条码" @scan="onScan" />
      <div class="btn-row" style="margin-top:8px">
        <button :class="['btn', filterKind === 'all' ? 'primary' : '']" @click="filterKind = 'all'">全部</button>
        <button :class="['btn', filterKind === 'sku' ? 'primary' : '']" @click="filterKind = 'sku'">按物料</button>
        <button :class="['btn', filterKind === 'location' ? 'primary' : '']" @click="filterKind = 'location'">按库位</button>
      </div>
      <div class="filter-row" style="margin:10px 0 0">
        <button :class="['chip', shelfFilter === 'all' ? 'on' : '']" @click="shelfFilter = 'all'">全部库存</button>
        <button :class="['chip warn', shelfFilter === 'near' ? 'on' : '']" @click="shelfFilter = 'near'">临期 {{ nearCount }}</button>
        <button :class="['chip danger', shelfFilter === 'expired' ? 'on' : '']" @click="shelfFilter = 'expired'">过期 {{ expiredCount }}</button>
      </div>
      <div class="qty-row" style="margin-top:10px">
        <input v-model="keyword" placeholder="或手动输入编码" style="flex:1;min-width:0;text-align:left;font-size:14px" />
        <button class="btn" style="flex:0 0 auto;white-space:nowrap" @click="reset">清除</button>
      </div>
    </div>

    <div class="card">
      <div class="card-title">查询结果 <span class="sub">共 {{ rows.length }} 条</span></div>
      <div v-if="rows.length === 0" class="empty">无匹配库存</div>

      <div class="list-row" v-for="({ s, shelf }, i) in rows" :key="`${s.sku}-${s.location}-${s.batch}-${i}`">
        <div class="main">
          <div class="t">
            {{ skuName(s.sku) }}
            <span class="code">{{ s.sku }}</span>
            <span v-if="locationTemp(s.location)" :class="['badge', locationTemp(s.location) === 'chilled' ? 'cold' : 'amb']">
              <AppIcon v-if="locationTemp(s.location) === 'chilled'" name="snow" />{{ tempLabel(locationTemp(s.location)!) }}
            </span>
          </div>
          <div class="s">{{ s.location }} · 批次 {{ s.batch }}</div>
          <div :class="['shelf-tag', shelf.state]">
            <AppIcon :name="shelf.state === 'ok' ? 'check' : 'shelf'" />{{ shelfText(shelf) }}
          </div>
        </div>
        <div class="right">
          <div class="q">{{ s.qty - s.locked }} <span class="unit">{{ skuUnit(s.sku) }}</span></div>
          <div class="s">在库 {{ s.qty }} / 锁定 {{ s.locked }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
