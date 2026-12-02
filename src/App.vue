<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import HomeView from './views/HomeView.vue'
import MeView from './views/MeView.vue'
import ReceiveView from './views/ReceiveView.vue'
import PickView from './views/PickView.vue'
import CountView from './views/CountView.vue'
import MoveView from './views/MoveView.vue'
import StockView from './views/StockView.vue'
import DocsView from './views/DocsView.vue'
import LogsView from './views/LogsView.vue'
import AppIcon from './components/AppIcon.vue'
import { pageMeta, type PageKey } from './nav'
import { useWorkData } from './composables/useWorkData'
import { useScanner } from './composables/useScanner'
import { useSession } from './composables/useSession'
import { useOperator } from './composables/useOperator'
import type { ScanResult, Doc } from './domain/model'

type Tab = 'home' | 'me'

const { init, docs, logs } = useWorkData()
const { activeDocId, feedback, hint, startedAt, pushScan, setContext, clearFeedback } = useSession()
const { currentId, current, allowed } = useOperator()

const tab = ref<Tab>('home')
const page = ref<PageKey | null>(null)

const components: Record<PageKey, unknown> = {
  receive: ReceiveView, pick: PickView, count: CountView, move: MoveView,
  stock: StockView, docs: DocsView, logs: LogsView
}

const meta = computed(() => (page.value ? pageMeta(page.value) : null))
const currentView = computed(() => (page.value ? components[page.value] : null))
const isJob = computed(() => !!meta.value?.job)

const docTypeOfPage: Record<string, Doc['type'] | null> = {
  receive: 'receive', pick: 'pick', count: 'count', move: 'move', stock: null, docs: null, logs: null
}

/** 当前单据：优先会话里打开的那张，否则取本作业类型的第一张 */
const currentDoc = computed(() => {
  const t = page.value ? docTypeOfPage[page.value] : null
  if (!t) return null
  return docs.value.find((d) => d.id === activeDocId.value && d.type === t)
    ?? docs.value.find((d) => d.type === t)
    ?? null
})

const statusLabel: Record<Doc['status'], string> = {
  pending: '待处理', processing: '处理中', done: '已完成', cancelled: '已取消'
}

const scannedCount = computed(() => currentDoc.value?.lines.filter((l) => l.scanned).length ?? 0)
const totalLines = computed(() => currentDoc.value?.lines.length ?? 0)
const progressPct = computed(() => (totalLines.value ? Math.round(scannedCount.value / totalLines.value * 100) : 0))
const pendingCount = computed(() => docs.value.filter((d) => d.status === 'pending' || d.status === 'processing').length)

// 计时器
const now = ref(Date.now())
const elapsed = computed(() => {
  const s = Math.max(0, Math.floor((now.value - startedAt.value) / 1000))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})
const clockText = computed(() => new Date(now.value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }))

let timer: ReturnType<typeof setInterval> | undefined
onMounted(async () => {
  await init()
  timer = setInterval(() => { now.value = Date.now() }, 1000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })

const { mode } = useScanner((r: ScanResult) => { pushScan(r) })
const scanModeText = computed(() => (mode.value === 'native' ? '扫码枪已连接' : '模拟扫码'))

/** 打开功能页；作业类页面同时把单据上下文切过去。无权限的入口直接拒绝。 */
function open(key: PageKey, docId?: string) {
  if (!allowed(key)) return
  page.value = key
  clearFeedback()
  const t = docTypeOfPage[key]
  if (t) {
    const target = (docId && docs.value.find((d) => d.id === docId)) || docs.value.find((d) => d.type === t)
    setContext(target?.id ?? null, null)
  }
}

/** 切换作业员后，若当前页面已不在权限范围内，退回首页 */
watch(currentId, () => {
  if (page.value && !allowed(page.value)) {
    page.value = null
    clearFeedback()
  }
})

function back() {
  page.value = null
  clearFeedback()
}

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: 'home', label: '首页', icon: 'home' },
  { id: 'me', label: '我的', icon: 'me' }
]

function switchTab(id: Tab) {
  tab.value = id
  page.value = null
  clearFeedback()
}
</script>

<template>
  <div class="pda-shell">
    <!-- 系统状态栏 -->
    <div class="statusbar">
      <span>{{ clockText }}</span>
      <span>{{ current.name }} · {{ current.roleLabel }}</span>
      <span>{{ scanModeText }}</span>
    </div>

    <!-- 功能页：返回栏 + 作业信息卡 -->
    <template v-if="page && meta">
      <div class="page-bar">
        <button class="back-btn" type="button" @click="back">
          <AppIcon name="back" /><span>返回</span>
        </button>
        <span class="page-title">{{ meta.title }}</span>
        <span class="page-spacer"></span>
      </div>

      <div v-if="isJob" class="job-head">
        <div class="job-badge">{{ currentDoc ? currentDoc.warehouse.slice(0, 1) : '库' }}</div>
        <div class="job-info">
          <div class="job-title-row">
            <span class="job-title">{{ currentDoc?.warehouse ?? '全库' }}</span>
            <span v-if="currentDoc" :class="['job-status', currentDoc.status]">{{ statusLabel[currentDoc.status] }}</span>
          </div>
          <div class="job-sub">{{ currentDoc?.refNo ?? '未选择单据' }} · 作业员 {{ current.name }}</div>
          <div class="job-progress-line"><div class="job-progress-fill" :style="{ width: progressPct + '%' }"></div></div>
          <div class="job-meta">
            <span>进度 {{ scannedCount }}/{{ totalLines }} 行</span>
            <span>待处理 {{ pendingCount }} 单 · 日志 {{ logs.length }} 条</span>
          </div>
        </div>
        <div class="job-clock">
          <div class="v">{{ elapsed }}</div>
          <div class="l">作业用时</div>
        </div>
      </div>

      <div class="work-main">
        <component :is="currentView" @open="open" />
      </div>

      <div v-if="isJob" :class="['coach-line', !feedback ? 'idle' : (feedback.ok ? '' : 'err')]">
        {{ feedback?.text ?? hint }}
      </div>
    </template>

    <!-- 主页面：工作台 / 我的 -->
    <div v-else class="main-scroll">
      <HomeView v-if="tab === 'home'" @open="open" />
      <MeView v-else :mode="mode" @open="open" />
    </div>

    <!-- 底部 Tab -->
    <div class="tabbar">
      <div v-for="t in tabs" :key="t.id" :class="['tab', tab === t.id && !page ? 'on' : '']" @click="switchTab(t.id)">
        <AppIcon :name="t.icon" />
        <span>{{ t.label }}</span>
      </div>
    </div>
  </div>
</template>
