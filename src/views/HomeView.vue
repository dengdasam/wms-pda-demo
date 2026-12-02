<script setup lang="ts">
import { computed } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import { PAGES, type PageKey } from '../nav'
import { useWorkData } from '../composables/useWorkData'
import { useOperator } from '../composables/useOperator'
import { shelfSummary } from '../domain/shelf'

const emit = defineEmits<{ (e: 'open', key: PageKey): void }>()
const { docs, stocks, logs } = useWorkData()
const { current, allowed, allowedDocTypes } = useOperator()

/** 只显示当前岗位能进的入口 */
const entries = computed(() => PAGES.filter((p) => allowed(p.key)))
/** 概览只统计本岗位能处理的单据 */
const myDocs = computed(() => docs.value.filter((d) => allowedDocTypes.value.includes(d.type)))

const pending = computed(() => myDocs.value.filter((d) => d.status === 'pending').length)
const processing = computed(() => myDocs.value.filter((d) => d.status === 'processing').length)
const doneCount = computed(() => myDocs.value.filter((d) => d.status === 'done').length)
const warnings = computed(() => shelfSummary(stocks.value))
const warnTotal = computed(() => warnings.value.near + warnings.value.expired)

const now = new Date()
const greet = computed(() => {
  const h = now.getHours()
  return h < 6 ? '凌晨好' : h < 12 ? '早上好' : h < 14 ? '中午好' : h < 18 ? '下午好' : '晚上好'
})
const today = `${now.getFullYear()} 年 ${now.getMonth() + 1} 月 ${now.getDate()} 日 · 周${'日一二三四五六'[now.getDay()]}`

const docTypeText: Record<string, string> = { receive: '收货', pick: '拣货', count: '盘点', move: '移库' }

const recent = computed(() => [...logs.value].sort((a, b) => b.at - a.at).slice(0, 3))

function hhmm(at: number) {
  return new Date(at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
}
function docLabel(id: string) {
  const d = docs.value.find((x) => x.id === id)
  return d ? `${docTypeText[d.type]}单 ${d.refNo}` : id
}
</script>

<template>
  <div class="home">
    <div class="hero">
      <div class="hero-greet">
        {{ greet }}，{{ current.name }}
        <span class="role-chip">{{ current.roleLabel }}</span>
      </div>
      <div class="hero-sub">{{ today }} · {{ current.warehouse }}</div>
    </div>

    <div class="mini-row">
      <div class="mini"><div class="mini-n">{{ pending }}</div><div class="mini-l">我的待处理</div></div>
      <div class="mini"><div class="mini-n">{{ processing }}</div><div class="mini-l">进行中</div></div>
      <div class="mini"><div class="mini-n">{{ doneCount }}</div><div class="mini-l">已完成</div></div>
      <div class="mini"><div class="mini-n">{{ stocks.length }}</div><div class="mini-l">库存行</div></div>
    </div>

    <button v-if="warnTotal" class="alert" type="button" @click="emit('open', 'stock')">
      <AppIcon name="warn" />
      <span class="alert-t">
        保质期预警：<b>{{ warnings.near }}</b> 个批次临期、<b>{{ warnings.expired }}</b> 个批次已过期
      </span>
      <AppIcon name="chevron" />
    </button>

    <div class="sec-title">
      作业功能
      <span class="sec-hint">{{ current.roleLabel }} · 可进 {{ entries.length }}/{{ PAGES.length }} 项</span>
    </div>
    <div class="entry-grid">
      <button v-for="p in entries" :key="p.key" class="entry" type="button" @click="emit('open', p.key)">
        <span class="entry-ic"><AppIcon :name="p.icon" /></span>
        <span class="entry-t">{{ p.title }}</span>
        <span class="entry-d">{{ p.desc }}</span>
      </button>
    </div>
    <div v-if="entries.length < PAGES.length" class="perm-note">
      其余入口由岗位权限控制，切到「我的 → 切换作业员」可查看其他岗位。
    </div>

    <div class="sec-title">最近作业</div>
    <div class="card">
      <div v-if="!recent.length" class="empty">还没有作业记录，从上面选一个功能开始。</div>
      <div v-for="l in recent" :key="l.id" class="log-mini">
        <div class="log-mini-main">
          <div class="log-mini-t">{{ l.action }}</div>
          <div class="log-mini-d">{{ l.detail }}</div>
        </div>
        <div class="log-mini-r">
          <div>{{ hhmm(l.at) }}</div>
          <div class="log-mini-doc">{{ docLabel(l.docId) }}</div>
        </div>
      </div>
      <button v-if="recent.length" class="link-btn" type="button" @click="emit('open', 'logs')">
        查看全部日志
      </button>
    </div>
  </div>
</template>
