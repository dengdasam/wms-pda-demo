<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import ReceiveView from './views/ReceiveView.vue'
import PickView from './views/PickView.vue'
import CountView from './views/CountView.vue'
import MoveView from './views/MoveView.vue'
import StockView from './views/StockView.vue'
import { useWorkData } from './composables/useWorkData'
import { useScanner } from './composables/useScanner'
import { useSession } from './composables/useSession'
import type { ScanResult, Doc } from './domain/model'

type Tab = 'receive' | 'pick' | 'count' | 'move' | 'stock'

const { init, docs, stocks, logs, ready } = useWorkData()
const { activeDocId, feedback, hint, recentScans, startedAt, pushScan, setContext, clearFeedback } = useSession()
const tab = ref<Tab>('receive')

const components = { receive: ReceiveView, pick: PickView, count: CountView, move: MoveView, stock: StockView }
const current = computed(() => components[tab.value])

const tabs = [
  { id: 'receive', label: '收货', icon: 'in' },
  { id: 'pick', label: '拣货', icon: 'out' },
  { id: 'count', label: '盘点', icon: 'count' },
  { id: 'move', label: '移库', icon: 'move' },
  { id: 'stock', label: '库存', icon: 'stock' }
] as const

const docTypeOfTab: Record<Tab, Doc['type'] | null> = {
  receive: 'receive', pick: 'pick', count: 'count', move: 'move', stock: null
}

// 当前单据：优先会话里打开的，否则取本 Tab 的第一张单据
const currentDoc = computed(() =>
  docs.value.find((d) => d.id === activeDocId.value)
  ?? docs.value.find((d) => d.type === docTypeOfTab[tab.value])
  ?? null
)

const scannedCount = computed(() => currentDoc.value?.lines.filter((l) => l.scanned).length ?? 0)
const totalLines = computed(() => currentDoc.value?.lines.length ?? 0)
const progressPct = computed(() => totalLines.value ? Math.round(scannedCount.value / totalLines.value * 100) : 0)

// 库存页没有单据，侧栏改显示库存健康度（在库记录占比）
const inStockCount = computed(() => stocks.value.filter((s) => s.qty > s.locked).length)
const stockPct = computed(() => stocks.value.length ? Math.round(inStockCount.value / stocks.value.length * 100) : 0)
const sidePct = computed(() => tab.value === 'stock' ? stockPct.value : progressPct.value)
const sideNum = computed(() => tab.value === 'stock' ? `${inStockCount.value}/${stocks.value.length}` : `${scannedCount.value}/${totalLines.value}`)
const sideCap = computed(() => tab.value === 'stock' ? '有货' : '行')

const statusLabel: Record<Doc['status'], string> = {
  pending: '待处理', processing: '处理中', done: '已完成', cancelled: '已取消'
}

// 计时器（对齐原型的双时钟：作业用时 / 待处理单据）
const now = ref(Date.now())
const elapsed = computed(() => {
  const s = Math.max(0, Math.floor((now.value - startedAt.value) / 1000))
  const m = Math.floor(s / 60)
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
})
const pendingCount = computed(() => docs.value.filter((d) => d.status === 'pending' || d.status === 'processing').length)
const clockText = computed(() => new Date(now.value).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }))

let timer: ReturnType<typeof setInterval> | undefined
onMounted(async () => {
  await init()
  if (currentDoc.value) setContext(currentDoc.value.id, null)
  timer = setInterval(() => { now.value = Date.now() }, 1000)
})
onUnmounted(() => { if (timer) clearInterval(timer) })

// 全局扫码监听：扫码枪/模拟扫码都进流水；页面表单扫码由各页面 pushScan
const { mode } = useScanner((r: ScanResult) => { pushScan(r) })

const scanModeText = computed(() => mode.value === 'native' ? '扫码枪已连接' : '模拟扫码')
</script>

<template>
  <div class="pda-shell">
    <!-- 系统状态栏 -->
    <div class="statusbar">
      <span>{{ clockText }}</span>
      <span>WMS PDA · 仓库作业</span>
      <span>{{ scanModeText }} ▮▮▮</span>
    </div>

    <!-- 双层作业信息头（对齐原型 matchbar） -->
    <div class="jobbar">
      <div class="wh-badge">{{ currentDoc ? currentDoc.warehouse.slice(0, 1) : '库' }}</div>
      <div class="job-who">
        <div class="job-name">
          {{ currentDoc?.warehouse ?? '全库' }}
          <span v-if="currentDoc" :class="['status-pill', currentDoc.status]">{{ statusLabel[currentDoc.status] }}</span>
        </div>
        <div class="job-sub">{{ currentDoc?.refNo ?? '库存实时查询' }} · 作业员 示例账号</div>
      </div>
      <div class="job-clock">
        <div class="clock-v">{{ elapsed }}</div>
        <div class="clock-l">作业用时</div>
      </div>
      <div class="job-clock">
        <div class="clock-v">{{ String(pendingCount).padStart(2, '0') }}</div>
        <div class="clock-l">待处理单</div>
      </div>
    </div>

    <!-- 主体：左侧作业进度 + 主作业区 -->
    <div class="work-section">
      <div class="side-progress">
        <div class="side-track">
          <div class="side-fill" :style="{ height: sidePct + '%' }"></div>
          <div class="side-knob" :style="{ bottom: sidePct + '%' }"></div>
        </div>
        <div class="side-num">{{ sidePct }}<small>%</small></div>
        <div class="side-label">{{ sideNum }} {{ sideCap }}</div>
      </div>
      <div class="work-main">
        <component :is="current" />
      </div>
    </div>

    <!-- 常驻作业指导卡（对齐原型 coach-card） -->
    <div class="coach-card">
      <div class="coach-top">
        <span>作业指导</span>
        <span :class="['grade', feedback ? (feedback.ok ? 'good' : 'bad') : '']">{{ feedback ? (feedback.ok ? '通过' : '异常') : '—' }}</span>
        <span class="coach-meta">实时 · {{ ready ? '数据就绪' : '加载中' }}</span>
      </div>
      <div class="coach-text">{{ feedback?.text ?? hint }}</div>
      <div class="coach-tip">提示：扫码后核对物料/库位，系统逐行校验并回写库存。</div>
    </div>

    <!-- 扫码流水（对齐原型着法条） -->
    <div class="moves">
      <div class="moves-head">
        <span>扫码流水 <b>{{ recentScans.length }}</b></span>
        <span>作业日志 {{ logs.length }} 条</span>
      </div>
      <div class="moves-row">
        <span v-if="!recentScans.length" class="muted">尚无扫码</span>
        <span v-for="(s, i) in recentScans" :key="`${s.at}-${i}`" class="chip" :class="s.kind">{{ s.raw }}</span>
      </div>
    </div>

    <!-- 底部 Tab -->
    <div class="tabbar">
      <div
        v-for="t in tabs" :key="t.id"
        :class="['tab', tab === t.id ? 'on' : '']"
        @click="tab = t.id; setContext(null, null); clearFeedback()"
      >
        <svg class="ico" viewBox="0 0 24 24" aria-hidden="true">
          <template v-if="t.icon === 'in'"><path d="M4 7h16v13H4z"/><path d="M9 7V4h6v3"/><path d="M12 11v6M9 14l3 3 3-3"/></template>
          <template v-else-if="t.icon === 'out'"><path d="M5 4h11l3 3v13H5z"/><path d="M9 10h7M9 14h7"/><path d="M15 18h3"/></template>
          <template v-else-if="t.icon === 'count'"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 3v18M3 9h18M3 15h18"/></template>
          <template v-else-if="t.icon === 'move'"><path d="M4 8h14M15 5l3 3-3 3M20 16H6M9 13l-3 3 3 3"/></template>
          <template v-else><path d="M4 8l8-4 8 4-8 4-8-4z"/><path d="M4 8v8l8 4 8-4V8M12 12v8"/></template>
        </svg>
        <span>{{ t.label }}</span>
      </div>
    </div>
  </div>
</template>
