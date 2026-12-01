<script setup lang="ts">
import { ref, computed } from 'vue'
import type { Doc } from '../domain/model'
import { skuName } from '../domain/seed'

const props = defineProps<{ doc: Doc }>()
const emit = defineEmits<{ (e: 'pick', lineId: string): void }>()

const statusLabel: Record<Doc['status'], string> = {
  pending: '待处理', processing: '处理中', done: '已完成', cancelled: '已取消'
}
const lineTag: Record<string, string> = { pending: '未扫', done: '准确', short: '短少', over: '超量' }

const scannedCount = computed(() => props.doc.lines.filter((l) => l.scanned).length)
</script>

<template>
  <div class="card">
    <div class="card-title">
      {{ doc.refNo }}
      <span class="sub">{{ doc.warehouse }} · {{ scannedCount }}/{{ doc.lines.length }} 行</span>
    </div>
    <div class="list-row" v-for="l in doc.lines" :key="l.id" @click="emit('pick', l.id)">
      <div class="main">
        <div class="t">{{ skuName(l.sku) }} <span style="color:var(--dim);font-size:11px">{{ l.sku }}</span></div>
        <div class="s">库位 {{ l.location }} · 批次 {{ l.batch }}<span v-if="l.toLocation"> → {{ l.toLocation }}</span></div>
      </div>
      <div class="right">
        <div>{{ l.actualQty || '—' }} / {{ l.expectedQty }}</div>
        <span :class="['tag', l.status]">{{ lineTag[l.status] }}</span>
      </div>
    </div>
  </div>
</template>
