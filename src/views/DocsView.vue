<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Doc, DocStatus } from '../domain/model'
import type { PageKey } from '../nav'
import { useWorkData } from '../composables/useWorkData'
import { useOperator } from '../composables/useOperator'

const emit = defineEmits<{ (e: 'open', key: PageKey, docId: string): void }>()
const { docs } = useWorkData()
const { allowedDocTypes, current } = useOperator()

/** 只显示当前岗位有权处理的单据类型 */
const myDocs = computed(() => docs.value.filter((d) => allowedDocTypes.value.includes(d.type)))

const filter = ref<'all' | DocStatus>('all')

const filters: { key: 'all' | DocStatus; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'pending', label: '待处理' },
  { key: 'processing', label: '进行中' },
  { key: 'done', label: '已完成' }
]

const typeText: Record<Doc['type'], string> = { receive: '收货', pick: '拣货', count: '盘点', move: '移库' }
const typePage: Record<Doc['type'], PageKey> = { receive: 'receive', pick: 'pick', count: 'count', move: 'move' }
const statusText: Record<DocStatus, string> = { pending: '待处理', processing: '进行中', done: '已完成', cancelled: '已取消' }

const list = computed(() =>
  myDocs.value
    .filter((d) => filter.value === 'all' || d.status === filter.value)
    .sort((a, b) => b.updatedAt - a.updatedAt)
)

const countOf = (k: 'all' | DocStatus) =>
  k === 'all' ? myDocs.value.length : myDocs.value.filter((d) => d.status === k).length

function scanned(d: Doc) { return d.lines.filter((l) => l.scanned).length }
function hhmm(at: number) {
  return new Date(at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
}
</script>

<template>
  <div>
    <div class="scope-note">
      {{ current.roleLabel }} 只能看到本人岗位可处理的单据（{{ myDocs.length }} 张）
    </div>

    <div class="filter-row">
      <button v-for="f in filters" :key="f.key" :class="['chip', filter === f.key ? 'on' : '']" type="button"
        @click="filter = f.key">
        {{ f.label }} {{ countOf(f.key) }}
      </button>
    </div>

    <div v-if="!list.length" class="card empty">该状态下没有单据</div>

    <button v-for="d in list" :key="d.id" class="doc-row" type="button" @click="emit('open', typePage[d.type], d.id)">
      <div class="doc-row-top">
        <span :class="['doc-type', d.type]">{{ typeText[d.type] }}</span>
        <span class="doc-no">{{ d.refNo }}</span>
        <span :class="['job-status', d.status]">{{ statusText[d.status] }}</span>
      </div>
      <div class="doc-row-mid">
        <span>{{ d.warehouse }}</span>
        <span class="dot-sep">·</span>
        <span>{{ scanned(d) }}/{{ d.lines.length }} 行</span>
        <span class="dot-sep">·</span>
        <span>更新 {{ hhmm(d.updatedAt) }}</span>
      </div>
      <div class="progress-line"><div class="progress-fill" :style="{ width: (d.lines.length ? scanned(d) / d.lines.length * 100 : 0) + '%' }"></div></div>
    </button>
  </div>
</template>
