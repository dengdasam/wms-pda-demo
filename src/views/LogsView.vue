<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Doc } from '../domain/model'
import { useWorkData } from '../composables/useWorkData'

const { logs, docs } = useWorkData()

const filter = ref<'all' | Doc['type']>('all')
const typeText: Record<Doc['type'], string> = { receive: '收货', pick: '拣货', count: '盘点', move: '移库' }
const filters: { key: 'all' | Doc['type']; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'receive', label: '收货' },
  { key: 'pick', label: '拣货' },
  { key: 'count', label: '盘点' },
  { key: 'move', label: '移库' }
]

function docOf(id: string) { return docs.value.find((d) => d.id === id) }

const list = computed(() => {
  const all = [...logs.value].sort((a, b) => b.at - a.at)
  if (filter.value === 'all') return all
  return all.filter((l) => docOf(l.docId)?.type === filter.value)
})

function when(at: number) {
  const d = new Date(at)
  const md = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const hm = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${md} ${hm}`
}
</script>

<template>
  <div>
    <div class="filter-row">
      <button v-for="f in filters" :key="f.key" :class="['chip', filter === f.key ? 'on' : '']" type="button"
        @click="filter = f.key">{{ f.label }}</button>
    </div>

    <div v-if="!list.length" class="card empty">暂无作业日志。完成一次扫码确认后就会留下记录。</div>

    <div v-else class="card">
      <div v-for="l in list" :key="l.id" class="timeline-row">
        <div class="timeline-dot"></div>
        <div class="timeline-main">
          <div class="timeline-top">
            <span class="timeline-act">{{ l.action }}</span>
            <span v-if="docOf(l.docId)" :class="['doc-type', docOf(l.docId)!.type]">{{ typeText[docOf(l.docId)!.type] }}</span>
            <span class="timeline-time">{{ when(l.at) }}</span>
          </div>
          <div class="timeline-detail">{{ l.detail }}</div>
          <div class="timeline-doc">{{ docOf(l.docId)?.refNo ?? l.docId }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
